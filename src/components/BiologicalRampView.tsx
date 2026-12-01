import React, { useMemo } from 'react';
import { fmtBRL, fmtDec, fmtNum } from '../lib/format';
import { FinancialProjection, getFinancialProjection } from '../lib/financialService';
import {
  BiologicalState,
  CohortSnapshot,
  CohortStatus,
  ExpansionState,
  getHarvestFactor,
} from '../lib/simulation';
import { ActiveTab, AppHeader } from './AppHeader';

interface BiologicalRampViewProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  bioState: BiologicalState;
  setBioState: React.Dispatch<React.SetStateAction<BiologicalState>>;
  expansionState: ExpansionState;
  projection?: FinancialProjection;
}

interface EnrichedCohort extends Omit<CohortSnapshot, 'status'> {
  status: CohortStatus;
  statusLabel: string;
  barColor: string;
}

export const BiologicalRampView: React.FC<BiologicalRampViewProps> = ({
  activeTab,
  onTabChange,
  bioState,
  setBioState,
  expansionState,
  projection,
}) => {
  const {
    refRow,
    matTanks,
    partTanks,
    fullTanks,
    totalBiomass,
    totalHarvest,
    totalFeed,
    dailyFeed,
    minStockKg,
    isStockRisk,
    covActual,
    buyNeed,
    enriched,
    alerts,
    projPoints,
    maxTons,
  } = useMemo(() => {
    const refMonth = Math.min(72, Math.max(1, bioState.refMonth));
    const maxHorizon = Math.max(refMonth, bioState.projHorizon);
    const activeProj =
      projection &&
      maxHorizon <= expansionState.horizon &&
      Math.abs(bioState.feedPrice - expansionState.feedCost) < 0.001
        ? projection
        : getFinancialProjection({
            ...expansionState,
            horizon: maxHorizon,
            feedCost: bioState.feedPrice,
          });
    const rows = activeProj.rows;

    const row = rows[refMonth - 1] || rows[rows.length - 1];

    const growout = Math.max(2, Math.round(expansionState.growoutMonths || 6));

    let matT = 0;
    let partT = 0;
    let fullT = 0;

    const list: EnrichedCohort[] = row.cohorts.map((c) => {
      let status = 'full' as CohortStatus;
      let statusLabel = 'Regime pleno';
      let barColor = 'bg-sage-profit';
      if (c.age < growout) {
        status = 'maturation';
        statusLabel = 'Crescimento inicial';
        barColor = 'bg-slate-maturation';
        matT += c.tankCount;
      } else if (c.age <= growout + 1) {
        status = 'partial';
        statusLabel = c.age === growout ? 'Pronto / Despesca' : 'Produção parcial';
        barColor = 'bg-partial-green';
        partT += c.tankCount;
      } else {
        fullT += c.tankCount;
      }

      return {
        ...c,
        status,
        statusLabel,
        barColor,
      };
    });

    const totBiomass = row.liveBiomassKg;
    const totHarvest = row.harvestKg;
    const totFeed = row.feedKg;
    const dFeed = totFeed / Math.max(1, expansionState.feedingDaysPerMonth);
    const minStock = dFeed * bioState.covDays;
    const stockRisk = bioState.stockKg < minStock;
    if (stockRisk && list.length > 0) {
      const newest = list[list.length - 1];
      newest.status = 'risk';
      newest.statusLabel = 'Risco de estoque';
      newest.barColor = 'bg-coral-alert';
    }

    const covAct = dFeed > 0 ? Math.floor(bioState.stockKg / dFeed) : 999;
    const buy = Math.max(0, minStock - bioState.stockKg);

    const smartAlerts: Array<{ type: 'ok' | 'err' | 'warn'; text: string }> = [];
    if (row.availableTanks > 0) {
      smartAlerts.push({
        type: 'ok',
        text: `Mês ${refMonth}: ${row.builtTanks} tanques construídos (${row.populatedTanks} povoados, ${row.availableTanks} vazios disponíveis com consumo zero de ração).`,
      });
    }
    if (stockRisk) {
      smartAlerts.push({
        type: 'err',
        text: `Risco de insuficiência de estoque: cobertura atual de ${covAct} dias está abaixo da meta de ${bioState.covDays} dias. Comprar ${fmtNum(buy)} kg (${fmtBRL(buy * bioState.feedPrice)}).`,
      });
    }
    if (matT > partT + fullT && matT > 0) {
      smartAlerts.push({
        type: 'warn',
        text: `Concentração em maturação: ${matT} tanques em M1–M${growout - 1} consomem ${fmtNum(
          list.filter((c) => c.age < growout).reduce((s, c) => s + c.feedKg, 0)
        )} kg/mês de ração antes da 1ª despesca (M${growout}).`,
      });
    }
    if (totFeed > 80000) {
      smartAlerts.push({
        type: 'warn',
        text: `Pico de demanda de alimentação (${fmtNum(totFeed / 1000, 1)} t/mês): avalie contrato de compra programada ou fábrica própria.`,
      });
    }
    if (smartAlerts.length === 0) {
      smartAlerts.push({
        type: 'ok',
        text: `Operação biológica equilibrada no Mês ${refMonth}: estoque de ração cobre ${covAct} dias de demanda.`,
      });
    }

    const pPoints: Array<{ m: number; tons: number }> = [];
    const step = Math.max(1, Math.floor(bioState.projHorizon / 12));
    for (let m = 1; m <= bioState.projHorizon; m += step) {
      const r = rows[m - 1];
      if (r) pPoints.push({ m, tons: r.feedKg / 1000 });
    }
    const lastProj = rows[bioState.projHorizon - 1];
    if (lastProj && pPoints[pPoints.length - 1]?.m !== bioState.projHorizon) {
      pPoints.push({ m: bioState.projHorizon, tons: lastProj.feedKg / 1000 });
    }
    const mTons = Math.max(...pPoints.map((p) => p.tons), 20);

    return {
      refRow: row,
      matTanks: matT,
      partTanks: partT,
      fullTanks: fullT,
      totalBiomass: totBiomass,
      totalHarvest: totHarvest,
      totalFeed: totFeed,
      dailyFeed: dFeed,
      minStockKg: minStock,
      isStockRisk: stockRisk,
      covActual: covAct,
      buyNeed: buy,
      enriched: list,
      alerts: smartAlerts,
      projPoints: pPoints,
      maxTons: mTons,
    };
  }, [bioState, expansionState]);

  const totalTanks = matTanks + partTanks + fullTanks;
  const costPerKgFish =
    totalHarvest > 0 ? (totalFeed * bioState.feedPrice) / totalHarvest : 0;

  const growout = Math.max(2, Math.round(expansionState.growoutMonths || 6));

  const filteredLots = useMemo(
    () =>
      enriched.filter((c) => {
        if (bioState.filterStatus !== 'all' && c.status !== bioState.filterStatus)
          return false;
        if (bioState.filterAge === '1-4' && c.age >= growout) return false;
        if (bioState.filterAge === '5-6' && (c.age < growout || c.age > growout + 1)) return false;
        if (bioState.filterAge === '7+' && c.age < growout + 2) return false;
        return true;
      }),
    [enriched, bioState.filterStatus, bioState.filterAge, growout]
  );

  // Maturation curve SVG: harvest % vs feeding dailyRatePct scaled relative to max dailyRatePct
  const curveAges = expansionState.feedingCurve;
  const maxDailyRate = Math.max(...curveAges.map((p) => p.dailyRatePct), 8);
  const feedRateLine = curveAges
    .map((pt, i) => {
      const x = 90 + i * 95;
      const fy = 155 - (pt.dailyRatePct / maxDailyRate) * 125;
      return `${x},${fy.toFixed(1)}`;
    })
    .join(' ');

  const fdPts = projPoints
    .map((p, i) => {
      const px = 36 + (i / Math.max(1, projPoints.length - 1)) * 305;
      const py = 165 - (p.tons / maxTons) * 140;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeTab={activeTab}
        onTabChange={onTabChange}
        title="Controle de Rampa Biológica"
        subtitle="Gestão de coortes independentes, biomassa viva, consumo biológico de ração (%/dia × biomassa) e estoque de segurança."
        topRightContent={
          <div className="flex items-center gap-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-md py-gutter-xs">
            <label
              htmlFor="in-ref-month"
              className="font-label text-label-md text-light-on-surface whitespace-nowrap"
            >
              Mês de referência:
            </label>
            <input
              aria-label="Mês de referência"
              type="range"
              min={1}
              max={72}
              step={1}
              value={bioState.refMonth}
              onChange={(e) =>
                setBioState((prev) => ({
                  ...prev,
                  refMonth: Number(e.target.value) || 1,
                }))
              }
              className="w-28 cursor-pointer"
            />
            <input
              id="in-ref-month"
              type="number"
              min={1}
              max={72}
              step={1}
              value={bioState.refMonth}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) {
                  setBioState((prev) => ({
                    ...prev,
                    refMonth: Math.min(72, Math.max(1, v)),
                  }));
                }
              }}
              className="w-16 text-right rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-xs py-gutter-xs text-body-sm tabular-nums"
            />
          </div>
        }
        subBarRightContent={
          <label className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Projeção de demanda:
            </span>
            <select
              value={bioState.projHorizon}
              onChange={(e) =>
                setBioState((prev) => ({
                  ...prev,
                  projHorizon: Number(e.target.value),
                }))
              }
              className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs text-body-sm"
            >
              <option value={24}>24 meses</option>
              <option value={36}>36 meses</option>
              <option value={60}>60 meses</option>
              <option value={72}>72 meses</option>
            </select>
          </label>
        }
      />

      <main className="flex-1 max-w-screen-2xl w-full mx-auto px-gutter-lg lg:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        {/* 6 KPI Cards */}
        <section
          aria-label="Indicadores biológicos do mês"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-gutter-md items-stretch"
        >
          {[
            {
              title: `Em crescimento (M1–M${growout - 1})`,
              val: `${matTanks}`,
              unit: 'tanques',
              sub: `${fmtNum((matTanks / Math.max(1, totalTanks)) * 100)}% dos ${totalTanks} povoados`,
            },
            {
              title: `Prontos / Despesca (M${growout}–M${growout + 1})`,
              val: `${partTanks}`,
              unit: 'tanques',
              sub: `Peso alvo ${fmtNum(expansionState.desiredHarvestWeightG, 0)} g`,
            },
            {
              title: `Regime pleno (M${growout + 2}+)`,
              val: `${fullTanks}`,
              unit: 'tanques',
              sub: `${refRow.availableTanks} disp. vazios (0 ração)`,
            },
            {
              title: 'Biomassa viva real',
              val: `${fmtNum(totalBiomass / 1000, 1)} t`,
              unit: `${fmtNum(totalBiomass)} kg`,
              sub: 'Limite 7.500 kg/tanque',
            },
            {
              title: 'Despesca mensal est.',
              val: `${fmtNum(totalHarvest / 1000, 1)} t`,
              unit: `${fmtNum(totalHarvest)} kg`,
              sub: 'Limitada à biomassa viva',
            },
            {
              title: 'Demanda mensal ração',
              val: `${fmtNum(totalFeed / 1000, 1)} t`,
              unit: `${fmtNum(totalFeed)} kg`,
              sub: `${fmtBRL(totalFeed * bioState.feedPrice)} no mês`,
            },
          ].map((k) => (
            <article
              key={k.title}
              className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-xs"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {k.title}
              </span>
              <div className="flex items-baseline gap-gutter-xs">
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {k.val}
                </span>
                <span className="font-body text-body-sm text-light-outline tabular-nums">
                  {k.unit}
                </span>
              </div>
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {k.sub}
              </span>
            </article>
          ))}
        </section>

        {/* Curva Biológica vs Alimentação + Alertas Inteligentes */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
          <section className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Curva de Maturação: Despesca (%) vs. Taxa Alimentar Diária (%/dia)
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Alevinos recebem taxa alimentar elevada (% da biomassa viva) nos meses 1–{growout - 1} antes da 1ª despesca no Mês {growout}. Premissas editáveis no Simulador.
                </p>
              </div>
              <div className="flex items-center gap-gutter-md">
                <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm whitespace-nowrap">
                  <span className="w-3 h-3 rounded-sm bg-light-primary inline-block" /> Despesca (%)
                </span>
                <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm whitespace-nowrap">
                  <span className="w-3 h-3 rounded-sm bg-cash-blue inline-block" /> Taxa alimentar (%/dia)
                </span>
              </div>
            </div>

            <svg
              viewBox="0 0 720 190"
              className="w-full h-auto"
              role="img"
              aria-label="Curva zootécnica de despesca versus taxa alimentar diária"
            >
              <line x1="45" y1="20" x2="45" y2="155" stroke="#E1E3E0" />
              <line x1="45" y1="155" x2="690" y2="155" stroke="#E1E3E0" />
              {[0, 50, 100].map((p) => {
                const y = 155 - (p / 100) * 125;
                return (
                  <g key={p}>
                    <line x1="45" y1={y} x2="690" y2={y} stroke="#ECEEEB" />
                    <text x="38" y={y + 4} textAnchor="end" fontSize="11" fill="#6F7975">
                      {p}%
                    </text>
                  </g>
                );
              })}

              {curveAges.map((pt, i) => {
                const x = 90 + i * 95;
                const hp = Math.round(getHarvestFactor(pt.age, growout) * 100);
                const hb = (hp / 100) * 125;
                return (
                  <g key={`bar-${pt.age}`}>
                    <rect
                      x={x - 16}
                      y={155 - hb}
                      width={32}
                      height={Math.max(2, hb)}
                      rx="3"
                      fill="#0E5647"
                      fillOpacity="0.85"
                    />
                    <text
                      x={x}
                      y={150 - hb}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#0E5647"
                    >
                      {hp}%
                    </text>
                    <text x={x} y={175} textAnchor="middle" fontSize="11" fill="#3F4945">
                      Mês {pt.age}
                      {pt.age === 7 ? '+' : ''}
                    </text>
                  </g>
                );
              })}

              <polyline
                fill="none"
                stroke="#28649E"
                strokeWidth="2.5"
                points={feedRateLine}
              />

              {curveAges.map((pt, i) => {
                const x = 90 + i * 95;
                const fy = 155 - (pt.dailyRatePct / maxDailyRate) * 125;
                return (
                  <g key={`pt-${pt.age}`}>
                    <circle cx={x} cy={fy} r="4" fill="#28649E" />
                    <text
                      x={x}
                      y={fy - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#28649E"
                    >
                      {fmtNum(pt.dailyRatePct, 1)}% (FCA {fmtDec(pt.phaseFca)})
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>

          {/* Alertas Inteligentes */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Alertas Inteligentes
              </h2>
              <span
                className="material-symbols-outlined text-coral-alert text-headline-md"
                aria-hidden="true"
              >
                notifications_active
              </span>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              {alerts.map((a, i) => {
                const cls =
                  a.type === 'ok'
                    ? 'bg-positive-container text-on-positive-container'
                    : a.type === 'err'
                      ? 'bg-coral-container text-on-coral-container'
                      : 'bg-warning-container text-on-warning-container';
                const icon =
                  a.type === 'ok'
                    ? 'check_circle'
                    : a.type === 'err'
                      ? 'error'
                      : 'warning';
                return (
                  <div
                    key={i}
                    className={`rounded p-gutter-sm ${cls} flex items-start gap-gutter-sm`}
                  >
                    <span
                      className="material-symbols-outlined text-headline-sm shrink-0"
                      aria-hidden="true"
                    >
                      {icon}
                    </span>
                    <span className="font-body text-body-sm">{a.text}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Mapa de Maturação dos Lotes */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Mapa de Maturação das Coortes (Mês {bioState.refMonth})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Cada grupo de tanques povoados mantém idade, peso médio e biomassa independentes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md">
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm">
                <span className="w-3 h-3 rounded-sm bg-slate-maturation inline-block" /> Crescimento inicial (M1–M{growout - 1})
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm">
                <span className="w-3 h-3 rounded-sm bg-partial-green inline-block" /> Prontos / Despesca (M{growout}–M{growout + 1})
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm">
                <span className="w-3 h-3 rounded-sm bg-sage-profit inline-block" /> Regime pleno (M{growout + 2}+)
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm">
                <span className="w-3 h-3 rounded-sm bg-coral-alert inline-block" /> Risco operacional
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm max-h-72 overflow-y-auto pr-gutter-xs">
            {enriched.map((c) => {
              const widthPct = Math.min(
                100,
                Math.max(8, Math.round((c.age / Math.max(7, bioState.refMonth)) * 100))
              );
              return (
                <div
                  key={c.id}
                  className="grid grid-cols-12 items-center gap-gutter-sm py-gutter-xs border-b border-light-outline-variant last:border-b-0"
                >
                  <div className="col-span-4 sm:col-span-3 flex flex-col">
                    <span className="font-label text-label-md text-light-on-surface">
                      {c.batchCode} · {c.originTankLabel} ({c.tankCount} tq)
                    </span>
                    <span className="font-body text-body-sm text-light-outline tabular-nums">
                      Imp. M{c.stockingMonth} • C{c.cycleNumber} • {c.age}m • {fmtNum(c.avgWeightG, 0)}g
                    </span>
                  </div>
                  <div className="col-span-4 sm:col-span-6 bg-light-surface-container-low rounded-full h-3 overflow-hidden relative">
                    <div
                      className={`${c.barColor} h-full rounded-full transition-all duration-state-change`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-3 text-right flex flex-col">
                    <span className="font-label text-label-sm text-light-on-surface tabular-nums">
                      {c.harvestPct}% • {fmtNum(c.harvestKg, 0)} kg • {fmtNum(c.feedKg, 0)} kg ração
                    </span>
                    <span className="font-body text-body-sm text-light-outline">
                      {c.statusLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Demanda de Ração + Estoque de Segurança + Custo de Alimentação */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Demanda de Ração Projetada
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Consumo biológico consolidado das coortes ao longo de {bioState.projHorizon} meses (t/mês).
              </p>
            </div>
            <svg viewBox="0 0 360 200" className="w-full h-auto" role="img" aria-label="Gráfico de demanda de ração projetada">
              <line x1="36" y1="15" x2="36" y2="165" stroke="#E1E3E0" />
              <line x1="36" y1="165" x2="345" y2="165" stroke="#E1E3E0" />
              <polyline fill="none" stroke="#0E5647" strokeWidth="2.5" points={fdPts} />
              <text x="36" y="185" fontSize="10" fill="#6F7975">
                M1
              </text>
              <text x="342" y="185" textAnchor="end" fontSize="10" fill="#6F7975">
                M{bioState.projHorizon} (
                {fmtNum(projPoints[projPoints.length - 1]?.tons || 0, 1)} t/mês)
              </text>
              <text x="32" y="22" textAnchor="end" fontSize="10" fill="#6F7975">
                {fmtNum(maxTons, 0)}t
              </text>
            </svg>
          </section>

          {/* Colchão de Reserva de Ração */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Estoque de Segurança de Ração
              </h2>
              <select
                aria-label="Cobertura desejada"
                value={bioState.covDays}
                onChange={(e) =>
                  setBioState((prev) => ({
                    ...prev,
                    covDays: Number(e.target.value),
                  }))
                }
                className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm"
              >
                <option value={15}>15 dias</option>
                <option value={30}>30 dias</option>
                <option value={45}>45 dias</option>
                <option value={60}>60 dias</option>
              </select>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <label className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-light-on-surface">
                  Estoque disponível (kg)
                </span>
                <input
                  type="number"
                  step={5000}
                  min={0}
                  value={bioState.stockKg}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setBioState((prev) => ({
                      ...prev,
                      stockKg: Number.isNaN(v) ? 0 : Math.max(0, v),
                    }));
                  }}
                  className="w-28 text-right rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>

              <div className="grid grid-cols-2 gap-gutter-sm">
                {[
                  { k: 'Demanda diária', v: `${fmtNum(dailyFeed, 0)} kg/dia`, alert: false },
                  { k: 'Demanda mensal', v: `${fmtNum(totalFeed, 0)} kg/mês`, alert: false },
                  {
                    k: 'Dias de cobertura',
                    v: `${covActual} dias`,
                    alert: isStockRisk,
                  },
                  { k: 'Estoque mínimo', v: `${fmtNum(minStockKg, 0)} kg`, alert: false },
                  {
                    k: 'Necessidade compra',
                    v: `${fmtNum(buyNeed, 0)} kg`,
                    alert: buyNeed > 0,
                  },
                  {
                    k: 'Capital p/ compra',
                    v: fmtBRL(buyNeed * bioState.feedPrice),
                    alert: buyNeed > 0,
                  },
                ].map((item) => (
                  <div
                    key={item.k}
                    className={`rounded p-gutter-sm border ${
                      item.alert
                        ? 'bg-coral-container border-coral-alert text-on-coral-container'
                        : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
                    }`}
                  >
                    <div className="font-label text-label-sm opacity-80">{item.k}</div>
                    <div className="font-headline text-title-md tabular-nums">{item.v}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Custo de Alimentação */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Custo de Alimentação
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Ajuste o preço da ração para recalcular o custeio biológico das coortes.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Preço ração (R$/kg)
                </span>
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  value={bioState.feedPrice}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) {
                      setBioState((prev) => ({ ...prev, feedPrice: Math.max(0.1, v) }));
                    }
                  }}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <div className="rounded p-gutter-sm bg-light-surface-container-low border border-light-outline-variant">
                <div className="font-label text-label-sm text-light-on-surface-variant">
                  Motor zootécnico
                </div>
                <div className="font-headline text-body-md text-light-primary">
                  {expansionState.feedMethod === 'feeding_rate' ? 'Taxa %/dia' : 'Cresc. × FCA'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              {[
                {
                  k: 'Custo / kg despescado',
                  v: totalHarvest > 0 ? `R$ ${fmtNum(costPerKgFish, 2)}` : 'Sem despesca',
                },
                {
                  k: 'Custo médio / tq povoado',
                  v: fmtBRL((totalFeed * bioState.feedPrice) / Math.max(1, totalTanks)),
                },
                {
                  k: 'Custo mensal ração',
                  v: fmtBRL(totalFeed * bioState.feedPrice),
                },
                {
                  k: 'Consumo mensal (ton)',
                  v: `${fmtNum(totalFeed / 1000, 2)} t/mês`,
                },
              ].map((item) => (
                <div
                  key={item.k}
                  className="rounded p-gutter-sm bg-light-surface-container-low border border-light-outline-variant"
                >
                  <div className="font-label text-label-sm text-light-on-surface-variant">
                    {item.k}
                  </div>
                  <div className="font-headline text-title-md text-light-on-surface tabular-nums">
                    {item.v}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Tabela de Lotes */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Detalhamento por Coorte (Mês {bioState.refMonth})
            </h2>
            <div className="flex flex-wrap items-center gap-gutter-md">
              <label className="flex items-center gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Status:
                </span>
                <select
                  value={bioState.filterStatus}
                  onChange={(e) =>
                    setBioState((prev) => ({
                      ...prev,
                      filterStatus: e.target.value as BiologicalState['filterStatus'],
                    }))
                  }
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm"
                >
                  <option value="all">Todos</option>
                  <option value="maturation">Crescimento inicial</option>
                  <option value="partial">Produção parcial</option>
                  <option value="full">Regime pleno</option>
                  <option value="risk">Risco operacional</option>
                </select>
              </label>

              <label className="flex items-center gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Idade:
                </span>
                <select
                  value={bioState.filterAge}
                  onChange={(e) =>
                    setBioState((prev) => ({
                      ...prev,
                      filterAge: e.target.value as BiologicalState['filterAge'],
                    }))
                  }
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm"
                >
                  <option value="all">Todas</option>
                  <option value="1-4">1 a {growout - 1} meses</option>
                  <option value="5-6">{growout} a {growout + 1} meses</option>
                  <option value="7+">{growout + 2}+ meses</option>
                </select>
              </label>
            </div>
          </div>

          <div className="w-full overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full border-collapse text-left min-w-[980px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                    Coorte
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Implantação
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Tanques
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Idade
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Peso méd. (g)
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Biomassa viva (kg)
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Maturação
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Despesca (kg)
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Ração (kg)
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Custo ração (R$)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filteredLots.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-gutter-lg py-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant"
                    >
                      Nenhum lote encontrado para os filtros selecionados.{' '}
                      <button
                        type="button"
                        onClick={() =>
                          setBioState((prev) => ({
                            ...prev,
                            filterStatus: 'all',
                            filterAge: 'all',
                          }))
                        }
                        className="text-light-primary font-semibold underline cursor-pointer ml-1"
                      >
                        Limpar filtros
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredLots.map((c) => (
                    <tr key={c.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm font-semibold text-light-on-surface whitespace-nowrap">
                        {c.batchCode} ({c.originTankLabel})
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        Mês {c.stockingMonth}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums font-semibold">
                        {c.tankCount}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {c.age} m
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {fmtNum(c.avgWeightG, 0)} g
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {fmtNum(c.totalBiomassKg, 0)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {c.harvestPct}% ({c.statusLabel})
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums text-light-primary font-semibold">
                        {fmtNum(c.harvestKg, 0)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {fmtNum(c.feedKg, 0)} ({c.feedType.split(' ')[0]})
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums font-semibold">
                        {fmtBRL(c.feedCost)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};
