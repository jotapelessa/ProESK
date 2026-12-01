import React, { useMemo, useRef, useState } from 'react';
import {
  buildSimulationCsv,
  buildSimulationJson,
  buildSimulationXml,
} from '../lib/export';
import { fmtBRL, fmtDec, fmtNum } from '../lib/format';
import {
  BREAK_EVEN_LABELS,
  FinancialProjection,
  getFinancialProjection,
} from '../lib/financialService';
import {
  BreakEvenDefinition,
  ChartZoom,
  DEFAULTS_EXPANSION,
  EquipmentScope,
  ExpansionScheduleMode,
  ExpansionState,
  ExpenseClassification,
  ExpenseItem,
  ExpensePeriodicity,
  ExpenseValidationStatus,
  ExtraInvestmentCategory,
  ExtraInvestmentItem,
  FeedProjectionMethod,
  HarvestMethod,
  HarvestStrategy,
  RampTreatment,
  RestockingMode,
  deriveOpexConfigFromExpenses,
} from '../lib/simulation';
import { ActiveTab, AppHeader } from './AppHeader';
import { MiniSeriesChart } from './MiniSeriesChart';

interface ExpansionSimulatorViewProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  state: ExpansionState;
  setState: React.Dispatch<React.SetStateAction<ExpansionState>>;
  projection?: FinancialProjection;
}

type ControlSection = 'expansao' | 'povoamento' | 'biologia' | 'energia' | 'opex';

const HORIZONS = [24, 36, 48, 60, 72] as const;

const MILESTONE_CARDS = [
  {
    month: 1,
    kicker: 'MÊS 1',
    kickerClass: 'text-slate-maturation',
    title: '10 construídos • 2 povoados',
    desc: 'T01–T02 povoados (7.500 alevinos/tq a 10g). CAPEX M1 = R$ 0 e aporte mensal de R$ 20k inicia no Mês 1.',
  },
  {
    month: 5,
    kicker: 'MÊS 5',
    kickerClass: 'text-light-primary',
    title: '10 tanques iniciais povoados',
    desc: 'T09–T10 fecham o povoamento inicial (2/mês). Todos os lotes iniciais seguem em engorda de 6 meses.',
  },
  {
    month: 7,
    kicker: 'MÊS 7',
    kickerClass: 'text-light-primary',
    title: '1ª despesca (T01–T02) · 11.400 kg',
    desc: 'Lotes iniciais atingem 800g (7.125 peixes/tq = 5.700 kg/tq, 7.875 kg ração/tq) e repovoam no dia seguinte.',
  },
  {
    month: 11,
    kicker: 'MÊS 11',
    kickerClass: 'text-cash-blue',
    title: 'Fim do 1º ciclo inicial (T09–T10)',
    desc: 'Último par do lote inicial conclui a 1ª despesca (M7–M11) e inicia o ciclo pós-repovoamento.',
  },
  {
    month: 12,
    kicker: 'MÊS 12',
    kickerClass: 'text-light-primary',
    title: 'Expansão M12+ • 1 tq/mês (T11)',
    desc: 'Expansão física liberada (1 tq/mês M12–M23). Com ciclo pós-repov. 5m, T01–T02 colhem novamente em M12 (zero lacunas).',
  },
  {
    month: 24,
    kicker: 'MÊS 24',
    kickerClass: 'text-cash-blue',
    title: 'Teto de 2 tanques/mês (M24–M35)',
    desc: 'Cronograma planejado atinge 24 tanques em M24 (17 em M18, 36 em M30) condicionado à reserva de segurança.',
  },
  {
    month: 36,
    kicker: 'MÊS 36',
    kickerClass: 'text-cash-blue',
    title: 'Teto de 3 tanques/mês (M36–M47)',
    desc: 'Aceleração M36–M47 (49 tanques planejados em M36) sustentada pelo giro contínuo das despescas.',
  },
  {
    month: 60,
    kicker: 'MÊS 60+',
    kickerClass: 'text-light-primary',
    title: 'Teto de 5 tanques/mês até 195 tq',
    desc: 'Ritmo de 4 tq/mês (M48–M59) e 5 tq/mês (M60–M72) até a meta máxima de 195 tanques no cronograma.',
  },
];

interface ParamFieldProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  widthClass?: string;
  onChange: (val: number) => void;
}

const ParamField: React.FC<ParamFieldProps> = ({
  id,
  label,
  value,
  min,
  max,
  step,
  widthClass = 'w-20',
  onChange,
}) => {
  const handleInput = (raw: string) => {
    const parsed = step < 1 ? parseFloat(raw) : parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      onChange(parsed);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-gutter-sm">
        <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
          {label}
        </label>
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => handleInput(e.target.value)}
          className={`${widthClass} text-right rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm tabular-nums focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary`}
        />
      </div>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => handleInput(e.target.value)}
        className="w-full cursor-pointer"
      />
    </div>
  );
};

export const ExpansionSimulatorView: React.FC<ExpansionSimulatorViewProps> = ({
  activeTab,
  onTabChange,
  state,
  setState,
  projection,
}) => {
  const [controlsOpenMobile, setControlsOpenMobile] = useState(false);
  const [controlSection, setControlSection] = useState<ControlSection>('expansao');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [showRevenueLine, setShowRevenueLine] = useState(true);
  const chartWrapperRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const {
    rows: simRows,
    constrainedMonths,
    tanksHistory,
    events,
    breakEvenMonth,
    summary,
  } = useMemo(() => projection ?? getFinancialProjection(state), [projection, state]);

  const effectiveSelectedMonth = Math.min(state.selectedMonth, state.horizon);
  const selectedRow =
    simRows.find((r) => r.month === effectiveSelectedMonth) || simRows[simRows.length - 1];

  // Milestones 30, 50, maxTanks (by populated tanks)
  const m30 = simRows.find((r) => r.populatedTanks >= 30);
  const m50 = simRows.find((r) => r.populatedTanks >= 50);
  const mMax = simRows.find((r) => r.populatedTanks >= state.maxTanks);
  const firstPurchaseRow = simRows.find((r) => r.purchasedExpansionTanks > 0);
  const lastRow = simRows[simRows.length - 1];

  const selectMonth = (m: number) => {
    setState((prev) => ({
      ...prev,
      selectedMonth: Math.min(Math.max(1, m), prev.horizon),
    }));
  };

  const setGrowoutCycle = (months: 5 | 6) => {
    setState((prev) => ({
      ...prev,
      growoutMonths: months,
      monthlySurvivalPct: Number(
        (
          Math.pow(
            Math.max(0.4, Math.min(1, prev.cycleSurvivalPct / 100)),
            1 / months
          ) * 100
        ).toFixed(4)
      ),
    }));
  };

  const handleReset = () => {
    setState({ ...DEFAULTS_EXPANSION });
    setFeedbackMsg('Todas as premissas biológicas, energéticas e financeiras foram restauradas.');
  };

  const handleExport = (format: 'csv' | 'json' | 'xml') => {
    const content =
      format === 'json'
        ? buildSimulationJson(state, simRows, constrainedMonths, {
            summary,
            tanksHistory,
            events,
          })
        : format === 'xml'
          ? buildSimulationXml(state, simRows, constrainedMonths, {
              summary,
              tanksHistory,
              events,
            })
          : buildSimulationCsv(simRows);

    const mimeType =
      format === 'json'
        ? 'application/json;charset=utf-8;'
        : format === 'xml'
          ? 'application/xml;charset=utf-8;'
          : 'text/csv;charset=utf-8;';

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(content).catch(() => {});
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquascale_ras_detalhado_${state.horizon}m.${format}`;
    a.click();
    URL.revokeObjectURL(url);

    setFeedbackMsg(
      `${format.toUpperCase()} completo com ${simRows.length} meses (incluindo parâmetros, OPEX, energia e coortes) baixado e copiado para a área de transferência.`
    );
  };

  // Visible rows for charts according to zoom
  const visibleRows = useMemo(() => {
    let filtered = simRows;
    if (state.zoom === '1-36') filtered = simRows.filter((r) => r.month <= 36);
    else if (state.zoom === '37-72') filtered = simRows.filter((r) => r.month >= 37);
    return filtered.length > 0 ? filtered : simRows;
  }, [simRows, state.zoom]);

  const visibleMonths = useMemo(() => visibleRows.map((r) => r.month), [visibleRows]);

  // Main combined chart calculations
  const W = 920;
  const H = 330;
  const pad = { top: 26, right: 74, bottom: 38, left: 48 };
  const cw = W - pad.left - pad.right;
  const ch = H - pad.top - pad.bottom;

  const maxTanksChart = Math.max(
    state.maxTanks,
    ...visibleRows.map((r) => r.builtTanks + r.tanksUnderConstruction),
    20
  );
  const allMoney = visibleRows.flatMap((r) =>
    showRevenueLine
      ? [r.cashReserve, r.opResult, r.revenue, r.reservedWorkingCapital, 0]
      : [r.cashReserve, r.opResult, r.reservedWorkingCapital, 0]
  );
  const minMoney = Math.min(...allMoney);
  const maxMoney = Math.max(...allMoney, 100000);
  const moneyRange = maxMoney - minMoney || 1;
  const xStep = cw / Math.max(1, visibleRows.length);
  const barW = Math.max(3, Math.min(13, xStep * 0.62));
  const yTank = (t: number) => pad.top + ch - (t / maxTanksChart) * ch;
  const yMoney = (v: number) => pad.top + ch - ((v - minMoney) / moneyRange) * ch;

  const revPolyline = visibleRows
    .map(
      (r, idx) =>
        `${(pad.left + idx * xStep + xStep / 2).toFixed(1)},${yMoney(r.revenue).toFixed(1)}`
    )
    .join(' ');
  const opPolyline = visibleRows
    .map(
      (r, idx) =>
        `${(pad.left + idx * xStep + xStep / 2).toFixed(1)},${yMoney(r.opResult).toFixed(1)}`
    )
    .join(' ');
  const cashPolyline = visibleRows
    .map(
      (r, idx) =>
        `${(pad.left + idx * xStep + xStep / 2).toFixed(1)},${yMoney(r.cashReserve).toFixed(1)}`
    )
    .join(' ');
  const reservePolyline = visibleRows
    .map(
      (r, idx) =>
        `${(pad.left + idx * xStep + xStep / 2).toFixed(1)},${yMoney(r.reservedWorkingCapital).toFixed(1)}`
    )
    .join(' ');

  const hoveredRow = useMemo(
    () => (hoveredMonth !== null ? visibleRows.find((r) => r.month === hoveredMonth) || null : null),
    [hoveredMonth, visibleRows]
  );
  const hoveredIdx = useMemo(
    () => (hoveredMonth !== null ? visibleRows.findIndex((r) => r.month === hoveredMonth) : -1),
    [hoveredMonth, visibleRows]
  );

  const positionTooltip = (clientX: number, clientY: number) => {
    const wrapper = chartWrapperRef.current;
    const tip = tooltipRef.current;
    if (!wrapper || !tip) return;
    const wRect = wrapper.getBoundingClientRect();
    const tipW = tip.offsetWidth || 268;
    const tipH = tip.offsetHeight || 210;

    let left = clientX - wRect.left + 16;
    if (left + tipW + 8 > wRect.width) {
      left = clientX - wRect.left - tipW - 16;
    }
    left = Math.max(8, Math.min(left, wRect.width - tipW - 8));

    let top = clientY - wRect.top - tipH / 2;
    top = Math.max(8, Math.min(top, wRect.height - tipH - 8));

    tip.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || visibleRows.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    const rawIdx = Math.floor((svgX - pad.left) / xStep);
    const clampedIdx = Math.max(0, Math.min(visibleRows.length - 1, rawIdx));
    const targetRow = visibleRows[clampedIdx];
    if (targetRow && targetRow.month !== hoveredMonth) {
      setHoveredMonth(targetRow.month);
    }
    positionTooltip(e.clientX, e.clientY);
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || visibleRows.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    const rawIdx = Math.floor((svgX - pad.left) / xStep);
    const clampedIdx = Math.max(0, Math.min(visibleRows.length - 1, rawIdx));
    const targetRow = visibleRows[clampedIdx];
    if (targetRow) {
      selectMonth(targetRow.month);
    }
  };

  const updateScheduleAt = (idx: number, val: number) => {
    setState((prev) => {
      const next = [...prev.initialStockingSchedule];
      next[idx] = Math.max(0, Math.floor(val));
      return { ...prev, initialStockingSchedule: next };
    });
  };

  const updateCurvePoint = (
    age: number,
    field:
      | 'dailyRatePct'
      | 'phaseFca'
      | 'expectedMonthlyGainPct'
      | 'phaseFeedPrice'
      | 'minWeightG'
      | 'maxWeightG'
      | 'mealsPerDay',
    val: number
  ) => {
    setState((prev) => ({
      ...prev,
      feedingCurve: prev.feedingCurve.map((pt) =>
        pt.age === age ? { ...pt, [field]: Math.max(0, val) } : pt
      ),
    }));
  };

  const updateCurveText = (age: number, field: 'pelletSizeMm', val: string) => {
    setState((prev) => ({
      ...prev,
      feedingCurve: prev.feedingCurve.map((pt) =>
        pt.age === age ? { ...pt, [field]: val } : pt
      ),
    }));
  };

  const addExtraInvestment = () => {
    const item: ExtraInvestmentItem = {
      id: `extra-inv-${Date.now()}`,
      name: 'Novo investimento estrutural',
      category: 'Infraestrutura',
      month: Math.min(state.horizon, Math.max(1, effectiveSelectedMonth)),
      amount: 25000,
      enabled: true,
    };
    setState((prev) => ({
      ...prev,
      extraInvestments: [...prev.extraInvestments, item],
    }));
  };

  const updateExtraInvestment = (
    id: string,
    patch: Partial<ExtraInvestmentItem>
  ) => {
    setState((prev) => ({
      ...prev,
      extraInvestments: prev.extraInvestments.map((ex) =>
        ex.id === id ? { ...ex, ...patch } : ex
      ),
    }));
  };

  const removeExtraInvestment = (id: string) => {
    setState((prev) => ({
      ...prev,
      extraInvestments: prev.extraInvestments.filter((ex) => ex.id !== id),
    }));
  };

  const updateEquipment = (
    id: string,
    patch: Partial<ExpansionState['equipment'][number]>
  ) => {
    setState((prev) => ({
      ...prev,
      equipment: prev.equipment.map((eq) => (eq.id === id ? { ...eq, ...patch } : eq)),
    }));
  };

  const updateExpense = (id: string, patch: Partial<ExpenseItem>) => {
    setState((prev) => {
      const nextExpenses = prev.expenses.map((exp) =>
        exp.id === id ? { ...exp, ...patch } : exp
      );
      return {
        ...prev,
        expenses: nextExpenses,
        opexConfig: deriveOpexConfigFromExpenses(
          nextExpenses,
          prev.opexConfig.fingerlingPrice
        ),
      };
    });
  };

  const addCustomExpense = () => {
    const newId = `exp-custom-${Date.now()}`;
    const item: ExpenseItem = {
      id: newId,
      name: 'Nova despesa operacional',
      category: 'Outros',
      amount: 500,
      periodicity: 'monthly',
      startMonth: 1,
      endMonth: 0,
      incidenceRule: 'Item manual adicionado na Central de Custos',
      costCenter: 'Administrativo',
      classification: 'fixed',
      competenceOffset: 0,
      paymentDelayMonths: 0,
      origin: 'manual',
      configured: true,
      enabled: true,
    };
    setState((prev) => ({
      ...prev,
      expenses: [...prev.expenses, item],
    }));
  };

  const updateFingerlingPrice = (val: number) => {
    const clean = Math.max(0, val);
    setState((prev) => ({
      ...prev,
      fingerlingPriceConfigured: clean > 0,
      opexConfig: { ...prev.opexConfig, fingerlingPrice: clean },
    }));
  };

  const scheduleSum = state.initialStockingSchedule.reduce((a, b) => a + b, 0);

  const kpiCards = selectedRow
    ? [
        // Row 1: Estrutura, Povoamento & Biologia
        {
          label: 'Construídos (Exec / Plan)',
          value: `${selectedRow.builtTanks} / ${selectedRow.plannedBuiltTanks}`,
          sub: `${fmtNum(selectedRow.builtTanks * state.tankVolumeM3)} m³ · Adiados mês: ${selectedRow.deferredExpansionTanks}`,
          tone: selectedRow.deferredExpansionTanks > 0 ? 'text-warning-amber' : 'text-light-on-surface',
        },
        {
          label: 'Tanques disponíveis',
          value: `${selectedRow.availableTanks}`,
          sub: selectedRow.tanksUnderConstruction > 0 ? `${selectedRow.tanksUnderConstruction} em obra/preparo` : 'Prontos p/ povoar',
          tone: 'text-light-secondary',
        },
        {
          label: 'Tanques povoados',
          value: `${selectedRow.populatedTanks}`,
          sub: selectedRow.newlyPopulatedTanks > 0 ? `+${selectedRow.newlyPopulatedTanks} novos no mês` : 'Sem novo povoamento',
          tone: 'text-light-primary',
        },
        {
          label: `Em crescimento (<${state.growoutMonths}m)`,
          value: `${selectedRow.growingTanks}`,
          sub: 'Sem despesca, com ração',
          tone: 'text-slate-maturation',
        },
        {
          label: `Prontos / Despescados`,
          value: `${selectedRow.readyForHarvestTanksCount} / ${selectedRow.harvestedTanksCount}`,
          sub: `${selectedRow.fullRegimeTanks} em ciclo pós-${state.growoutMonths}m`,
          tone: 'text-sage-profit',
        },
        {
          label: 'Biomassa viva',
          value: `${fmtNum(selectedRow.liveBiomassKg / 1000, 1)} t`,
          sub: `${fmtNum(selectedRow.liveBiomassKg)} kg em cultivo`,
          tone: 'text-light-on-surface',
        },
        {
          label: 'Produção & Ração/kg',
          value: `${fmtNum(selectedRow.harvestKg / 1000, 1)} t`,
          sub:
            selectedRow.harvestKg > 0
              ? `${fmtNum(selectedRow.harvestKg)} kg · ${fmtDec(selectedRow.feedPerKgProduced)} kg ração/kg`
              : 'Sem despesca no mês',
          tone: 'text-light-primary',
        },
        {
          label: 'Ração mensal',
          value: `${fmtNum(selectedRow.feedKg)} kg`,
          sub: `${fmtNum(selectedRow.feedKg / 1000, 2)} t no mês`,
          tone: 'text-light-on-surface',
        },
        // Row 2: Custos, Energia & Financeiro
        {
          label: 'Custo/kg & Custo/tq',
          value:
            selectedRow.harvestKg > 0
              ? fmtBRL(selectedRow.costPerKgProduced)
              : '—',
          sub: `Custo/tq: ${fmtBRL(selectedRow.costPerTank)} · Rec/tq: ${fmtBRL(selectedRow.revenuePerTank)}`,
          tone: 'text-warning-amber',
        },
        {
          label: 'Energia mensal',
          value: `${fmtNum(selectedRow.energyKwh)} kWh`,
          sub: `Custo: ${fmtBRL(selectedRow.energyCost)} (${fmtBRL(state.energyTariff)}/kWh)`,
          tone: 'text-cash-blue',
        },
        {
          label: 'OPEX & Alevinos',
          value: fmtBRL(selectedRow.totalOpex),
          sub:
            !state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0
              ? `Alev.: ${fmtNum(selectedRow.totalFingerlingsPurchased)} un (Pendente)`
              : `Alev.: ${fmtNum(selectedRow.totalFingerlingsPurchased)} un (${fmtBRL(selectedRow.fingerlingCostTotal)})`,
          tone: 'text-light-on-surface',
        },
        {
          label: 'Receita bruta',
          value: fmtBRL(selectedRow.grossRevenue),
          sub:
            selectedRow.otherRevenues > 0
              ? `Desp: ${fmtBRL(selectedRow.harvestRevenue)} + Outras: ${fmtBRL(selectedRow.otherRevenues)}`
              : `${fmtBRL(selectedRow.revenuePerKg)}/kg tilápia`,
          tone: 'text-light-primary',
        },
        {
          label: 'Resultado operacional',
          value: fmtBRL(selectedRow.opResult),
          sub:
            selectedRow.operatingMarginPct !== null
              ? `Margem op.: ${fmtDec(selectedRow.operatingMarginPct)}%`
              : 'Sem receita no mês',
          tone: selectedRow.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert',
        },
        {
          label: `Break-even (${BREAK_EVEN_LABELS[summary.breakEvenMetrics.selectedDefinition].shortLabel})`,
          value: breakEvenMonth ? `Mês ${breakEvenMonth}` : 'Não atingido',
          sub: `OPEX Mês: ${fmtBRL(selectedRow.confirmedOpex)} conf. · ${fmtBRL(selectedRow.pendingValidationOpex)} p/ validar`,
          tone: breakEvenMonth ? 'text-light-primary' : 'text-light-on-surface-variant',
        },
        {
          label: 'Caixa acumulado',
          value: fmtBRL(selectedRow.cashReserve),
          sub: `Livre pré-CAPEX: ${fmtBRL(selectedRow.freeCashBeforeCapex)}`,
          tone: selectedRow.cashReserve >= 0 ? 'text-cash-blue' : 'text-coral-alert',
        },
        {
          label: 'Reserva de segurança',
          value: fmtBRL(selectedRow.desiredSafetyReserve),
          sub: `Efetiva: ${fmtBRL(selectedRow.effectiveSafetyReserve)}`,
          tone: selectedRow.blockedByCash ? 'text-coral-alert' : 'text-light-on-surface-variant',
        },
      ]
    : [];

  const financialAuditCards = selectedRow
    ? [
        {
          label: 'Aportes acumulados',
          value: fmtBRL(selectedRow.cumulativeAportes),
          sub: `Mês: ${fmtBRL(selectedRow.aporte)} (início M${state.aporteStartMonth})`,
          tone: 'text-cash-blue',
        },
        {
          label: 'Receita bruta acumulada',
          value: fmtBRL(selectedRow.cumulativeGrossRevenue),
          sub: `Mês: ${fmtBRL(selectedRow.grossRevenue)} · Líq. mês: ${fmtBRL(selectedRow.netResult)}`,
          tone: 'text-light-primary',
        },
        {
          label: 'OPEX acumulado',
          value: fmtBRL(selectedRow.cumulativeTotalOpex),
          sub: `Mês: ${fmtBRL(selectedRow.totalOpex)} · Imp.: ${fmtBRL(selectedRow.taxes)}`,
          tone: 'text-light-on-surface',
        },
        {
          label: 'Result. operacional acum.',
          value: fmtBRL(selectedRow.cumulativeOpResult),
          sub: `Fluxo mês: ${fmtBRL(selectedRow.monthlyCashFlow)} · Giro req.: ${fmtBRL(selectedRow.workingCapitalRequired)}`,
          tone: selectedRow.cumulativeOpResult >= 0 ? 'text-light-primary' : 'text-coral-alert',
        },
        {
          label: 'CAPEX total acumulado',
          value: fmtBRL(selectedRow.cumulativeCapex),
          sub: `Tq: ${fmtBRL(selectedRow.tankInvestment)} (${selectedRow.cumulativePurchasedTanks} tq) · Extra: ${fmtBRL(selectedRow.extraCapex)}`,
          tone: 'text-warning-amber',
        },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeTab={activeTab}
        onTabChange={onTabChange}
        title="AquaScale — Simulador RAS"
        subtitle="1º ciclo 6m (M7–M11: 10g→800g, 95% sobrev., FCA 1,40), ciclo pós-repovoamento configurável (5m/6m), aportes M1+ e expansão M12+."
        topRightContent={
          <>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-positive-container text-on-positive-container font-label text-label-sm whitespace-nowrap shrink-0">
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                check_circle
              </span>
              Ciclo {state.growoutMonths}m • Aporte M{state.aporteStartMonth}+ • Exp. M12+
            </span>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                restart_alt
              </span>
              <span className="font-label text-label-md">Restaurar Padrão</span>
            </button>

            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                table_view
              </span>
              <span className="font-label text-label-md">CSV</span>
            </button>

            <button
              type="button"
              onClick={() => handleExport('json')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                data_object
              </span>
              <span className="font-label text-label-md">Exportar JSON</span>
            </button>

            <button
              type="button"
              onClick={() => handleExport('xml')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-primary hover:bg-positive-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                code
              </span>
              <span className="font-label text-label-md">Exportar XML</span>
            </button>
          </>
        }
        subBarRightContent={
          <>
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Horizonte:
              </span>
              <div
                role="tablist"
                aria-label="Horizonte"
                className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant"
              >
                {HORIZONS.map((h) => {
                  const active = state.horizon === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          horizon: h,
                          selectedMonth: Math.min(prev.selectedMonth, h),
                        }))
                      }
                      className={
                        active
                          ? 'px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md bg-light-surface-container-lowest text-light-primary border border-light-outline-variant whitespace-nowrap shrink-0 cursor-pointer'
                          : 'px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface whitespace-nowrap shrink-0 cursor-pointer'
                      }
                    >
                      {h}m
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                Ciclo pós-repov.:
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant">
                {([5, 6] as const).map((cm) => (
                  <button
                    key={cm}
                    type="button"
                    onClick={() => setGrowoutCycle(cm)}
                    className={
                      state.growoutMonths === cm
                        ? 'px-2 py-0.5 rounded-sm font-label text-label-sm bg-light-primary text-light-on-primary cursor-pointer whitespace-nowrap'
                        : 'px-2 py-0.5 rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer whitespace-nowrap'
                    }
                  >
                    {cm} meses
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                Modo expansão:
              </span>
              <select
                value={state.expansionScheduleMode}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    expansionScheduleMode: e.target.value as ExpansionScheduleMode,
                  }))
                }
                className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="cash_constrained">Executável por caixa (preserva reserva)</option>
                <option value="planned">Cronograma planejado (M12→195 tq)</option>
              </select>
            </label>

            <label className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                Rampa M1–M6:
              </span>
              <select
                value={state.rampTreatment}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    rampTreatment: e.target.value as RampTreatment,
                  }))
                }
                className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="clean">Reserva limpa (M1–M6 financiados externamente)</option>
                <option value="deduct">Descontar déficit M1–M6 no caixa</option>
              </select>
            </label>
          </>
        }
      />

      <main className="flex-1 max-w-screen-2xl w-full mx-auto px-gutter-lg lg:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        {state.expansionScheduleMode === 'cash_constrained' &&
          simRows[11] &&
          simRows[11].deferredExpansionTanks > 0 && (
            <div className="rounded border border-warning-amber bg-warning-container text-on-warning-container px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-start gap-gutter-sm max-w-4xl">
                <span className="material-symbols-outlined text-headline-sm shrink-0 mt-0.5" aria-hidden="true">
                  account_balance_wallet
                </span>
                <div className="font-body text-body-sm">
                  <strong>Por que a expansão foi adiada após o Mês 12?</strong> No modo{' '}
                  <strong>Executável por Caixa</strong>, o M12 possui caixa de{' '}
                  <strong className="tabular-nums">{fmtBRL(simRows[11].cashReserve)}</strong>{' '}
                  (abaixo da reserva mínima de{' '}
                  <strong className="tabular-nums">{fmtBRL(simRows[11].desiredSafetyReserve)}</strong>
                  {state.rampTreatment === 'deduct' && simRows[5] && simRows[5].cashReserve < 0
                    ? `, devido ao déficit acumulado de ${fmtBRL(simRows[5].cashReserve)} nos meses M1–M6 sem despesca`
                    : ''}
                  ). A 1ª aquisição ocorre no{' '}
                  <strong>
                    {firstPurchaseRow ? `Mês ${firstPurchaseRow.month}` : 'nenhum mês no horizonte'}
                  </strong>
                  .
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({ ...prev, expansionScheduleMode: 'planned' }))
                  }
                  className="px-gutter-sm py-1 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer whitespace-nowrap hover:opacity-90"
                >
                  Ver Cronograma Planejado (M12 = 11 tq)
                </button>
                {state.rampTreatment === 'deduct' && (
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({ ...prev, rampTreatment: 'clean' }))
                    }
                    className="px-gutter-sm py-1 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm cursor-pointer whitespace-nowrap hover:bg-light-surface-container"
                  >
                    Financiar rampa M1–M6 externamente
                  </button>
                )}
              </div>
            </div>
          )}
        {feedbackMsg && (
          <div className="rounded border border-light-primary bg-positive-container text-on-positive-container px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                info
              </span>
              <span className="font-body text-body-sm">{feedbackMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-on-positive-container hover:opacity-75 font-label text-label-sm cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {(!state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0) && (
          <div className="rounded border border-warning-amber bg-warning-container text-on-warning-container px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                warning
              </span>
              <span className="font-body text-body-sm">
                <strong>Preço unitário do alevino pendente de configuração:</strong> defina o valor na aba <em>OPEX</em> para que os custos de povoamento inicial, reposição e expansão sejam integralmente contabilizados.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setControlSection('opex')}
              className="font-label text-label-sm underline cursor-pointer whitespace-nowrap"
            >
              Configurar em OPEX
            </button>
          </div>
        )}

        {/* Inspection Month Header + Operational & Audited Financial KPIs */}
        <section aria-label="Indicadores operacionais e financeiros auditados do mês" className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel Operacional — Mês {effectiveSelectedMonth}
              </h2>
              <button
                type="button"
                onClick={() => onTabChange('producao')}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                  autorenew
                </span>
                <span>Produção Contínua</span>
              </button>
              <button
                type="button"
                onClick={() => onTabChange('auditoria')}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm border border-light-primary bg-positive-container text-on-positive-container font-label text-label-sm hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                  fact_check
                </span>
                <span>Auditar Mês {effectiveSelectedMonth}</span>
              </button>
              {selectedRow?.blockedByCash && (
                <span className="px-gutter-sm py-0.5 rounded-sm bg-coral-container text-on-coral-container font-label text-label-sm whitespace-nowrap">
                  Bloqueado por reserva mínima de capital de giro
                </span>
              )}
              {selectedRow && selectedRow.pendingExpensesCount > 0 && (
                <span className="px-gutter-sm py-0.5 rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap">
                  {selectedRow.pendingExpensesCount} despesa(s) pendente(s)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md font-body text-body-sm text-light-on-surface-variant tabular-nums">
              <span>
                30 povoados: <strong className="text-light-on-surface">{m30 ? `Mês ${m30.month}` : `>M${state.horizon}`}</strong>
              </span>
              <span>
                50 povoados: <strong className="text-light-on-surface">{m50 ? `Mês ${m50.month}` : `>M${state.horizon}`}</strong>
              </span>
              <span>
                {state.maxTanks} povoados: <strong className="text-light-on-surface">{mMax ? `Mês ${mMax.month}` : `Máx ${lastRow?.populatedTanks ?? 0}`}</strong>
              </span>
              <span>
                1ª compra exp.: <strong className="text-light-primary">{firstPurchaseRow ? `Mês ${firstPurchaseRow.month}` : 'Aguardando reserva'}</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-gutter-sm items-stretch">
            {kpiCards.map((k) => (
              <article
                key={k.label}
                className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-xs"
              >
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {k.label}
                </span>
                <span className={`font-headline text-title-md tabular-nums ${k.tone}`}>
                  {k.value}
                </span>
                <span className="font-body text-body-sm text-light-outline tabular-nums truncate" title={k.sub}>
                  {k.sub}
                </span>
              </article>
            ))}
          </div>

          {/* Dedicated Audited Financial Summary Row (§8) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm items-stretch">
            {financialAuditCards.map((k) => (
              <article
                key={k.label}
                className="h-full bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-xs"
              >
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {k.label}
                </span>
                <span className={`font-headline text-title-md tabular-nums ${k.tone}`}>
                  {k.value}
                </span>
                <span className="font-body text-body-sm text-light-outline tabular-nums truncate" title={k.sub}>
                  {k.sub}
                </span>
              </article>
            ))}
          </div>
        </section>

        {/* Mobile/Tablet Toggle for Controls */}
        <div className="lg:hidden flex items-center justify-between bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-md py-gutter-sm">
          <span className="font-title text-title-md text-light-on-surface">
            Parâmetros & Cadastros Editáveis
          </span>
          <button
            type="button"
            onClick={() => setControlsOpenMobile((prev) => !prev)}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-low text-light-primary font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              tune
            </span>
            <span>{controlsOpenMobile ? 'Ocultar' : 'Configurar'}</span>
          </button>
        </div>

        {/* 25% / 75% Desktop Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-gutter-lg items-start">
          {/* Painel de Controles Organizado em Sub-Abas (25%) */}
          <aside
            className={`${
              controlsOpenMobile ? 'flex' : 'hidden'
            } lg:flex lg:col-span-1 flex-col gap-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md`}
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Premissas do Modelo
                </h2>
                <p className="font-body text-body-sm text-light-outline">
                  150 m³/tq • 50 kg/m³ • Despesca integral (800g)
                </p>
              </div>
              <span className="material-symbols-outlined text-light-primary text-headline-md" aria-hidden="true">
                sliders
              </span>
            </div>

            {/* Section tabs */}
            <div className="grid grid-cols-5 gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant">
              {(
                [
                  { id: 'expansao', label: 'Caixa' },
                  { id: 'povoamento', label: 'Lotes' },
                  { id: 'biologia', label: 'Ração' },
                  { id: 'energia', label: 'Energia' },
                  { id: 'opex', label: 'OPEX' },
                ] as Array<{ id: ControlSection; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setControlSection(t.id)}
                  className={
                    controlSection === t.id
                      ? 'py-1.5 px-1 rounded-sm font-label text-label-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant cursor-pointer text-center whitespace-nowrap'
                      : 'py-1.5 px-1 rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer text-center whitespace-nowrap'
                  }
                >
                  {t.label}
                </button>
              ))}
            </div>

            {controlSection === 'expansao' && (
              <div className="flex flex-col gap-gutter-md">
                <ParamField
                  id="in-initial-tanks"
                  label="Tanques construídos M1"
                  value={state.initialBuiltTanks}
                  min={2}
                  max={30}
                  step={1}
                  onChange={(v) => setState((prev) => ({ ...prev, initialBuiltTanks: v }))}
                />
                <ParamField
                  id="in-max-tanks"
                  label="Meta máxima (tanques)"
                  value={state.maxTanks}
                  min={20}
                  max={200}
                  step={5}
                  onChange={(v) => setState((prev) => ({ ...prev, maxTanks: v }))}
                />
                <ParamField
                  id="in-tank-cost"
                  label="Custo por tanque (R$)"
                  value={state.tankCost}
                  min={10000}
                  max={60000}
                  step={1000}
                  widthClass="w-24"
                  onChange={(v) => setState((prev) => ({ ...prev, tankCost: v }))}
                />
                <ParamField
                  id="in-monthly-aporte"
                  label="Aporte mensal (R$)"
                  value={state.monthlyAporte}
                  min={0}
                  max={100000}
                  step={2500}
                  widthClass="w-24"
                  onChange={(v) => setState((prev) => ({ ...prev, monthlyAporte: v }))}
                />
                <ParamField
                  id="in-aporte-start"
                  label="Mês início do aporte"
                  value={state.aporteStartMonth}
                  min={1}
                  max={24}
                  step={1}
                  onChange={(v) => setState((prev) => ({ ...prev, aporteStartMonth: Math.max(1, v) }))}
                />
                <ParamField
                  id="in-initial-cap"
                  label="Teto M12–M23 (tq/mês)"
                  value={state.initialCap}
                  min={1}
                  max={5}
                  step={1}
                  onChange={(v) => setState((prev) => ({ ...prev, initialCap: v }))}
                />
                <ParamField
                  id="in-accel-interval"
                  label="Intervalo aceleração (m)"
                  value={state.accelInterval}
                  min={6}
                  max={24}
                  step={1}
                  onChange={(v) => setState((prev) => ({ ...prev, accelInterval: v }))}
                />
                <ParamField
                  id="in-fish-price"
                  label="Preço do peixe (R$/kg)"
                  value={state.fishPrice}
                  min={6}
                  max={20}
                  step={0.1}
                  onChange={(v) => setState((prev) => ({ ...prev, fishPrice: v }))}
                />
                <ParamField
                  id="in-feed-cost"
                  label="Preço da ração (R$/kg)"
                  value={state.feedCost}
                  min={2.0}
                  max={8.0}
                  step={0.1}
                  onChange={(v) => setState((prev) => ({ ...prev, feedCost: v }))}
                />
                <ParamField
                  id="in-other-revenues"
                  label="Outras receitas (R$/mês)"
                  value={state.otherRevenuesMonthly}
                  min={0}
                  max={100000}
                  step={1000}
                  widthClass="w-24"
                  onChange={(v) => setState((prev) => ({ ...prev, otherRevenuesMonthly: Math.max(0, v) }))}
                />

                <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Investimentos Extras (CAPEX)
                    </h3>
                    <button
                      type="button"
                      onClick={addExtraInvestment}
                      className="px-2 py-0.5 rounded-sm border border-light-primary bg-positive-container text-on-positive-container font-label text-label-sm cursor-pointer whitespace-nowrap"
                    >
                      + CAPEX
                    </button>
                  </div>
                  {state.extraInvestments.length === 0 ? (
                    <p className="font-body text-body-sm text-light-outline">
                      Nenhum investimento extra configurado além dos tanques.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
                      {state.extraInvestments.map((ex) => (
                        <div
                          key={ex.id}
                          className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-2 flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <label className="flex items-center gap-1.5 min-w-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={ex.enabled}
                                onChange={(e) =>
                                  updateExtraInvestment(ex.id, { enabled: e.target.checked })
                                }
                              />
                              <input
                                type="text"
                                value={ex.name}
                                onChange={(e) =>
                                  updateExtraInvestment(ex.id, { name: e.target.value })
                                }
                                className="bg-transparent font-label text-label-sm text-light-on-surface min-w-0 w-full focus:outline-none focus:underline"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => removeExtraInvestment(ex.id)}
                              aria-label="Remover investimento extra"
                              className="text-coral-alert font-label text-label-sm px-1 cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                          <div className="grid grid-cols-12 gap-1 items-center text-label-sm">
                            <select
                              value={ex.category}
                              onChange={(e) =>
                                updateExtraInvestment(ex.id, {
                                  category: e.target.value as ExtraInvestmentCategory,
                                })
                              }
                              className="col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5"
                            >
                              <option value="Equipamentos">Equipamentos</option>
                              <option value="Infraestrutura">Infraestrutura</option>
                              <option value="Reforma">Reforma</option>
                              <option value="Energia Solar">Energia Solar</option>
                              <option value="Fábrica de Ração">Fábrica de Ração</option>
                              <option value="Outros">Outros</option>
                            </select>
                            <input
                              type="number"
                              min={1}
                              max={state.horizon}
                              step={1}
                              value={ex.month}
                              onChange={(e) =>
                                updateExtraInvestment(ex.id, {
                                  month: Math.min(state.horizon, Math.max(1, parseInt(e.target.value, 10) || 1)),
                                })
                              }
                              title="Mês de desembolso"
                              className="col-span-2 text-right bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5 tabular-nums"
                            />
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={ex.amount}
                              onChange={(e) =>
                                updateExtraInvestment(ex.id, {
                                  amount: Math.max(0, parseFloat(e.target.value) || 0),
                                })
                              }
                              className="col-span-5 text-right bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5 tabular-nums"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Reserva de Capital de Giro
                  </h3>
                  <label className="flex items-center justify-between gap-gutter-sm cursor-pointer">
                    <span className="font-body text-body-sm text-light-on-surface">
                      Ativar reserva de segurança
                    </span>
                    <input
                      type="checkbox"
                      checked={state.preserveCushion}
                      onChange={(e) =>
                        setState((prev) => ({ ...prev, preserveCushion: e.target.checked }))
                      }
                    />
                  </label>
                  <label className="flex items-center justify-between gap-gutter-sm cursor-pointer">
                    <span className="font-body text-body-sm text-light-on-surface">
                      Bloquear compra abaixo do mínimo
                    </span>
                    <input
                      type="checkbox"
                      checked={state.blockBelowMin}
                      onChange={(e) =>
                        setState((prev) => ({ ...prev, blockBelowMin: e.target.checked }))
                      }
                    />
                  </label>
                  <ParamField
                    id="in-reserve-months"
                    label="Meses de OPEX em reserva"
                    value={state.reserveMonths}
                    min={0}
                    max={6}
                    step={0.5}
                    onChange={(v) => setState((prev) => ({ ...prev, reserveMonths: v }))}
                  />
                  <ParamField
                    id="in-min-wc"
                    label="Piso fixo de giro (R$)"
                    value={state.minWorkingCapitalFixed}
                    min={0}
                    max={300000}
                    step={10000}
                    widthClass="w-24"
                    onChange={(v) => setState((prev) => ({ ...prev, minWorkingCapitalFixed: v }))}
                  />

                  {selectedRow && (
                    <div className="rounded bg-light-surface-container-low p-gutter-sm border border-light-outline-variant flex flex-col gap-1 text-body-sm">
                      <span className="font-label text-label-sm text-light-primary">
                        Transparência Mês {selectedRow.month}
                      </span>
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant">Caixa pré-CAPEX:</span>
                        <span className="tabular-nums font-semibold">{fmtBRL(selectedRow.cashBeforeCapex)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant">Reserva desejada:</span>
                        <span className="tabular-nums">{fmtBRL(selectedRow.desiredSafetyReserve)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant">Reserva efetiva:</span>
                        <span className="tabular-nums">{fmtBRL(selectedRow.effectiveSafetyReserve)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant">Livre pré-CAPEX:</span>
                        <span className="tabular-nums font-semibold text-cash-blue">
                          {fmtBRL(selectedRow.freeCashBeforeCapex)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-light-outline-variant">
                        <span className="text-light-on-surface-variant">Livre pós-CAPEX:</span>
                        <span className="tabular-nums font-semibold text-light-primary">
                          {fmtBRL(selectedRow.freeCashAfterCapex)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant">Cap. ext. M1–M5 acum.:</span>
                        <span className="tabular-nums">{fmtBRL(selectedRow.cumulativeExternalFinancing)}</span>
                      </div>
                    </div>
                  )}

                  <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-sm">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Prazos de Caixa (Visão B)
                    </h3>
                    <ParamField
                      id="in-sales-delay"
                      label="Prazo receb. vendas (meses)"
                      value={state.salesReceiptDelayMonths}
                      min={0}
                      max={3}
                      step={1}
                      onChange={(v) => setState((prev) => ({ ...prev, salesReceiptDelayMonths: v }))}
                    />
                    <ParamField
                      id="in-feed-delay"
                      label="Prazo pagto ração (meses)"
                      value={state.feedPaymentDelayMonths}
                      min={0}
                      max={3}
                      step={1}
                      onChange={(v) => setState((prev) => ({ ...prev, feedPaymentDelayMonths: v }))}
                    />
                    <ParamField
                      id="in-supp-delay"
                      label="Prazo fornecedores (meses)"
                      value={state.suppliersPaymentDelayMonths}
                      min={0}
                      max={3}
                      step={1}
                      onChange={(v) => setState((prev) => ({ ...prev, suppliersPaymentDelayMonths: v }))}
                    />
                  </div>
                </div>
              </div>
            )}

            {controlSection === 'povoamento' && (
              <div className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Cronograma M1–M11
                    </h3>
                    <p className="font-body text-body-sm text-light-outline">
                      Total programado: {scheduleSum} / {state.initialBuiltTanks} tanques
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        initialStockingSchedule: [2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0],
                      }))
                    }
                    className="px-gutter-xs py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-primary cursor-pointer whitespace-nowrap"
                  >
                    Padrão 2/mês
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-gutter-xs">
                  {state.initialStockingSchedule.map((val, idx) => (
                    <label
                      key={idx}
                      className="flex items-center justify-between gap-1 rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1"
                    >
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        M{idx + 1}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={1}
                        value={val}
                        onChange={(e) => updateScheduleAt(idx, parseInt(e.target.value, 10) || 0)}
                        className="w-10 text-right bg-transparent font-body text-body-sm tabular-nums focus:outline-none"
                      />
                    </label>
                  ))}
                </div>

                <ParamField
                  id="in-fingerlings"
                  label="Alevinos / tanque"
                  value={state.initialFingerlingsPerTank}
                  min={3000}
                  max={25000}
                  step={500}
                  widthClass="w-24"
                  onChange={(v) => setState((prev) => ({ ...prev, initialFingerlingsPerTank: v }))}
                />
                <ParamField
                  id="in-init-weight"
                  label="Peso inicial (g)"
                  value={state.initialWeightG}
                  min={1}
                  max={30}
                  step={1}
                  onChange={(v) => setState((prev) => ({ ...prev, initialWeightG: v }))}
                />
                <ParamField
                  id="in-target-weight"
                  label="Peso de despesca (g)"
                  value={state.desiredHarvestWeightG}
                  min={350}
                  max={1200}
                  step={25}
                  onChange={(v) =>
                    setState((prev) => ({
                      ...prev,
                      desiredHarvestWeightG: v,
                      targetHarvestWeightG: v,
                    }))
                  }
                />
                <ParamField
                  id="in-cycle-survival"
                  label="Sobrevivência do ciclo (%)"
                  value={state.cycleSurvivalPct}
                  min={70}
                  max={100}
                  step={0.5}
                  onChange={(v) =>
                    setState((prev) => ({
                      ...prev,
                      cycleSurvivalPct: v,
                      monthlySurvivalPct: Number(
                        (
                          Math.pow(
                            Math.max(0.4, Math.min(1, v / 100)),
                            1 / Math.max(1, prev.growoutMonths)
                          ) * 100
                        ).toFixed(4)
                      ),
                    }))
                  }
                />
                <ParamField
                  id="in-fca-global"
                  label="FCA padrão (engorda)"
                  value={state.fca}
                  min={0.9}
                  max={2.4}
                  step={0.05}
                  onChange={(v) => setState((prev) => ({ ...prev, fca: v }))}
                />
              </div>
            )}

            {controlSection === 'biologia' && (
              <div className="flex flex-col gap-gutter-md">
                <div className="rounded bg-warning-container text-on-warning-container p-gutter-sm font-body text-body-sm">
                  Premissas auditáveis e editáveis. Selecione o método de despesca, arraçoamento e reposição contínua.
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Método de cálculo da despesca
                  </span>
                  <select
                    value={state.harvestMethod}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        harvestMethod: e.target.value as HarvestMethod,
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm"
                  >
                    <option value="live_biomass">Método A — % sobre biomassa viva</option>
                    <option value="programmed_capacity">Método B — % sobre capacidade (7.500 kg/tq)</option>
                  </select>
                </label>

                <ParamField
                  id="in-harvest-rate"
                  label="Taxa base de despesca (%)"
                  value={state.harvestRatePct}
                  min={5}
                  max={40}
                  step={1}
                  onChange={(v) => setState((prev) => ({ ...prev, harvestRatePct: v }))}
                />

                <label className="flex items-center justify-between gap-gutter-sm cursor-pointer">
                  <span className="font-body text-body-sm text-light-on-surface">
                    Reposição contínua de alevinos (M5+)
                  </span>
                  <input
                    type="checkbox"
                    checked={state.continuousRestocking}
                    onChange={(e) =>
                      setState((prev) => ({ ...prev, continuousRestocking: e.target.checked }))
                    }
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Estratégia de retirada e reposição
                  </span>
                  <select
                    value={state.restockingMode}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        restockingMode: e.target.value as RestockingMode,
                        harvestStrategy:
                          e.target.value === 'integral_tank_prep' ? 'integral' : 'partial',
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm"
                  >
                    <option value="partial_compatible">Parcial contínua + lote independente</option>
                    <option value="integral_tank_prep">Tudo-dentro/tudo-fora (integral + vazio)</option>
                    <option value="staggered_compartments">Escalonado por tanques</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-gutter-xs">
                  <label className="flex flex-col gap-0.5">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Engorda (m)</span>
                    <input
                      type="number"
                      min={3}
                      max={10}
                      step={1}
                      value={state.growoutMonths}
                      onChange={(e) =>
                        setState((prev) => ({
                          ...prev,
                          growoutMonths: Math.max(3, parseInt(e.target.value, 10) || 5),
                        }))
                      }
                      className="text-right rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1 text-body-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Peso mín. (g)</span>
                    <input
                      type="number"
                      min={200}
                      max={900}
                      step={25}
                      value={state.minCommercialWeightG}
                      onChange={(e) =>
                        setState((prev) => ({
                          ...prev,
                          minCommercialWeightG: Math.max(200, parseInt(e.target.value, 10) || 400),
                        }))
                      }
                      className="text-right rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1 text-body-sm tabular-nums"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Tipo de despesca
                  </span>
                  <select
                    value={state.harvestStrategy}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        harvestStrategy: e.target.value as HarvestStrategy,
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm"
                  >
                    <option value="partial">Parcial (% do tanque elegível)</option>
                    <option value="integral">Integral (esvaziar tanque na despesca)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 pt-gutter-xs border-t border-light-outline-variant">
                  <span className="font-label text-label-md text-light-on-surface">
                    Método primário de arraçoamento
                  </span>
                  <select
                    value={state.feedMethod}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        feedMethod: e.target.value as FeedProjectionMethod,
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm"
                  >
                    <option value="feeding_rate">Taxa alimentar diária (% biomassa)</option>
                    <option value="fca_growth">Crescimento esperado × FCA</option>
                  </select>
                </label>

                <ParamField
                  id="in-feeding-days"
                  label="Dias de alimentação / mês"
                  value={state.feedingDaysPerMonth}
                  min={20}
                  max={31}
                  step={1}
                  onChange={(v) => setState((prev) => ({ ...prev, feedingDaysPerMonth: v }))}
                />

                <label className="flex items-center justify-between gap-gutter-sm cursor-pointer">
                  <span className="font-body text-body-sm text-light-on-surface">
                    Ajuste metabólico por temperatura
                  </span>
                  <input
                    type="checkbox"
                    checked={state.useTemperatureFactor}
                    onChange={(e) =>
                      setState((prev) => ({ ...prev, useTemperatureFactor: e.target.checked }))
                    }
                  />
                </label>

                {state.useTemperatureFactor && (
                  <ParamField
                    id="in-temp-c"
                    label="Temperatura da água (°C)"
                    value={state.temperatureC}
                    min={18}
                    max={32}
                    step={0.5}
                    onChange={(v) => setState((prev) => ({ ...prev, temperatureC: v }))}
                  />
                )}

                <label className="flex items-center justify-between gap-gutter-sm cursor-pointer">
                  <span className="font-body text-body-sm text-light-on-surface">
                    Usar preço de ração por fase
                  </span>
                  <input
                    type="checkbox"
                    checked={state.usePhaseFeedPrice}
                    onChange={(e) =>
                      setState((prev) => ({ ...prev, usePhaseFeedPrice: e.target.checked }))
                    }
                  />
                </label>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Curva de Arraçoamento por Fase (M1–M7+)
                  </span>
                  <div className="flex flex-col gap-1.5 max-h-[340px] overflow-y-auto pr-1">
                    {state.feedingCurve.map((pt) => (
                      <div
                        key={pt.age}
                        className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-2 flex flex-col gap-1"
                        title={pt.feedType}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-label-sm text-light-on-surface">
                            M{pt.age}{pt.age === 7 ? '+' : ''} · {pt.label}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {pt.feedType}
                          </span>
                        </div>
                        <div className="grid grid-cols-6 gap-1 text-label-sm">
                          <label className="flex flex-col">
                            <span className="text-light-outline">Peso mín (g)</span>
                            <input
                              type="number"
                              step={10}
                              min={0}
                              value={pt.minWeightG ?? 0}
                              onChange={(e) =>
                                updateCurvePoint(pt.age, 'minWeightG', parseFloat(e.target.value) || 0)
                              }
                              className="bg-light-surface-container-lowest rounded-xs border border-light-outline-variant px-1 py-0.5 text-right tabular-nums"
                            />
                          </label>
                          <label className="flex flex-col">
                            <span className="text-light-outline">Peso máx (g)</span>
                            <input
                              type="number"
                              step={10}
                              min={0}
                              value={pt.maxWeightG ?? 0}
                              onChange={(e) =>
                                updateCurvePoint(pt.age, 'maxWeightG', parseFloat(e.target.value) || 0)
                              }
                              className="bg-light-surface-container-lowest rounded-xs border border-light-outline-variant px-1 py-0.5 text-right tabular-nums"
                            />
                          </label>
                          <label className="flex flex-col">
                            <span className="text-light-outline">Pellet (mm)</span>
                            <input
                              type="text"
                              value={pt.pelletSizeMm ?? ''}
                              onChange={(e) =>
                                updateCurveText(pt.age, 'pelletSizeMm', e.target.value)
                              }
                              className="bg-light-surface-container-lowest rounded-xs border border-light-outline-variant px-1 py-0.5 text-center"
                            />
                          </label>
                          <label className="flex flex-col">
                            <span className="text-light-outline">Tratos/dia</span>
                            <input
                              type="number"
                              step={1}
                              min={1}
                              max={8}
                              value={pt.mealsPerDay ?? 3}
                              onChange={(e) =>
                                updateCurvePoint(pt.age, 'mealsPerDay', parseInt(e.target.value, 10) || 2)
                              }
                              className="bg-light-surface-container-lowest rounded-xs border border-light-outline-variant px-1 py-0.5 text-right tabular-nums"
                            />
                          </label>
                          <label className="flex flex-col">
                            <span className="text-light-outline">%/dia · FCA</span>
                            <div className="flex gap-0.5">
                              <input
                                type="number"
                                step={0.1}
                                min={0.5}
                                max={12}
                                value={pt.dailyRatePct}
                                onChange={(e) =>
                                  updateCurvePoint(pt.age, 'dailyRatePct', parseFloat(e.target.value) || 1)
                                }
                                title="Taxa diária (%)"
                                className="w-1/2 bg-light-surface-container-lowest rounded-xs border border-light-outline-variant px-0.5 py-0.5 text-right tabular-nums"
                              />
                              <input
                                type="number"
                                step={0.05}
                                min={0.8}
                                max={2.5}
                                value={pt.phaseFca}
                                onChange={(e) =>
                                  updateCurvePoint(pt.age, 'phaseFca', parseFloat(e.target.value) || 1.2)
                                }
                                title="FCA da fase"
                                className="w-1/2 bg-light-surface-container-lowest rounded-xs border border-light-outline-variant px-0.5 py-0.5 text-right tabular-nums"
                              />
                            </div>
                          </label>
                          <label className="flex flex-col">
                            <span className="text-light-outline">R$/kg</span>
                            <input
                              type="number"
                              step={0.1}
                              min={1}
                              max={12}
                              value={pt.phaseFeedPrice}
                              onChange={(e) =>
                                updateCurvePoint(pt.age, 'phaseFeedPrice', parseFloat(e.target.value) || 4.0)
                              }
                              className="bg-light-surface-container-lowest rounded-xs border border-light-outline-variant px-1 py-0.5 text-right tabular-nums"
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {controlSection === 'energia' && (
              <div className="flex flex-col gap-gutter-md">
                <ParamField
                  id="in-tariff"
                  label="Tarifa elétrica (R$/kWh)"
                  value={state.energyTariff}
                  min={0.3}
                  max={1.8}
                  step={0.02}
                  onChange={(v) => setState((prev) => ({ ...prev, energyTariff: v }))}
                />
                <ParamField
                  id="in-sector-tanks"
                  label="Tanques por setor"
                  value={state.tanksPerSector}
                  min={1}
                  max={20}
                  step={1}
                  onChange={(v) => setState((prev) => ({ ...prev, tanksPerSector: v }))}
                />

                <div className="flex flex-col gap-gutter-xs max-h-[420px] overflow-y-auto pr-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Equipamentos ({state.equipment.length} itens editáveis)
                  </span>
                  {state.equipment.map((eq) => (
                    <div
                      key={eq.id}
                      className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-2 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 cursor-pointer min-w-0">
                          <input
                            type="checkbox"
                            checked={eq.enabled}
                            onChange={(e) => updateEquipment(eq.id, { enabled: e.target.checked })}
                          />
                          <span className="font-label text-label-sm text-light-on-surface truncate">
                            {eq.name}
                          </span>
                        </label>
                        <select
                          value={eq.scope}
                          onChange={(e) =>
                            updateEquipment(eq.id, { scope: e.target.value as EquipmentScope })
                          }
                          className="rounded-xs border border-light-outline-variant bg-light-surface-container-lowest px-1 py-0.5 text-label-sm"
                        >
                          <option value="shared">Compartilhado</option>
                          <option value="per_sector">Por setor</option>
                          <option value="per_tank">Por tanque</option>
                          <option value="per_active_unit">Por unid. ligada</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-5 gap-1 text-label-sm">
                        <label className="flex flex-col">
                          <span className="text-light-outline">kW</span>
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            value={eq.powerKw}
                            onChange={(e) =>
                              updateEquipment(eq.id, { powerKw: parseFloat(e.target.value) || 0 })
                            }
                            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5 tabular-nums text-right"
                          />
                        </label>
                        <label className="flex flex-col">
                          <span className="text-light-outline">Inst.</span>
                          <input
                            type="number"
                            step={1}
                            min={0}
                            value={eq.quantity}
                            onChange={(e) =>
                              updateEquipment(eq.id, { quantity: parseInt(e.target.value, 10) || 0 })
                            }
                            title="Quantidade instalada"
                            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5 tabular-nums text-right"
                          />
                        </label>
                        <label className="flex flex-col">
                          <span className="text-light-outline">Lig.</span>
                          <input
                            type="number"
                            step={1}
                            min={0}
                            max={eq.quantity}
                            value={eq.activeQuantity ?? eq.quantity}
                            onChange={(e) =>
                              updateEquipment(eq.id, {
                                activeQuantity: Math.min(
                                  eq.quantity,
                                  Math.max(0, parseInt(e.target.value, 10) || 0)
                                ),
                              })
                            }
                            title="Quantidade efetivamente ligada"
                            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5 tabular-nums text-right"
                          />
                        </label>
                        <label className="flex flex-col">
                          <span className="text-light-outline">h/dia</span>
                          <input
                            type="number"
                            step={1}
                            min={0}
                            max={24}
                            value={eq.hoursPerDay}
                            onChange={(e) =>
                              updateEquipment(eq.id, { hoursPerDay: parseFloat(e.target.value) || 0 })
                            }
                            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5 tabular-nums text-right"
                          />
                        </label>
                        <label className="flex flex-col">
                          <span className="text-light-outline">Fator</span>
                          <input
                            type="number"
                            step={0.05}
                            min={0}
                            max={1}
                            value={eq.utilizationFactor}
                            onChange={(e) =>
                              updateEquipment(eq.id, {
                                utilizationFactor: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5 tabular-nums text-right"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {controlSection === 'opex' && (
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Central de Custos & Tributos
                  </h3>
                  <button
                    type="button"
                    onClick={addCustomExpense}
                    className="px-2 py-1 rounded-sm border border-light-primary bg-positive-container text-on-positive-container font-label text-label-sm cursor-pointer whitespace-nowrap"
                  >
                    + Despesa
                  </button>
                </div>

                <div className="flex flex-col gap-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low p-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={state.fingerlingPriceConfigured}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            fingerlingPriceConfigured: e.target.checked,
                          }))
                        }
                      />
                      <span className="font-label text-label-sm text-light-on-surface">
                        Preço do alevino (R$/un)
                      </span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      {(!state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0) && (
                        <span className="px-1.5 py-0.5 rounded-xs bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap">
                          Pendente
                        </span>
                      )}
                      <input
                        type="number"
                        step={0.01}
                        min={0}
                        value={state.opexConfig.fingerlingPrice}
                        onChange={(e) => updateFingerlingPrice(parseFloat(e.target.value) || 0)}
                        className="w-24 text-right rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 text-body-sm tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="font-body text-body-sm text-light-outline flex justify-between tabular-nums">
                    <span>Inicial / Repos. / Exp.:</span>
                    <span>
                      {fmtNum(selectedRow?.initialStockingFingerlings || 0)} / {fmtNum(selectedRow?.restockingFingerlings || 0)} / {fmtNum(selectedRow?.expansionStockingFingerlings || 0)}
                    </span>
                  </div>
                  {(!state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0) && (
                    <div className="pt-1 border-t border-light-outline-variant flex items-center justify-between gap-2 text-label-sm">
                      <span className="text-on-warning-container">
                        Simulação paralela (não altera OPEX):
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step={0.01}
                          min={0}
                          value={state.simulatedFingerlingPrice ?? 0.25}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              simulatedFingerlingPrice: Math.max(0, parseFloat(e.target.value) || 0),
                            }))
                          }
                          aria-label="Preço simulado do alevino"
                          className="w-16 text-right rounded-xs border border-light-outline-variant bg-light-surface-container-lowest px-1 py-0.5 tabular-nums"
                        />
                        <span className="font-semibold tabular-nums text-warning-amber">
                          +{fmtBRL(selectedRow?.estimatedPendingFingerlingCost || 0)}/mês
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-2 flex items-center justify-between gap-2 text-label-sm">
                  <span className="text-light-on-surface-variant">Critério Break-even:</span>
                  <select
                    value={state.breakEvenDefinition ?? 'cumulative_op_result'}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        breakEvenDefinition: e.target.value as BreakEvenDefinition,
                      }))
                    }
                    className="rounded-xs border border-light-outline-variant bg-light-surface-container-lowest px-1.5 py-0.5 text-label-sm max-w-[180px]"
                  >
                    {(Object.keys(BREAK_EVEN_LABELS) as BreakEvenDefinition[]).map((defKey) => (
                      <option key={defKey} value={defKey}>
                        {BREAK_EVEN_LABELS[defKey].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5 max-h-[340px] overflow-y-auto pr-1">
                  {state.expenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-2 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <label className="flex items-center gap-1.5 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={exp.enabled}
                            onChange={(e) => updateExpense(exp.id, { enabled: e.target.checked })}
                          />
                          <input
                            type="text"
                            value={exp.name}
                            onChange={(e) => updateExpense(exp.id, { name: e.target.value })}
                            className="bg-transparent font-label text-label-sm text-light-on-surface min-w-0 w-full focus:outline-none focus:underline"
                          />
                        </label>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus: ExpenseValidationStatus =
                                exp.validationStatus === 'pendente_validacao'
                                  ? 'validado'
                                  : 'pendente_validacao';
                              updateExpense(exp.id, { validationStatus: nextStatus });
                            }}
                            title={exp.sizingCriteria || 'Clique para alternar validação'}
                            className={`px-1.5 py-0.5 rounded-xs font-label text-label-sm cursor-pointer whitespace-nowrap ${
                              exp.validationStatus === 'pendente_validacao'
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-positive-container text-on-positive-container'
                            }`}
                          >
                            {exp.validationStatus === 'pendente_validacao' ? 'Validar' : 'Validado'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateExpense(exp.id, {
                                configured: !exp.configured,
                                origin: !exp.configured ? 'manual' : 'pendente',
                              })
                            }
                            className={`px-1.5 py-0.5 rounded-xs font-label text-label-sm cursor-pointer whitespace-nowrap ${
                              exp.configured
                                ? 'bg-light-surface-container text-light-on-surface'
                                : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            {exp.configured ? 'Config.' : 'Pendente'}
                          </button>
                        </div>
                      </div>
                      {exp.sizingCriteria && (
                        <p className="text-[11px] text-light-outline leading-tight">
                          {exp.sizingCriteria}
                        </p>
                      )}
                      <div className="grid grid-cols-12 gap-1 items-center text-label-sm">
                        <input
                          type="number"
                          step={50}
                          min={0}
                          value={exp.amount}
                          onChange={(e) =>
                            updateExpense(exp.id, {
                              amount: Math.max(0, parseFloat(e.target.value) || 0),
                              origin: 'manual',
                            })
                          }
                          className="col-span-4 text-right bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5 tabular-nums"
                        />
                        <select
                          value={exp.periodicity}
                          onChange={(e) =>
                            updateExpense(exp.id, {
                              periodicity: e.target.value as ExpensePeriodicity,
                            })
                          }
                          className="col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5"
                        >
                          <option value="monthly">Mensal</option>
                          <option value="per_populated_tank">Por tq pov.</option>
                          <option value="per_built_tank">Por tq constr.</option>
                          <option value="annual">Anual</option>
                          <option value="one_time">Pontual</option>
                        </select>
                        <select
                          value={exp.classification}
                          onChange={(e) =>
                            updateExpense(exp.id, {
                              classification: e.target.value as ExpenseClassification,
                            })
                          }
                          className="col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-1 py-0.5"
                        >
                          <option value="fixed">Fixo</option>
                          <option value="variable">Var.</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Impostos & Financeiro
                    </h3>
                    <label className="flex items-center gap-1 text-label-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={state.taxConfig.configured}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            taxConfig: { ...prev.taxConfig, configured: e.target.checked },
                          }))
                        }
                      />
                      <span>Ativo</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={state.taxConfig.regimeName}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        taxConfig: { ...prev.taxConfig, regimeName: e.target.value },
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1 text-body-sm"
                  />
                  <div className="grid grid-cols-2 gap-gutter-xs">
                    <label className="flex flex-col gap-0.5">
                      <span className="font-label text-label-sm text-light-on-surface-variant">Alíquota (%)</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        max={40}
                        value={state.taxConfig.ratePct}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            taxConfig: {
                              ...prev.taxConfig,
                              ratePct: Math.max(0, parseFloat(e.target.value) || 0),
                            },
                          }))
                        }
                        className="text-right rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1 text-body-sm tabular-nums"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="font-label text-label-sm text-light-on-surface-variant">Desp. fin. (R$/m)</span>
                      <input
                        type="number"
                        step={250}
                        min={0}
                        value={state.taxConfig.financialExpensesMonthly}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            taxConfig: {
                              ...prev.taxConfig,
                              financialExpensesMonthly: Math.max(0, parseFloat(e.target.value) || 0),
                            },
                          }))
                        }
                        className="text-right rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1 text-body-sm tabular-nums"
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Pipeline Pós-Mês 12
                  </h3>
                  <ParamField
                    id="in-constr-m"
                    label="Meses de construção"
                    value={state.constructionMonths}
                    min={0}
                    max={6}
                    step={1}
                    onChange={(v) => setState((prev) => ({ ...prev, constructionMonths: v }))}
                  />
                  <ParamField
                    id="in-prep-m"
                    label="Meses de preparo sanitário"
                    value={state.prepMonths}
                    min={0}
                    max={3}
                    step={1}
                    onChange={(v) => setState((prev) => ({ ...prev, prepMonths: v }))}
                  />
                  <ParamField
                    id="in-batch-size"
                    label="Lote de povoamento pós-M12"
                    value={state.expansionBatchSize}
                    min={1}
                    max={5}
                    step={1}
                    onChange={(v) => setState((prev) => ({ ...prev, expansionBatchSize: v }))}
                  />
                </div>
              </div>
            )}
          </aside>

          {/* Área Analítica (75%) */}
          <div className="lg:col-span-3 flex flex-col gap-gutter-lg min-w-0">
            {/* Gráfico Principal Combinado */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    Evolução da Expansão, Receita e Reserva Financeira
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Povoamento progressivo (M1–M5), estabilização (M6–M11) e expansão física condicionada ao caixa e capital de giro a partir do Mês 12.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setShowRevenueLine((v) => !v)}
                    className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm border cursor-pointer whitespace-nowrap transition-colors duration-state-change ${
                      showRevenueLine
                        ? 'bg-warning-container border-warning-amber text-on-warning-container'
                        : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant'
                    }`}
                  >
                    {showRevenueLine ? 'Ocultar Receita' : 'Mostrar Receita'}
                  </button>

                  <div className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant">
                    {(
                      [
                        { id: 'all', label: 'Completo' },
                        { id: '1-36', label: 'M1–M36' },
                        { id: '37-72', label: 'M37–M72' },
                      ] as Array<{ id: ChartZoom; label: string }>
                    ).map((z) => {
                      const active = state.zoom === z.id;
                      return (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() => setState((prev) => ({ ...prev, zoom: z.id }))}
                          className={
                            active
                              ? 'px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant cursor-pointer whitespace-nowrap'
                              : 'px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer whitespace-nowrap'
                          }
                        >
                          {z.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-wrap items-center gap-gutter-md">
                  <div className="flex items-center gap-gutter-xs">
                    <span className="w-3 h-3 rounded-sm bg-light-primary inline-block" />
                    <span className="font-label text-label-sm text-light-on-surface">
                      Povoados (esq.)
                    </span>
                  </div>
                  {showRevenueLine && (
                    <div className="flex items-center gap-gutter-xs">
                      <span className="w-4 h-0.5 bg-warning-amber inline-block" />
                      <span className="font-label text-label-sm text-light-on-surface">
                        Receita (dir.)
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-gutter-xs">
                    <span className="w-4 h-0.5 bg-sage-profit inline-block" />
                    <span className="font-label text-label-sm text-light-on-surface">
                      Resultado op. (dir.)
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-xs">
                    <span className="w-4 h-0.5 bg-cash-blue inline-block" />
                    <span className="font-label text-label-sm text-light-on-surface">
                      Caixa (dir.)
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-xs">
                    <span className="w-4 h-0.5 border-t-2 border-dashed border-coral-alert inline-block" />
                    <span className="font-label text-label-sm text-coral-alert">
                      Reserva segurança (dir.)
                    </span>
                  </div>
                </div>
                <span className="px-gutter-sm py-gutter-xs rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums">
                  {constrainedMonths} meses (M12+) limitados por reserva mínima
                </span>
              </div>

              <div ref={chartWrapperRef} className="relative w-full">
                <div className="w-full overflow-x-auto">
                  <div className="min-w-[680px]">
                    <svg
                      ref={svgRef}
                      viewBox={`0 0 ${W} ${H}`}
                      className="w-full h-auto block select-none cursor-pointer"
                      role="img"
                      aria-label="Gráfico principal de tanques povoados, receita, resultado operacional, caixa e reserva mínima"
                      onMouseMove={handleSvgMouseMove}
                      onMouseLeave={() => setHoveredMonth(null)}
                      onClick={handleSvgClick}
                    >
                      {[0, 1, 2, 3, 4].map((i) => {
                        const y = pad.top + (ch / 4) * i;
                        const tankTick = Math.round(maxTanksChart * (1 - i / 4));
                        const moneyTick = maxMoney - (moneyRange * i) / 4;
                        return (
                          <g key={i}>
                            <line
                              x1={pad.left}
                              y1={y}
                              x2={W - pad.right}
                              y2={y}
                              stroke="#E1E3E0"
                              strokeWidth="1"
                            />
                            <text
                              x={pad.left - 8}
                              y={y + 4}
                              textAnchor="end"
                              fill="#6F7975"
                              fontSize="11"
                              fontFamily="Instrument Sans"
                            >
                              {tankTick}
                            </text>
                            <text
                              x={W - pad.right + 8}
                              y={y + 4}
                              textAnchor="start"
                              fill="#28649E"
                              fontSize="11"
                              fontFamily="Instrument Sans"
                            >
                              {(moneyTick / 1000).toFixed(0)}k
                            </text>
                          </g>
                        );
                      })}

                      {minMoney < 0 && (
                        <line
                          x1={pad.left}
                          y1={yMoney(0)}
                          x2={W - pad.right}
                          y2={yMoney(0)}
                          stroke="#BFC9C4"
                          strokeDasharray="4 3"
                          strokeWidth="1"
                        />
                      )}

                      {[5, 12, 24, 36, 48, 60].map((m) => {
                        const idx = visibleRows.findIndex((r) => r.month === m);
                        if (idx < 0) return null;
                        const cx = pad.left + idx * xStep + xStep / 2;
                        return (
                          <g key={m}>
                            <line
                              x1={cx}
                              y1={pad.top}
                              x2={cx}
                              y2={pad.top + ch}
                              stroke={m === 12 ? '#0E5647' : '#BFC9C4'}
                              strokeDasharray="2 3"
                              strokeWidth={m === 12 ? '1.3' : '1'}
                            />
                            <text
                              x={cx}
                              y={pad.top - 8}
                              textAnchor="middle"
                              fill={m === 12 ? '#0E5647' : '#4C635B'}
                              fontSize="10"
                              fontWeight="600"
                              fontFamily="Instrument Sans"
                            >
                              M{m}
                            </text>
                          </g>
                        );
                      })}

                      {hoveredIdx >= 0 && (
                        <line
                          x1={pad.left + hoveredIdx * xStep + xStep / 2}
                          y1={pad.top}
                          x2={pad.left + hoveredIdx * xStep + xStep / 2}
                          y2={pad.top + ch}
                          stroke="#191C1B"
                          strokeOpacity="0.22"
                          strokeWidth="1"
                        />
                      )}

                      {visibleRows.map((r, idx) => {
                        const cx = pad.left + idx * xStep + xStep / 2;
                        const bx = cx - barW / 2;
                        const by = yTank(r.populatedTanks);
                        const bh = pad.top + ch - by;
                        const isSel = r.month === effectiveSelectedMonth;
                        const isHov = r.month === hoveredMonth;
                        const fill = isSel ? '#0E5647' : isHov ? '#1E5B4C' : '#2E6F5E';
                        const showLabel =
                          r.month === 1 ||
                          r.month % 6 === 0 ||
                          r.month === visibleRows[visibleRows.length - 1].month;

                        return (
                          <g key={r.month}>
                            <rect
                              x={bx}
                              y={by}
                              width={barW}
                              height={Math.max(1, bh)}
                              rx="2"
                              fill={fill}
                              fillOpacity={isSel || isHov ? 1 : 0.78}
                              stroke={r.blockedByCash ? '#C84B3C' : isSel ? '#0E5647' : 'none'}
                              strokeWidth={r.blockedByCash ? 1.4 : isSel ? 2 : 0}
                            />
                            {showLabel && (
                              <text
                                x={cx}
                                y={H - 12}
                                textAnchor="middle"
                                fill="#6F7975"
                                fontSize="11"
                                fontFamily="Instrument Sans"
                              >
                                M{r.month}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {showRevenueLine && (
                        <polyline
                          fill="none"
                          stroke="#B87A14"
                          strokeWidth="1.8"
                          strokeDasharray="4 3"
                          points={revPolyline}
                        />
                      )}
                      <polyline
                        fill="none"
                        stroke="#5D9D8A"
                        strokeWidth="2.3"
                        points={opPolyline}
                      />
                      <polyline
                        fill="none"
                        stroke="#28649E"
                        strokeWidth="2.4"
                        points={cashPolyline}
                      />
                      <polyline
                        fill="none"
                        stroke="#C84B3C"
                        strokeWidth="1.4"
                        strokeDasharray="3 3"
                        points={reservePolyline}
                      />
                    </svg>
                  </div>
                </div>

                {/* Tooltip OUTSIDE overflow-x-auto */}
                <div
                  ref={tooltipRef}
                  style={{ top: 0, left: 0 }}
                  className={`pointer-events-none absolute z-20 bg-light-inverse-surface text-light-inverse-on-surface rounded p-gutter-md shadow-md text-body-sm w-[268px] will-change-transform ${
                    hoveredRow ? 'opacity-100' : 'opacity-0 invisible'
                  }`}
                >
                  {hoveredRow && (
                    <>
                      <div className="font-headline font-semibold mb-gutter-xs border-b border-light-outline pb-gutter-xs">
                        Mês {hoveredRow.month} (Teto compra: {hoveredRow.cap}/mês)
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Construídos / Povoados:</span>
                        <span className="font-semibold tabular-nums">
                          {hoveredRow.builtTanks} / {hoveredRow.populatedTanks}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Biomassa viva:</span>
                        <span className="tabular-nums">{fmtNum(hoveredRow.liveBiomassKg)} kg</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Ração / Energia:</span>
                        <span className="tabular-nums">
                          {fmtNum(hoveredRow.feedKg)} kg • {fmtNum(hoveredRow.energyKwh)} kWh
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Receita / OPEX:</span>
                        <span className="tabular-nums">
                          {fmtBRL(hoveredRow.revenue)} / {fmtBRL(hoveredRow.totalOpex)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Resultado op.:</span>
                        <span className="font-semibold tabular-nums">{fmtBRL(hoveredRow.opResult)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Caixa / Reserva mín.:</span>
                        <span className="font-semibold tabular-nums">
                          {fmtBRL(hoveredRow.cashReserve)} / {fmtBRL(hoveredRow.reservedWorkingCapital)}
                        </span>
                      </div>
                      <div className="mt-1 text-label-sm text-light-inverse-primary">
                        {hoveredRow.month < 12
                          ? 'Meses 1–11: sem aquisição física'
                          : hoveredRow.blockedByCash
                            ? 'Bloqueado por reserva mínima de giro'
                            : hoveredRow.purchasedExpansionTanks > 0
                              ? `+${hoveredRow.purchasedExpansionTanks} tq adquirido(s) para pipeline`
                              : 'Sem compra neste mês'}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* Grade com os 10 Gráficos Operacionais e Financeiros (Parte 8) */}
            <section aria-label="10 gráficos operacionais e financeiros" className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    Painel Analítico Completo (10 Séries)
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Passe o mouse ou clique em qualquer gráfico para inspecionar o mês correspondente.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <MiniSeriesChart
                  title="1. Evolução do Povoamento"
                  subtitle="Povoados, em crescimento (M1–M4) e regime pleno (M7+)"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => `${fmtNum(v, 0)} tq`}
                  series={[
                    {
                      key: 'pop',
                      label: 'Povoados',
                      color: '#0E5647',
                      areaFill: true,
                      values: visibleRows.map((r) => r.populatedTanks),
                    },
                    {
                      key: 'grow',
                      label: 'Crescimento',
                      color: '#6B8299',
                      values: visibleRows.map((r) => r.growingTanks),
                    },
                    {
                      key: 'full',
                      label: 'Pleno',
                      color: '#5D9D8A',
                      dashed: true,
                      values: visibleRows.map((r) => r.fullRegimeTanks),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="2. Biomassa Viva Total"
                  subtitle="Biomassa em cultivo (t) respeitando limite de 7,5 t/tanque"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => `${fmtNum(v, 1)} t`}
                  series={[
                    {
                      key: 'bio',
                      label: 'Biomassa',
                      color: '#0E5647',
                      areaFill: true,
                      values: visibleRows.map((r) => r.liveBiomassKg / 1000),
                    },
                    {
                      key: 'harv',
                      label: 'Despesca/mês',
                      color: '#B87A14',
                      values: visibleRows.map((r) => r.harvestKg / 1000),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="3. Ração Consumida (kg)"
                  subtitle="Consumo biológico diário acumulado por coorte"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  mode="bar"
                  formatValue={(v) => `${fmtNum(v, 0)} kg`}
                  series={[
                    {
                      key: 'feedKg',
                      label: 'Ração',
                      color: '#2E6F5E',
                      values: visibleRows.map((r) => r.feedKg),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="4. Custo de Alimentação (R$)"
                  subtitle={`Custeio mensal à tarifa de ${fmtBRL(state.feedCost)}/kg`}
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => fmtBRL(v)}
                  series={[
                    {
                      key: 'feedCost',
                      label: 'Custo ração',
                      color: '#B87A14',
                      areaFill: true,
                      values: visibleRows.map((r) => r.feedCost),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="5. Consumo de Energia (kWh)"
                  subtitle="Base compartilhada vs. setor vs. individual por tanque povoado"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => `${fmtNum(v, 0)} kWh`}
                  series={[
                    {
                      key: 'totalKwh',
                      label: 'Total',
                      color: '#28649E',
                      areaFill: true,
                      values: visibleRows.map((r) => r.energyKwh),
                    },
                    {
                      key: 'sharedKwh',
                      label: 'Compartilhado',
                      color: '#6B8299',
                      dashed: true,
                      values: visibleRows.map((r) => r.energyBreakdown.sharedKwh),
                    },
                    {
                      key: 'tankKwh',
                      label: 'Por tanque',
                      color: '#5D9D8A',
                      values: visibleRows.map((r) => r.energyBreakdown.tankKwh),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="6. Custo de Energia (R$)"
                  subtitle={`Calculado por equipamento a ${fmtBRL(state.energyTariff)}/kWh`}
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => fmtBRL(v)}
                  series={[
                    {
                      key: 'energyCost',
                      label: 'Energia',
                      color: '#28649E',
                      areaFill: true,
                      values: visibleRows.map((r) => r.energyCost),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="7. Evolução do OPEX"
                  subtitle="OPEX total mensal aberto em parcela fixa e variável"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => fmtBRL(v)}
                  series={[
                    {
                      key: 'opexTot',
                      label: 'OPEX total',
                      color: '#191C1B',
                      values: visibleRows.map((r) => r.totalOpex),
                    },
                    {
                      key: 'opexVar',
                      label: 'Variável',
                      color: '#B87A14',
                      values: visibleRows.map((r) => r.opexBreakdown.variableTotal),
                    },
                    {
                      key: 'opexFix',
                      label: 'Fixo',
                      color: '#6B8299',
                      dashed: true,
                      values: visibleRows.map((r) => r.opexBreakdown.fixedTotal),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="8. Receita vs. Despesas"
                  subtitle="Receita mensal de despesca comparada a OPEX + CAPEX"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => fmtBRL(v)}
                  series={[
                    {
                      key: 'rev',
                      label: 'Receita',
                      color: '#0E5647',
                      areaFill: true,
                      values: visibleRows.map((r) => r.revenue),
                    },
                    {
                      key: 'exp',
                      label: 'Despesas (OPEX+CAPEX)',
                      color: '#C84B3C',
                      values: visibleRows.map((r) => r.totalOpex + r.tankInvestment),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="9. Crescimento de Tanques"
                  subtitle="Construídos, povoados, em construção e adquiridos acumulados"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => `${fmtNum(v, 0)} tq`}
                  series={[
                    {
                      key: 'built',
                      label: 'Construídos',
                      color: '#28649E',
                      values: visibleRows.map((r) => r.builtTanks),
                    },
                    {
                      key: 'pop',
                      label: 'Povoados',
                      color: '#0E5647',
                      values: visibleRows.map((r) => r.populatedTanks),
                    },
                    {
                      key: 'constr',
                      label: 'Em construção',
                      color: '#B87A14',
                      values: visibleRows.map((r) => r.tanksUnderConstruction),
                    },
                    {
                      key: 'acq',
                      label: 'Adquiridos (acum.)',
                      color: '#6B8299',
                      dashed: true,
                      values: visibleRows.map((r) => r.cumulativePurchasedTanks),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="10. Reserva Financeira"
                  subtitle="Caixa disponível vs. reserva mínima de capital de giro"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => fmtBRL(v)}
                  series={[
                    {
                      key: 'cash',
                      label: 'Caixa final',
                      color: '#28649E',
                      areaFill: true,
                      values: visibleRows.map((r) => r.cashReserve),
                    },
                    {
                      key: 'res',
                      label: 'Reserva mínima',
                      color: '#C84B3C',
                      dashed: true,
                      values: visibleRows.map((r) => r.desiredSafetyReserve),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="11. Evolução Financeira Auditada (72m)"
                  subtitle="Receita, OPEX, resultado operacional, fluxo de caixa mensal e CAPEX"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => fmtBRL(v)}
                  series={[
                    {
                      key: 'revFin',
                      label: 'Receita',
                      color: '#0E5647',
                      values: visibleRows.map((r) => r.grossRevenue),
                    },
                    {
                      key: 'opexFin',
                      label: 'OPEX',
                      color: '#191C1B',
                      values: visibleRows.map((r) => r.totalOpex),
                    },
                    {
                      key: 'opResFin',
                      label: 'Resultado op.',
                      color: '#5D9D8A',
                      values: visibleRows.map((r) => r.opResult),
                    },
                    {
                      key: 'cfFin',
                      label: 'Fluxo de caixa',
                      color: '#28649E',
                      dashed: true,
                      values: visibleRows.map((r) => r.monthlyCashFlow),
                    },
                    {
                      key: 'invFin',
                      label: 'Investimentos',
                      color: '#B87A14',
                      values: visibleRows.map((r) => r.tankInvestment),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="12. Composição dos Custos & Tributos"
                  subtitle="Ração, energia, pessoal, impostos, manutenção, administração e demais itens"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => fmtBRL(v)}
                  series={[
                    {
                      key: 'cFeed',
                      label: 'Ração',
                      color: '#B87A14',
                      values: visibleRows.map((r) => r.opexBreakdown.feed),
                    },
                    {
                      key: 'cEnergy',
                      label: 'Energia',
                      color: '#28649E',
                      values: visibleRows.map((r) => r.opexBreakdown.energy),
                    },
                    {
                      key: 'cLabor',
                      label: 'Pessoal',
                      color: '#0E5647',
                      values: visibleRows.map((r) => r.opexBreakdown.labor),
                    },
                    {
                      key: 'cTax',
                      label: 'Impostos',
                      color: '#C84B3C',
                      values: visibleRows.map((r) => r.taxes),
                    },
                    {
                      key: 'cMaint',
                      label: 'Manutenção',
                      color: '#6B8299',
                      values: visibleRows.map((r) => r.opexBreakdown.maintenance),
                    },
                    {
                      key: 'cAdmin',
                      label: 'Admin.',
                      color: '#5D9D8A',
                      values: visibleRows.map((r) => r.opexBreakdown.admin),
                    },
                    {
                      key: 'cOther',
                      label: 'Outros + Água',
                      color: '#8EC4A8',
                      dashed: true,
                      values: visibleRows.map(
                        (r) =>
                          r.opexBreakdown.fingerlings +
                          r.opexBreakdown.treatment +
                          r.opexBreakdown.medicine +
                          r.opexBreakdown.waterAnalysis +
                          r.opexBreakdown.waterReplacement +
                          r.opexBreakdown.other
                      ),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="13. Alevinos Adquiridos por Mês (un)"
                  subtitle="Separação por origem: implantação inicial (M1–M5), reposição e expansão"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => `${fmtNum(v, 0)} un`}
                  series={[
                    {
                      key: 'fingInit',
                      label: 'Implantação',
                      color: '#6B8299',
                      values: visibleRows.map((r) => r.initialStockingFingerlings),
                    },
                    {
                      key: 'fingRestock',
                      label: 'Reposição',
                      color: '#0E5647',
                      values: visibleRows.map((r) => r.restockingFingerlings),
                    },
                    {
                      key: 'fingExp',
                      label: 'Expansão',
                      color: '#B87A14',
                      values: visibleRows.map((r) => r.expansionStockingFingerlings),
                    },
                    {
                      key: 'fingTotal',
                      label: 'Total',
                      color: '#28649E',
                      dashed: true,
                      values: visibleRows.map((r) => r.totalFingerlingsPurchased),
                    },
                  ]}
                />

                <MiniSeriesChart
                  title="14. Resultado Operacional Acumulado vs. CAPEX"
                  subtitle="Acúmulo operacional (EBIT), CAPEX total investido e caixa final"
                  months={visibleMonths}
                  selectedMonth={effectiveSelectedMonth}
                  onSelectMonth={selectMonth}
                  formatValue={(v) => fmtBRL(v)}
                  series={[
                    {
                      key: 'cumOpRes',
                      label: 'Result. op. acum.',
                      color: '#0E5647',
                      areaFill: true,
                      values: visibleRows.map((r) => r.cumulativeOpResult),
                    },
                    {
                      key: 'cumCapex',
                      label: 'CAPEX acumulado',
                      color: '#C84B3C',
                      values: visibleRows.map((r) => r.cumulativeCapex),
                    },
                    {
                      key: 'cumCash',
                      label: 'Caixa final',
                      color: '#28649E',
                      dashed: true,
                      values: visibleRows.map((r) => r.cashReserve),
                    },
                  ]}
                />
              </div>
            </section>

            {/* Inspeção do Mês Selecionado: 8 Estados de Tanques + OPEX + Coortes */}
            {selectedRow && (
              <section className="flex flex-col gap-gutter-md">
                {/* 8 Tank Lifecycle States */}
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                    <div>
                      <h2 className="font-headline text-headline-sm text-light-on-surface">
                        Ciclo de Vida dos Tanques — Mês {selectedRow.month}
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Separação explícita entre infraestrutura construída, povoada, em obra e em crescimento/produção.
                      </p>
                    </div>
                    <span className="font-label text-label-md text-light-primary tabular-nums">
                      Capacidade instalada: {fmtNum(selectedRow.builtTanks * 150)} m³
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-sm">
                    {[
                      { k: '1. Construídos', v: selectedRow.builtTanks },
                      { k: '2. Disponíveis', v: selectedRow.availableTanks },
                      { k: '3. Povoados', v: selectedRow.populatedTanks },
                      { k: `4. Em crescimento (<${state.growoutMonths}m)`, v: selectedRow.growingTanks },
                      { k: '5. Prontos p/ despesca', v: selectedRow.readyForHarvestTanksCount },
                      { k: '6. Despescados no mês', v: selectedRow.harvestedTanksCount },
                      { k: '7. Adquiridos (no mês)', v: selectedRow.purchasedExpansionTanks },
                      {
                        k: '8. Em obra / preparo sanit.',
                        v: `${selectedRow.tanksInConstruction} obra · ${selectedRow.tanksInSanitaryPrep} prep.`,
                      },
                      { k: '9. Disp. novo povoamento', v: selectedRow.availableForStocking },
                      {
                        k: '10. Alevinos (Inic/Rep/Exp)',
                        v: `${fmtNum(selectedRow.initialStockingFingerlings)} / ${fmtNum(selectedRow.restockingFingerlings)} / ${fmtNum(selectedRow.expansionStockingFingerlings)}`,
                      },
                    ].map((s) => (
                      <div
                        key={s.k}
                        className="rounded bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-2"
                      >
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          {s.k}
                        </span>
                        <span className="font-headline text-title-md text-light-on-surface tabular-nums">
                          {s.v}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Individual Cohort Inspector + 11-Category OPEX & Energy Breakdown */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-gutter-lg items-start">
                  <div className="xl:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
                    <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
                      <div>
                        <h3 className="font-headline text-headline-sm text-light-on-surface">
                          Coortes Ativas no Mês {selectedRow.month} ({selectedRow.cohorts.length} lotes)
                        </h3>
                        <p className="font-body text-body-sm text-light-outline">
                          Cada lote mantém idade, biomassa, sobrevivência, ganho e receita independentes.
                        </p>
                      </div>
                    </div>
                    <div className="w-full overflow-x-auto max-h-80 overflow-y-auto">
                      <table className="w-full border-collapse text-left min-w-[760px]">
                        <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                          <tr>
                            <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Coorte</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">Imp. / Idade</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">Tanques</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">Peixes vivos</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">Peso méd.</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">Biomassa</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">Ração</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">FCA</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">Despesca</th>
                            <th className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">Receita</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant">
                          {selectedRow.cohorts.map((c) => (
                            <tr key={c.id} className="hover:bg-light-surface-container-low">
                              <td className="px-gutter-sm py-gutter-xs font-body text-body-sm whitespace-nowrap">
                                <span className="font-semibold text-light-on-surface">{c.batchCode}</span>{' '}
                                <span className="text-light-on-surface-variant">({c.originTankLabel})</span>
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                                M{c.stockingMonth} • {c.age}m
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                                {c.tankCount}
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                                {fmtNum(c.aliveFishTotal)} ({fmtNum(c.cumulativeSurvivalPct, 1)}%)
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                                {fmtNum(c.avgWeightG, 0)} g
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">
                                {fmtNum(c.totalBiomassKg, 0)} kg
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                                {fmtNum(c.feedKg, 0)} kg
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                                {fmtDec(c.fcaUsed)}
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums text-light-primary font-semibold">
                                {c.harvestKg > 0 ? `${fmtNum(c.harvestKg, 0)} kg (${c.harvestPct}%)` : '0 kg'}
                              </td>
                              <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                                {fmtBRL(c.harvestRevenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* 11-category OPEX + Energy Breakdown */}
                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                    <div className="border-b border-light-outline-variant pb-gutter-xs">
                      <h3 className="font-headline text-headline-sm text-light-on-surface">
                        Abertura OPEX — Mês {selectedRow.month}
                      </h3>
                      <p className="font-body text-body-sm text-light-outline">
                        11 categorias (Fixo {fmtBRL(selectedRow.opexBreakdown.fixedTotal)} • Variável {fmtBRL(selectedRow.opexBreakdown.variableTotal)})
                      </p>
                    </div>
                    <div className="flex flex-col gap-1 text-body-sm">
                      {[
                        ['1. Ração', selectedRow.opexBreakdown.feed],
                        ['2. Energia elétrica', selectedRow.opexBreakdown.energy],
                        ['3. Alevinos (novos lotes)', selectedRow.opexBreakdown.fingerlings],
                        ['4. Mão de obra', selectedRow.opexBreakdown.labor],
                        ['5. Manutenção', selectedRow.opexBreakdown.maintenance],
                        ['6. Produtos tratamento', selectedRow.opexBreakdown.treatment],
                        ['7. Medicamentos / insumos', selectedRow.opexBreakdown.medicine],
                        ['8. Análises de água', selectedRow.opexBreakdown.waterAnalysis],
                        ['9. Água e reposição', selectedRow.opexBreakdown.waterReplacement],
                        ['10. Administração', selectedRow.opexBreakdown.admin],
                        ['11. Outros custos', selectedRow.opexBreakdown.other],
                      ].map(([lbl, val]) => (
                        <div key={String(lbl)} className="flex justify-between py-0.5 border-b border-light-surface-container">
                          <span className="text-light-on-surface-variant">{lbl}</span>
                          <span className="tabular-nums font-medium">{fmtBRL(Number(val))}</span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-1.5 font-semibold text-light-on-surface">
                        <span>Total OPEX</span>
                        <span className="tabular-nums">{fmtBRL(selectedRow.totalOpex)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cronograma Planejado vs. Executável & Adiamentos por Caixa */}
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
                  <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                    <div>
                      <h3 className="font-headline text-headline-sm text-light-on-surface">
                        Cronograma Planejado vs. Executável & Adiamentos por Caixa
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Marcos oficiais M1–M72 comparando a curva planejada (10 → 195 tanques) com o ritmo executável preservando a reserva de segurança.
                      </p>
                    </div>
                    <span className="font-label text-label-sm text-cash-blue tabular-nums whitespace-nowrap">
                      Final M{lastRow?.month ?? state.horizon}: {lastRow?.builtTanks ?? 0} exec. / {lastRow?.plannedBuiltTanks ?? 0} plan.
                    </span>
                  </div>
                  <div className="w-full overflow-x-auto">
                    <table className="w-full border-collapse text-left min-w-[920px]">
                      <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                        <tr>
                          {[
                            'Marco',
                            'Teto (tq/m)',
                            'Planejados',
                            'Executados',
                            'Adiados no mês',
                            'Adiados acum.',
                            'Caixa final',
                            'Reserva mín.',
                            'Motivo / Diagnóstico',
                          ].map((col, idx) => (
                            <th
                              key={col}
                              className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                                idx === 0 || idx === 8 ? 'text-left' : 'text-right'
                              }`}
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant font-body text-body-sm tabular-nums">
                        {simRows
                          .filter(
                            (r) =>
                              [1, 5, 7, 11, 12, 18, 24, 30, 36, 42, 48, 54, 60, 66, 72].includes(r.month) ||
                              r.month === state.horizon
                          )
                          .map((r) => (
                            <tr
                              key={r.month}
                              onClick={() => selectMonth(r.month)}
                              className={`cursor-pointer ${
                                r.month === effectiveSelectedMonth
                                  ? 'bg-positive-container'
                                  : 'hover:bg-light-surface-container-low'
                              }`}
                            >
                              <td className="px-gutter-sm py-1.5 font-semibold text-light-primary whitespace-nowrap">
                                M{r.month} ({r.calendarLabel})
                              </td>
                              <td className="px-gutter-sm py-1.5 text-right">{r.cap}</td>
                              <td className="px-gutter-sm py-1.5 text-right font-semibold">{r.plannedBuiltTanks}</td>
                              <td className="px-gutter-sm py-1.5 text-right font-semibold text-light-primary">
                                {r.builtTanks}
                              </td>
                              <td
                                className={`px-gutter-sm py-1.5 text-right ${
                                  r.deferredExpansionTanks > 0 ? 'text-coral-alert font-semibold' : ''
                                }`}
                              >
                                {r.deferredExpansionTanks}
                              </td>
                              <td className="px-gutter-sm py-1.5 text-right text-light-on-surface-variant">
                                {r.cumulativeDeferredTanks}
                              </td>
                              <td className="px-gutter-sm py-1.5 text-right text-cash-blue font-semibold">
                                {fmtBRL(r.cashReserve)}
                              </td>
                              <td className="px-gutter-sm py-1.5 text-right text-light-on-surface-variant">
                                {fmtBRL(r.desiredSafetyReserve)}
                              </td>
                              <td className="px-gutter-sm py-1.5 text-light-on-surface-variant">
                                {r.expansionDelayReason
                                  ? r.expansionDelayReason
                                  : r.month < 12
                                    ? 'Meses 1–11 sem expansão física'
                                    : r.builtTanks >= state.maxTanks
                                      ? 'Meta máxima atingida'
                                      : 'Expansão executada dentro do teto e reserva'}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* Linha do Tempo (8 Marcos Estratégicos) */}
            <section
              aria-label="Linha do tempo de marcos estratégicos"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
            >
              {MILESTONE_CARDS.map((card) => {
                const isSelected = effectiveSelectedMonth === card.month;
                return (
                  <button
                    key={card.month}
                    type="button"
                    onClick={() => selectMonth(card.month)}
                    className={`h-full text-left bg-light-surface-container-lowest border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-xs cursor-pointer transition-colors duration-state-change ${
                      isSelected
                        ? 'border-light-primary ring-1 ring-light-primary'
                        : 'border-light-outline-variant hover:border-light-primary'
                    }`}
                  >
                    <span className={`font-label text-label-md ${card.kickerClass}`}>
                      {card.kicker}
                    </span>
                    <h3 className="font-title text-title-md text-light-on-surface">
                      {card.title}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {card.desc}
                    </p>
                  </button>
                );
              })}
            </section>

            {/* Acesso rápido à aba dedicada da Tabela Mensal em tela cheia */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Tabela Mensal Operacional e Financeira Detalhada ({simRows.length} meses)
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  A planilha completa com todas as linhas e 20 colunas agora ocupa uma aba dedicada em tela cheia para visualização integral.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTabChange('tabela')}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  table_chart
                </span>
                <span className="font-label text-label-md">Abrir Tabela Mensal em Tela Cheia</span>
              </button>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};
