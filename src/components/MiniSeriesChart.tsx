import React, { useMemo, useRef, useState } from 'react';
import { fmtNum } from '../lib/format';

export interface ChartSeriesDef {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  areaFill?: boolean;
  values: number[];
}

interface MiniSeriesChartProps {
  title: string;
  subtitle?: string;
  months: number[];
  series: ChartSeriesDef[];
  selectedMonth: number;
  onSelectMonth?: (month: number) => void;
  formatValue: (val: number) => string;
  unitLabel?: string;
  mode?: 'line' | 'bar';
  height?: number;
}

export const MiniSeriesChart: React.FC<MiniSeriesChartProps> = ({
  title,
  subtitle,
  months,
  series,
  selectedMonth,
  onSelectMonth,
  formatValue,
  mode = 'line',
  height = 175,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const W = 440;
  const H = height;
  const pad = { top: 14, right: 14, bottom: 26, left: 52 };
  const cw = W - pad.left - pad.right;
  const ch = H - pad.top - pad.bottom;

  const { minVal, maxVal, range } = useMemo(() => {
    const allVals = series.flatMap((s) => s.values);
    if (allVals.length === 0) return { minVal: 0, maxVal: 100, range: 100 };
    const min = Math.min(0, ...allVals);
    const max = Math.max(...allVals, 1);
    return { minVal: min, maxVal: max, range: max - min || 1 };
  }, [series]);

  const count = Math.max(1, months.length);
  const xStep = cw / count;
  const cxAt = (idx: number) =>
    count === 1 ? pad.left + cw / 2 : pad.left + idx * xStep + xStep / 2;
  const yAt = (v: number) => pad.top + ch - ((v - minVal) / range) * ch;

  const selectedIdx = months.indexOf(selectedMonth);
  const activeIdx = hoveredIdx !== null ? hoveredIdx : selectedIdx >= 0 ? selectedIdx : months.length - 1;
  const activeMonth = months[activeIdx] ?? selectedMonth;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || months.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    const rawIdx = Math.floor((svgX - pad.left) / xStep);
    const clamped = Math.max(0, Math.min(months.length - 1, rawIdx));
    if (clamped !== hoveredIdx) {
      setHoveredIdx(clamped);
    }
  };

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onSelectMonth) return;
    const svg = svgRef.current;
    if (!svg || months.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    const rawIdx = Math.floor((svgX - pad.left) / xStep);
    const clamped = Math.max(0, Math.min(months.length - 1, rawIdx));
    const m = months[clamped];
    if (m) onSelectMonth(m);
  };

  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <h3 className="font-title text-title-md text-light-on-surface truncate">
            {title}
          </h3>
          {subtitle && (
            <p className="font-body text-body-sm text-light-outline truncate">
              {subtitle}
            </p>
          )}
        </div>
        <span className="font-label text-label-sm text-light-primary tabular-nums whitespace-nowrap shrink-0">
          M{activeMonth}
        </span>
      </div>

      {/* Inline fixed-height readout prevents layout jitter */}
      <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs min-h-[20px]">
        {series.map((s) => {
          const val = s.values[activeIdx] ?? 0;
          return (
            <div key={s.key} className="inline-flex items-center gap-1.5 text-label-sm font-label whitespace-nowrap">
              <span
                className="w-2.5 h-2.5 rounded-xs inline-block shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="text-light-on-surface-variant">{s.label}:</span>
              <span className="text-light-on-surface font-semibold tabular-nums">
                {formatValue(val)}
              </span>
            </div>
          );
        })}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block select-none cursor-pointer"
        role="img"
        aria-label={title}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredIdx(null)}
        onClick={handleClick}
      >
        {[0, 0.5, 1].map((t) => {
          const y = pad.top + ch * t;
          const v = maxVal - range * t;
          const tickStr =
            Math.abs(v) >= 1000000
              ? `${fmtNum(v / 1000000, 1)}M`
              : Math.abs(v) >= 1000
                ? `${fmtNum(v / 1000, 0)}k`
                : `${fmtNum(v, 0)}`;
          return (
            <g key={t}>
              <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke="#E1E3E0" strokeWidth="1" />
              <text
                x={pad.left - 6}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#6F7975"
                fontFamily="Instrument Sans"
              >
                {tickStr}
              </text>
            </g>
          );
        })}

        {minVal < 0 && (
          <line
            x1={pad.left}
            y1={yAt(0)}
            x2={W - pad.right}
            y2={yAt(0)}
            stroke="#BFC9C4"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
        )}

        {/* Month 12 marker if visible */}
        {(() => {
          const m12Idx = months.indexOf(12);
          if (m12Idx < 0) return null;
          const mx = cxAt(m12Idx);
          return (
            <line
              x1={mx}
              y1={pad.top}
              x2={mx}
              y2={pad.top + ch}
              stroke="#BFC9C4"
              strokeDasharray="2 3"
              strokeWidth="1"
            />
          );
        })()}

        {/* Active / hovered vertical hairline */}
        {activeIdx >= 0 && activeIdx < months.length && (
          <line
            x1={cxAt(activeIdx)}
            y1={pad.top}
            x2={cxAt(activeIdx)}
            y2={pad.top + ch}
            stroke="#191C1B"
            strokeOpacity="0.22"
            strokeWidth="1"
          />
        )}

        {mode === 'bar' && series[0] && (
          <>
            {series[0].values.map((v, idx) => {
              const cx = cxAt(idx);
              const bw = Math.max(2, Math.min(10, xStep * 0.65));
              const y0 = yAt(0);
              const yv = yAt(v);
              const topY = Math.min(y0, yv);
              const barH = Math.max(1, Math.abs(y0 - yv));
              return (
                <rect
                  key={idx}
                  x={cx - bw / 2}
                  y={topY}
                  width={bw}
                  height={barH}
                  rx="1.5"
                  fill={series[0].color}
                  fillOpacity={idx === activeIdx ? 1 : 0.78}
                />
              );
            })}
            {series.slice(1).map((s) => {
              const pts = s.values
                .map((v, idx) => `${cxAt(idx).toFixed(1)},${yAt(v).toFixed(1)}`)
                .join(' ');
              return (
                <polyline
                  key={s.key}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeDasharray={s.dashed ? '4 3' : undefined}
                  points={pts}
                />
              );
            })}
          </>
        )}

        {mode === 'line' &&
          series.map((s) => {
            const pts = s.values
              .map((v, idx) => `${cxAt(idx).toFixed(1)},${yAt(v).toFixed(1)}`)
              .join(' ');
            const areaPts =
              s.areaFill && s.values.length > 0
                ? `${cxAt(0).toFixed(1)},${yAt(minVal).toFixed(1)} ${pts} ${cxAt(s.values.length - 1).toFixed(1)},${yAt(minVal).toFixed(1)}`
                : null;
            return (
              <g key={s.key}>
                {areaPts && <polygon fill={s.color} fillOpacity="0.09" points={areaPts} />}
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.1"
                  strokeDasharray={s.dashed ? '4 3' : undefined}
                  points={pts}
                />
              </g>
            );
          })}

        {months.map((m, idx) => {
          const isKeyTick =
            m === months[0] ||
            m === months[months.length - 1] ||
            m === 12 ||
            m % 12 === 0;
          if (!isKeyTick) return null;
          return (
            <text
              key={m}
              x={cxAt(idx)}
              y={H - 6}
              textAnchor="middle"
              fontSize="10"
              fill="#6F7975"
              fontFamily="Instrument Sans"
            >
              M{m}
            </text>
          );
        })}
      </svg>
    </article>
  );
};
