import React, { useMemo, useState } from 'react';
import { buildSimulationJson, buildSimulationXml } from '../lib/export';
import { FinancialProjection, getFinancialProjection } from '../lib/financialService';
import { fmtBRL, fmtDec, fmtNum } from '../lib/format';
import {
  ExpansionState,
  HarvestMethod,
  HarvestStrategy,
  HarvestTargetMode,
  RestockingMode,
  StabilizedRegimeInputs,
  simulateStabilizedRegime,
} from '../lib/simulation';
import { ActiveTab, AppHeader } from './AppHeader';

interface ContinuousProductionViewProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  state: ExpansionState;
  setState: React.Dispatch<React.SetStateAction<ExpansionState>>;
  projection?: FinancialProjection;
}

type CalendarWindow = '1-24' | '25-48' | '49-72' | '1-36' | '37-72';

const QUICK_MONTHS = [1, 5, 6, 10, 11, 12, 24, 36, 48, 60, 72] as const;

export const ContinuousProductionView: React.FC<ContinuousProductionViewProps> = ({
  activeTab,
  onTabChange,
  state,
  setState,
  projection,
}) => {
  const [calendarWindow, setCalendarWindow] = useState<CalendarWindow>('1-24');
  const [cohortFilter, setCohortFilter] = useState<'all' | 'growing' | 'commercial' | 'replacement'>('all');
  const [tankStatusFilter, setTankStatusFilter] = useState<'all' | 'growing' | 'harvest' | 'empty'>('all');
  const [selectedTankId, setSelectedTankId] = useState<string>('T01');
  const [editingBatchCode, setEditingBatchCode] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [stabilizedInputs, setStabilizedInputs] = useState<StabilizedRegimeInputs>({
    tanksCount: 10,
    tankVolumeM3: 150,
    maxDensityKgM3: 50,
    monthlyHarvestTargetKg: 11400,
    fishPricePerKg: 10.8,
    desiredHarvestWeightG: 800,
    growoutMonths: state.growoutMonths,
    monthlySurvivalPct: 99.1488,
    feedPricePerKg: state.feedCost,
    fca: 1.4,
    fingerlingPrice: 0.22,
    energyMonthlyCost: 24664,
    otherCostsMonthly: 26000,
    taxRatePct: 2.3,
    monthlyAporte: 20000,
    monthlyCapex: 0,
  });

  const { rows, constrainedMonths, tanksHistory, events, summary } = useMemo(
    () => projection ?? getFinancialProjection(state),
    [projection, state]
  );

  const effectiveMonth = Math.min(Math.max(1, state.selectedMonth), state.horizon);
  const row = rows[effectiveMonth - 1] || rows[rows.length - 1];

  const selectedTankHistory = useMemo(
    () =>
      tanksHistory.find((t) => t.tankId === selectedTankId) ||
      tanksHistory[0] ||
      null,
    [tanksHistory, selectedTankId]
  );

  const updateActualBatchRecord = (
    batchCode: string,
    patch: {
      actualHarvestKg?: number;
      actualAvgWeightG?: number;
      actualSurvivalPct?: number;
      actualFeedKg?: number;
      notes?: string;
    }
  ) => {
    setState((prev) => {
      const existing = prev.actualBatchRecords[batchCode] || { batchCode };
      return {
        ...prev,
        actualBatchRecords: {
          ...prev.actualBatchRecords,
          [batchCode]: {
            ...existing,
            batchCode,
            ...patch,
          },
        },
      };
    });
  };

  const clearActualBatchRecord = (batchCode: string) => {
    setState((prev) => {
      const next = { ...prev.actualBatchRecords };
      delete next[batchCode];
      return { ...prev, actualBatchRecords: next };
    });
    if (editingBatchCode === batchCode) {
      setEditingBatchCode(null);
    }
  };

  const selectMonth = (m: number) => {
    setState((prev) => ({
      ...prev,
      selectedMonth: Math.min(Math.max(1, m), prev.horizon),
    }));
  };

  // Cumulative accrual vs cash metrics up to horizon and up to M1-M12 ramp
  const financialTotals = useMemo(() => {
    const sum = (list: typeof rows) =>
      list.reduce(
        (acc, r) => ({
          revenue: acc.revenue + r.grossRevenue,
          cashReceipts: acc.cashReceipts + r.cashReceipts,
          feedCost: acc.feedCost + r.feedCost,
          energyCost: acc.energyCost + r.energyCost,
          otherCosts: acc.otherCosts + r.otherCosts,
          totalOpex: acc.totalOpex + r.totalOpex,
          opResult: acc.opResult + r.opResult,
          taxes: acc.taxes + r.taxes,
          netResult: acc.netResult + r.netResult,
          cashOperatingOutflows: acc.cashOperatingOutflows + r.cashOperatingOutflows,
          aporte: acc.aporte + r.aporte,
          externalFinancing: acc.externalFinancing + r.externalFinancing,
          capex: acc.capex + r.tankInvestment,
          harvestKg: acc.harvestKg + r.harvestKg,
        }),
        {
          revenue: 0,
          cashReceipts: 0,
          feedCost: 0,
          energyCost: 0,
          otherCosts: 0,
          totalOpex: 0,
          opResult: 0,
          taxes: 0,
          netResult: 0,
          cashOperatingOutflows: 0,
          aporte: 0,
          externalFinancing: 0,
          capex: 0,
          harvestKg: 0,
        }
      );

    const horizonTotals = sum(rows);
    const ramp12 = rows.slice(0, Math.min(12, rows.length));
    const rampTotals = sum(ramp12);
    const stabilizedRow = rows.find(
      (r) =>
        r.month >= state.growoutMonths &&
        r.harvestKg >= r.plannedHarvestKg * 0.9 &&
        r.harvestKg > 0
    );

    return {
      horizonTotals,
      rampTotals,
      rampMonthsCount: ramp12.length,
      stabilizedMonth: stabilizedRow?.month ?? null,
    };
  }, [rows, state.growoutMonths]);

  const stabilizedResult = useMemo(
    () => simulateStabilizedRegime(stabilizedInputs),
    [stabilizedInputs]
  );

  // Calendar months window
  const calendarMonths = useMemo(() => {
    const [startStr, endStr] = calendarWindow.split('-');
    const start = Math.max(1, parseInt(startStr, 10) || 1);
    const end = Math.min(state.horizon, parseInt(endStr, 10) || 24);
    return rows.filter((r) => r.month >= start && r.month <= end);
  }, [rows, calendarWindow, state.horizon]);

  // All tank IDs that appear in the selected calendar window
  const calendarTankIds = useMemo(() => {
    const lastVisible = calendarMonths[calendarMonths.length - 1] || row;
    return lastVisible ? lastVisible.tankUnits.map((t) => t.tankId) : [];
  }, [calendarMonths, row]);

  const filteredCohorts = useMemo(() => {
    if (!row) return [];
    return row.cohorts.filter((c) => {
      if (cohortFilter === 'growing') return c.age < state.growoutMonths;
      if (cohortFilter === 'commercial') return c.eligibleForHarvest;
      if (cohortFilter === 'replacement') return c.isReplacementBatch;
      return true;
    });
  }, [row, cohortFilter, state.growoutMonths]);

  const filteredTankUnits = useMemo(() => {
    if (!row) return [];
    return row.tankUnits.filter((tu) => {
      if (tankStatusFilter === 'growing') return tu.operationalStatus === 'Em crescimento';
      if (tankStatusFilter === 'harvest') {
        return (
          tu.operationalStatus === 'Pronto para despesca' ||
          tu.operationalStatus === 'Em despesca' ||
          tu.harvestKg > 0
        );
      }
      if (tankStatusFilter === 'empty') {
        return (
          tu.operationalStatus === 'Disponível para povoamento' ||
          tu.operationalStatus === 'Disponível para novo povoamento' ||
          tu.operationalStatus === 'Em construção' ||
          tu.operationalStatus === 'Adquirido'
        );
      }
      return true;
    });
  }, [row, tankStatusFilter]);

  const handleExport = (format: 'json' | 'xml') => {
    const content =
      format === 'json'
        ? buildSimulationJson(state, rows, constrainedMonths, {
            summary,
            tanksHistory,
            events,
          })
        : buildSimulationXml(state, rows, constrainedMonths, {
            summary,
            tanksHistory,
            events,
          });
    const mimeType =
      format === 'json'
        ? 'application/json;charset=utf-8;'
        : 'application/xml;charset=utf-8;';

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(content).catch(() => {});
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquascale_producao_continua_${state.horizon}m.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedbackMsg(
      `Exportação (${format.toUpperCase()}) da produção contínua com ${rows.length} meses concluída.`
    );
  };

  if (!row) return null;

  const lastRow = rows[rows.length - 1];

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeTab={activeTab}
        onTabChange={onTabChange}
        title="Produção Contínua e Ciclos"
        subtitle="Lotes independentes sem mistura de tamanhos, despesca limitada à biomassa comercial, reposição automática de alevinos, prazos de caixa e regime estabilizado."
        topRightContent={
          <>
            <div className="flex items-center gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-sm py-1">
              <button
                type="button"
                onClick={() => selectMonth(Math.max(1, effectiveMonth - 1))}
                disabled={effectiveMonth <= 1}
                aria-label="Mês anterior"
                className="p-1 rounded-xs hover:bg-light-surface-container disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  chevron_left
                </span>
              </button>
              <label htmlFor="cont-month-input" className="font-label text-label-md text-light-on-surface whitespace-nowrap">
                Mês:
              </label>
              <input
                id="cont-month-input"
                type="number"
                min={1}
                max={state.horizon}
                value={effectiveMonth}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) selectMonth(v);
                }}
                className="w-14 text-right rounded-xs border border-light-outline-variant bg-light-surface-container-lowest px-1.5 py-0.5 font-body text-body-sm tabular-nums"
              />
              <span className="font-body text-body-sm text-light-outline tabular-nums">
                / {state.horizon} ({row.calendarLabel})
              </span>
              <button
                type="button"
                onClick={() => selectMonth(Math.min(state.horizon, effectiveMonth + 1))}
                disabled={effectiveMonth >= state.horizon}
                aria-label="Próximo mês"
                className="p-1 rounded-xs hover:bg-light-surface-container disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            </div>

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
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
              Inspecionar:
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {QUICK_MONTHS.filter((m) => m <= state.horizon).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => selectMonth(m)}
                  className={
                    effectiveMonth === m
                      ? 'px-2 py-1 rounded-sm font-label text-label-sm bg-light-primary text-light-on-primary cursor-pointer whitespace-nowrap'
                      : 'px-2 py-1 rounded-sm font-label text-label-sm bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface border border-light-outline-variant cursor-pointer whitespace-nowrap'
                  }
                >
                  M{m}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <main className="flex-1 max-w-screen-2xl w-full mx-auto px-gutter-lg lg:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        {feedbackMsg && (
          <div className="rounded border border-light-primary bg-positive-container text-on-positive-container px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md">
            <span className="font-body text-body-sm">{feedbackMsg}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="font-label text-label-sm cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {(!state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0) && (
          <div className="rounded border border-warning-amber bg-warning-container text-on-warning-container px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
              warning
            </span>
            <span className="font-body text-body-sm">
              <strong>Preço unitário do alevino pendente:</strong> configure o preço em <em>Simulador Principal → OPEX</em> para contabilizar integralmente os custos de povoamento inicial, reposição e expansão.
            </span>
          </div>
        )}

        {/* Section 1: Continuous Production KPIs (§9) */}
        <section aria-label="Indicadores de produção contínua" className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel de Produção Contínua — Mês {row.month} ({row.calendarLabel})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Capacidade de referência: 10 tanques × {state.tankVolumeM3} m³ × {state.effectiveDensityKgM3} kg/m³ ={' '}
                {fmtNum(row.referenceCapacity10TanksKg)} kg · Estabilização prevista:{' '}
                <strong className="text-light-on-surface">
                  {financialTotals.stabilizedMonth
                    ? `Mês ${financialTotals.stabilizedMonth}`
                    : 'Em rampa'}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant tabular-nums">
              <span>Construídos: <strong className="text-light-on-surface">{row.builtTanks}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Povoados: <strong className="text-light-primary">{row.populatedTanks}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Disponíveis: <strong className="text-light-on-surface">{row.availableTanks}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Limpeza/Obra: <strong className="text-warning-amber">{row.tanksUnderConstruction}</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-gutter-sm items-stretch">
            {[
              {
                label: 'Biomassa viva total',
                value: `${fmtNum(row.liveBiomassKg, 0)} kg`,
                sub: `${fmtNum(row.capacityUtilizationPct, 1)}% de ${fmtNum(row.totalInstalledCapacityKg, 0)} kg`,
                tone: 'text-light-on-surface',
              },
              {
                label: 'Biomassa média / tanque',
                value: `${fmtNum(row.avgBiomassPerPopulatedTankKg, 0)} kg/tq`,
                sub: `Limite ${fmtNum(state.tankVolumeM3 * state.maxOperationalDensityKgM3, 0)} kg/tq`,
                tone: 'text-light-on-surface',
              },
              {
                label: 'Peixes vivos & peso médio',
                value: fmtNum(row.totalAliveFish),
                sub: `Peso médio ${fmtNum(row.weightedAvgWeightG, 0)} g · Mort. ${fmtNum(row.totalMortalityFish)} un`,
                tone: 'text-light-on-surface',
              },
              {
                label: 'Comercial disponível',
                value: `${fmtNum(row.commercialBiomassAvailableKg, 0)} kg`,
                sub: `${row.commercialCohortsCount} lote(s) com ≥${state.minCommercialWeightG}g`,
                tone: 'text-cash-blue',
              },
              {
                label: 'Despesca realizada / meta',
                value: `${fmtNum(row.harvestKg, 0)} kg`,
                sub:
                  row.harvestDeficitKg > 1
                    ? `Meta ${fmtNum(row.plannedHarvestKg, 0)} · Déficit ${fmtNum(row.harvestDeficitKg, 0)} kg`
                    : `Meta ${fmtNum(row.plannedHarvestKg, 0)} kg atendida`,
                tone: row.harvestDeficitKg > 1 ? 'text-warning-amber' : 'text-light-primary',
              },
              {
                label: 'Alevinos adquiridos no mês',
                value: `${fmtNum(row.totalFingerlingsPurchased)} un`,
                sub: `Inic: ${fmtNum(row.initialStockingFingerlings)} · Rep: ${fmtNum(row.restockingFingerlings)} · Exp: ${fmtNum(row.expansionStockingFingerlings)}`,
                tone: 'text-cash-blue',
              },
              {
                label: 'Lotes em crescimento',
                value: `${row.growingCohortsCount} lote(s)`,
                sub: `< ${state.growoutMonths} meses de cultivo`,
                tone: 'text-light-on-surface',
              },
              {
                label: 'Lotes em fase comercial',
                value: `${row.commercialCohortsCount} lote(s)`,
                sub: `${row.closedCohortsCount} encerrado(s) no mês`,
                tone: 'text-light-primary',
              },
              {
                label: 'Consumo mensal de ração',
                value: `${fmtNum(row.feedKg, 0)} kg`,
                sub: fmtBRL(row.feedCost),
                tone: 'text-warning-amber',
              },
              {
                label: 'Receita vs. Recebimentos',
                value: fmtBRL(row.grossRevenue),
                sub: `Caixa: ${fmtBRL(row.cashReceipts)}`,
                tone: 'text-light-on-surface',
              },
              {
                label: 'Resultado operacional',
                value: fmtBRL(row.opResult),
                sub: `Líquido: ${fmtBRL(row.netResult)}`,
                tone: row.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert',
              },
              {
                label: 'Caixa acumulado',
                value: fmtBRL(row.cashReserve),
                sub: `Fluxo mês: ${fmtBRL(row.monthlyCashFlow)}`,
                tone: row.cashReserve >= 0 ? 'text-cash-blue' : 'text-coral-alert',
              },
            ].map((k) => (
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

          {row.harvestDeficitReason && (
            <div className="rounded border border-warning-amber bg-warning-container text-on-warning-container px-gutter-md py-gutter-sm flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-body-md shrink-0 mt-0.5" aria-hidden="true">
                info
              </span>
              <span className="font-body text-body-sm">
                <strong>Déficit de produção (Mês {row.month}):</strong> {row.harvestDeficitReason} O sistema não fabrica biomassa artificial para cumprir a meta.
              </span>
            </div>
          )}
        </section>

        {/* Section 2: Continuous Planning, Replacement & Cash Terms Parameters (§2–§5, §8) */}
        <section
          aria-label="Parâmetros do ciclo contínuo"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Planejamento de Despesca, Reposição de Alevinos, Capacidade e Prazos
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Alterações atualizam imediatamente os lotes independentes, o calendário de 72 meses, o fluxo de caixa e o Simulador Principal.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant tabular-nums">
              <span>Sobrevivência do ciclo ({state.growoutMonths}m): <strong className="text-light-on-surface">{fmtNum(row.expectedCycleSurvivalPct, 2)}%</strong></span>
              <span aria-hidden="true">·</span>
              <span>Capacidade 10 tq: <strong className="text-light-on-surface">{fmtNum(row.referenceCapacity10TanksKg, 0)} kg</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
            {/* Column 1: Harvest */}
            <div className="flex flex-col gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface">
                1. Planejamento de Despesca
              </h3>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Estratégia de retirada
                  </span>
                  <select
                    value={state.harvestStrategy}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        harvestStrategy: e.target.value as HarvestStrategy,
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm"
                  >
                    <option value="partial">Retirada parcial do lote</option>
                    <option value="integral">Retirada integral do lote</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Modo da meta mensal
                  </span>
                  <select
                    value={state.harvestTargetMode}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        harvestTargetMode: e.target.value as HarvestTargetMode,
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm"
                  >
                    <option value="proportional_per_tank">Proporcional ao parque</option>
                    <option value="fixed_monthly">Meta fixa mensal (kg)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Meta despesca (kg/mês base 10tq)
                  </span>
                  <input
                    type="number"
                    min={1000}
                    max={200000}
                    step={500}
                    value={state.monthlyHarvestTargetKg}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        monthlyHarvestTargetKg: Math.max(500, parseFloat(e.target.value) || 15000),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    % biomassa disponível
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    step={1}
                    value={state.harvestRatePct}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        harvestRatePct: Math.min(100, Math.max(1, parseFloat(e.target.value) || 20)),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Peso mín. (g)
                  </span>
                  <input
                    type="number"
                    min={250}
                    max={1200}
                    step={25}
                    value={state.minCommercialWeightG}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        minCommercialWeightG: Math.max(100, parseFloat(e.target.value) || 500),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Peso venda (g)
                  </span>
                  <input
                    type="number"
                    min={300}
                    max={1500}
                    step={25}
                    value={state.desiredHarvestWeightG}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        desiredHarvestWeightG: Math.max(100, parseFloat(e.target.value) || 500),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Máx. lotes/mês
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step={1}
                    value={state.maxHarvestsPerMonth}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        maxHarvestsPerMonth: Math.max(1, parseInt(e.target.value, 10) || 10),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>
              </div>
            </div>

            {/* Column 2: Restocking & Capacity */}
            <div className="flex flex-col gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface">
                2. Reposição de Alevinos & Capacidade
              </h3>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Modalidade de reposição
                  </span>
                  <select
                    value={state.restockingMode}
                    onChange={(e) => {
                      const mode = e.target.value as RestockingMode;
                      setState((prev) => ({
                        ...prev,
                        restockingMode: mode,
                        harvestStrategy:
                          mode === 'integral_tank_prep' ? 'integral' : prev.harvestStrategy,
                      }));
                    }}
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm"
                  >
                    <option value="integral_tank_prep">A — Pós-despesca integral + preparo</option>
                    <option value="partial_compatible">B — Reposição parcial em lotes compatíveis</option>
                    <option value="staggered_compartments">C — Lotes escalonados independentes</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Base de cálculo parcial
                  </span>
                  <select
                    value={state.harvestMethod}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        harvestMethod: e.target.value as HarvestMethod,
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm"
                  >
                    <option value="programmed_capacity">% da capacidade (7.500 kg/tq)</option>
                    <option value="live_biomass">% da biomassa viva</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-gutter-sm">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Engorda (meses)
                  </span>
                  <input
                    type="number"
                    min={3}
                    max={10}
                    step={1}
                    value={state.growoutMonths}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        growoutMonths: Math.min(10, Math.max(3, parseInt(e.target.value, 10) || 5)),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Preparo sanit. (m)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={3}
                    step={1}
                    value={state.cycleSanitaryPrepMonths}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        cycleSanitaryPrepMonths: Math.min(3, Math.max(0, parseInt(e.target.value, 10) || 0)),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Volume/tq (m³)
                  </span>
                  <input
                    type="number"
                    min={50}
                    max={500}
                    step={10}
                    value={state.tankVolumeM3}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        tankVolumeM3: Math.max(20, parseFloat(e.target.value) || 150),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-gutter-sm items-end">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Dens. máx. (kg/m³)
                  </span>
                  <input
                    type="number"
                    min={20}
                    max={120}
                    step={5}
                    value={state.maxOperationalDensityKgM3}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        maxOperationalDensityKgM3: Math.max(10, parseFloat(e.target.value) || 50),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Dens. efetiva (kg/m³)
                  </span>
                  <input
                    type="number"
                    min={15}
                    max={state.maxOperationalDensityKgM3}
                    step={5}
                    value={state.effectiveDensityKgM3}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        effectiveDensityKgM3: Math.max(10, parseFloat(e.target.value) || 50),
                      }))
                    }
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 pb-1.5 cursor-pointer">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Reposição ativa
                  </span>
                  <input
                    type="checkbox"
                    checked={state.continuousRestocking}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        continuousRestocking: e.target.checked,
                      }))
                    }
                  />
                </label>
              </div>
            </div>

            {/* Column 3: Financial Payment & Receipt Terms (§8) */}
            <div className="flex flex-col gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface">
                3. Prazos de Recebimento & Pagamento (§8)
              </h3>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Prazo de recebimento das vendas
                </span>
                <select
                  value={state.salesReceiptDelayMonths}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      salesReceiptDelayMonths: parseInt(e.target.value, 10) || 0,
                    }))
                  }
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm"
                >
                  <option value={0}>À vista (0 meses — mês da despesca)</option>
                  <option value={1}>30 dias (1 mês após venda)</option>
                  <option value={2}>60 dias (2 meses após venda)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Prazo de pagamento da ração
                </span>
                <select
                  value={state.feedPaymentDelayMonths}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      feedPaymentDelayMonths: parseInt(e.target.value, 10) || 0,
                    }))
                  }
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm"
                >
                  <option value={0}>À vista (0 meses)</option>
                  <option value={1}>30 dias (1 mês após compra)</option>
                  <option value={2}>60 dias (2 meses após compra)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Prazo de demais fornecedores / insumos
                </span>
                <select
                  value={state.suppliersPaymentDelayMonths}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      suppliersPaymentDelayMonths: parseInt(e.target.value, 10) || 0,
                    }))
                  }
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm"
                >
                  <option value={0}>À vista (0 meses)</option>
                  <option value={1}>30 dias (1 mês)</option>
                  <option value={2}>60 dias (2 meses)</option>
                </select>
              </label>

              <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-sm text-body-sm flex justify-between items-center">
                <span className="text-light-on-surface-variant">
                  Fórmula de reposição:
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  Peixes ÷ {fmtNum(row.expectedCycleSurvivalPct, 1)}%
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Two Independent Views — Visão A (Competência) vs. Visão B (Caixa Acumulado) (§8) */}
        <section aria-label="Visões independentes de resultado operacional e caixa" className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
          {/* Visão A: Resultado Operacional */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-sm flex items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Visão A — Resultado Operacional (Competência)
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Vendas realizadas vs. custos biológicos e operacionais do período, sem aportes nem CAPEX.
                </p>
              </div>
              <span className="font-label text-label-sm text-light-primary whitespace-nowrap">
                Mês {row.month} vs. {state.horizon}m
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-light-outline-variant">
                  <tr>
                    <th className="py-1.5 font-label text-label-sm text-light-on-surface-variant">Rubrica econômica</th>
                    <th className="py-1.5 text-right font-label text-label-sm text-light-on-surface-variant">Mês {row.month}</th>
                    <th className="py-1.5 text-right font-label text-label-sm text-light-on-surface-variant">Acum. {state.horizon}m</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-sm tabular-nums">
                  <tr>
                    <td className="py-1.5">(+) Receita de vendas realizada</td>
                    <td className="py-1.5 text-right font-semibold">{fmtBRL(row.grossRevenue)}</td>
                    <td className="py-1.5 text-right font-semibold">{fmtBRL(financialTotals.horizonTotals.revenue)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">(-) Custo da ração</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.feedCost)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(financialTotals.horizonTotals.feedCost)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">(-) Energia elétrica</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.energyCost)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(financialTotals.horizonTotals.energyCost)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">(-) Alevinos + outros custos OPEX</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.otherCosts)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(financialTotals.horizonTotals.otherCosts)}</td>
                  </tr>
                  <tr className="bg-light-surface-container-low font-semibold">
                    <td className="py-1.5 px-1">(=) Resultado operacional</td>
                    <td className={`py-1.5 px-1 text-right ${row.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert'}`}>
                      {fmtBRL(row.opResult)}
                    </td>
                    <td className={`py-1.5 px-1 text-right ${financialTotals.horizonTotals.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert'}`}>
                      {fmtBRL(financialTotals.horizonTotals.opResult)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">(-) Tributos ({fmtNum(state.taxConfig.ratePct, 1)}%)</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.taxes)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(financialTotals.horizonTotals.taxes)}</td>
                  </tr>
                  <tr className="font-semibold">
                    <td className="py-1.5">(=) Resultado líquido estimado</td>
                    <td className={`py-1.5 text-right ${row.netResult >= 0 ? 'text-light-primary' : 'text-coral-alert'}`}>
                      {fmtBRL(row.netResult)}
                    </td>
                    <td className={`py-1.5 text-right ${financialTotals.horizonTotals.netResult >= 0 ? 'text-light-primary' : 'text-coral-alert'}`}>
                      {fmtBRL(financialTotals.horizonTotals.netResult)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>

          {/* Visão B: Caixa Acumulado & Prazos */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-sm flex items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Visão B — Caixa Acumulado & Prazos (Regime de Caixa)
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Saldo anterior + recebimentos − pagamentos + aportes − investimentos.
                </p>
              </div>
              <span className="font-label text-label-sm text-cash-blue whitespace-nowrap">
                Receb. +{state.salesReceiptDelayMonths}m · Ração +{state.feedPaymentDelayMonths}m
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-light-outline-variant">
                  <tr>
                    <th className="py-1.5 font-label text-label-sm text-light-on-surface-variant">Movimentação financeira</th>
                    <th className="py-1.5 text-right font-label text-label-sm text-light-on-surface-variant">Mês {row.month}</th>
                    <th className="py-1.5 text-right font-label text-label-sm text-light-on-surface-variant">Acum. {state.horizon}m</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-sm tabular-nums">
                  <tr>
                    <td className="py-1.5">(+) Recebimentos efetivos em caixa</td>
                    <td className="py-1.5 text-right font-semibold text-light-primary">{fmtBRL(row.cashReceipts)}</td>
                    <td className="py-1.5 text-right font-semibold">{fmtBRL(financialTotals.horizonTotals.cashReceipts)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">(-) Pagamentos efetivos (ração + oper. + tributos)</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.cashOperatingOutflows)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(financialTotals.horizonTotals.cashOperatingOutflows)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">(+) Capital externo M1–M5 (modo clean)</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.externalFinancing)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(financialTotals.horizonTotals.externalFinancing)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">(+) Aportes mensais (M{state.aporteStartMonth}+)</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.aporte)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(financialTotals.horizonTotals.aporte)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">(-) Investimentos físicos em tanques</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.tankInvestment)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(financialTotals.horizonTotals.capex)}</td>
                  </tr>
                  <tr className="bg-light-surface-container-low font-semibold">
                    <td className="py-1.5 px-1">(=) Caixa acumulado final</td>
                    <td className={`py-1.5 px-1 text-right ${row.cashReserve >= 0 ? 'text-cash-blue' : 'text-coral-alert'}`}>
                      {fmtBRL(row.cashReserve)}
                    </td>
                    <td className={`py-1.5 px-1 text-right ${lastRow.cashReserve >= 0 ? 'text-cash-blue' : 'text-coral-alert'}`}>
                      {fmtBRL(lastRow.cashReserve)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">Contas a receber em aberto (venda − receb.)</td>
                    <td className="py-1.5 text-right text-warning-amber">{fmtBRL(row.accountsReceivable)}</td>
                    <td className="py-1.5 text-right text-warning-amber">{fmtBRL(lastRow.accountsReceivable)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-light-on-surface-variant">Contas a pagar em aberto</td>
                    <td className="py-1.5 text-right">{fmtBRL(row.accountsPayable)}</td>
                    <td className="py-1.5 text-right">{fmtBRL(lastRow.accountsPayable)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
        </section>

        {/* Section 4: 72-Month Visual Production Calendar (§4 & §9) */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Calendário Visual de Ciclo Produtivo — 72 Meses por Tanque
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Entradas de alevinos (P), crescimento (C), despescas (D), preparo sanitário (L) e vazios (V). Clique em qualquer célula para inspecionar o mês.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md">
              <div className="flex flex-wrap items-center gap-gutter-sm font-label text-label-sm">
                <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-xs bg-cash-blue inline-block" /> P Povoam./Rep.</span>
                <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-xs bg-slate-maturation inline-block" /> C Cresc.</span>
                <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-xs bg-light-primary inline-block" /> D Despesca</span>
                <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-xs bg-warning-amber inline-block" /> L Limpeza</span>
                <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-xs bg-light-surface-container-high border border-light-outline-variant inline-block" /> V Vazio</span>
              </div>

              <div className="flex items-center gap-1 bg-light-surface-container-low p-1 rounded border border-light-outline-variant">
                {(['1-24', '25-48', '49-72', '1-36', '37-72'] as CalendarWindow[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setCalendarWindow(w)}
                    className={
                      calendarWindow === w
                        ? 'px-2 py-1 rounded-sm font-label text-label-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant cursor-pointer whitespace-nowrap'
                        : 'px-2 py-1 rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer whitespace-nowrap'
                    }
                  >
                    M{w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="w-full overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full border-collapse text-left">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                <tr>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant sticky left-0 bg-light-surface-container-low z-20 whitespace-nowrap">
                    Tanque
                  </th>
                  {calendarMonths.map((cm) => (
                    <th
                      key={cm.month}
                      className={`px-1 py-gutter-xs text-center font-label text-label-sm tabular-nums whitespace-nowrap ${
                        cm.month === effectiveMonth
                          ? 'bg-positive-container text-on-positive-container'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      M{cm.month}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {calendarTankIds.map((tankId) => (
                  <tr key={tankId} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-sm py-1 font-mono text-mono-sm font-semibold text-light-on-surface sticky left-0 bg-light-surface-container-lowest border-r border-light-outline-variant whitespace-nowrap">
                      {tankId}
                    </td>
                    {calendarMonths.map((cm) => {
                      const unit = cm.tankUnits.find((t) => t.tankId === tankId);
                      if (!unit) {
                        return (
                          <td
                            key={cm.month}
                            onClick={() => selectMonth(cm.month)}
                            title={`${tankId} · M${cm.month}: ainda não construído`}
                            className="px-1 py-1 text-center font-mono text-mono-sm text-light-outline cursor-pointer"
                          >
                            —
                          </td>
                        );
                      }
                      const badgeCls =
                        unit.status === 'P'
                          ? 'bg-cash-blue text-white'
                          : unit.status === 'D'
                            ? 'bg-light-primary text-light-on-primary'
                            : unit.status === 'C'
                              ? 'bg-slate-maturation text-white'
                              : unit.status === 'L'
                                ? 'bg-warning-amber text-white'
                                : 'bg-light-surface-container text-light-on-surface-variant';
                      return (
                        <td
                          key={cm.month}
                          onClick={() => selectMonth(cm.month)}
                          title={`${tankId} · M${cm.month} (${cm.calendarLabel}) · Status: ${unit.status} · Biomassa: ${fmtNum(unit.liveBiomassKg, 0)} kg · Despesca: ${fmtNum(unit.harvestKg, 0)} kg · Lotes: ${unit.batchCodes.join(', ') || 'nenhum'}`}
                          className={`p-0.5 text-center cursor-pointer ${
                            cm.month === effectiveMonth ? 'ring-1 ring-inset ring-light-primary' : ''
                          }`}
                        >
                          <span
                            className={`inline-flex items-center justify-center w-6 h-5 rounded-xs font-mono text-mono-sm font-semibold ${badgeCls}`}
                          >
                            {unit.status}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 4B: Individual Tank Lifecycle Tracking Table (§3) */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Controle Individual por Tanque — Mês {row.month} ({filteredTankUnits.length} de {row.tankUnits.length} tanques)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Rastreabilidade individual de aquisição, construção, instalação, povoamento, idade, sobreviventes, biomassa, ração acumulada e despesca.
              </p>
            </div>
            <div className="flex items-center gap-1 bg-light-surface-container-low p-1 rounded border border-light-outline-variant">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'growing', label: 'Em crescimento' },
                  { id: 'harvest', label: 'Despesca / Prontos' },
                  { id: 'empty', label: 'Disponíveis / Obra' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTankStatusFilter(f.id)}
                  className={
                    tankStatusFilter === f.id
                      ? 'px-2.5 py-1 rounded-sm font-label text-label-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant cursor-pointer whitespace-nowrap'
                      : 'px-2.5 py-1 rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer whitespace-nowrap'
                  }
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full border-collapse text-left min-w-[1440px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                <tr>
                  {[
                    'Tanque',
                    'Status operacional',
                    'Aquisição',
                    'Construção',
                    'Instalação',
                    'Povoamento',
                    'Alev. in.',
                    'Idade',
                    'Vivos (un)',
                    'Biomassa (kg)',
                    'Ração acum. (kg)',
                    'Desp. prev.',
                    'Últ. desp.',
                    'Despesca mês (kg)',
                    'Receita mês',
                    'Próx. repov.',
                  ].map((col, idx) => (
                    <th
                      key={col}
                      className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                        idx <= 5 || idx === 11 || idx === 12 || idx === 15 ? 'text-left' : 'text-right'
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-sm tabular-nums">
                {filteredTankUnits.map((tu) => (
                  <tr key={tu.tankId} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-sm py-1.5 font-mono text-mono-sm font-semibold text-light-on-surface whitespace-nowrap">
                      {tu.tankId}
                    </td>
                    <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                      <span
                        className={
                          tu.operationalStatus === 'Em despesca' || tu.operationalStatus === 'Pronto para despesca'
                            ? 'text-light-primary font-semibold'
                            : tu.operationalStatus === 'Em crescimento'
                              ? 'text-cash-blue'
                              : tu.operationalStatus === 'Em construção'
                                ? 'text-warning-amber'
                                : 'text-light-on-surface-variant'
                        }
                      >
                        {tu.operationalStatus}
                      </span>
                    </td>
                    <td className="px-gutter-sm py-1.5 whitespace-nowrap text-light-on-surface-variant">
                      {tu.acquisitionMonth ? `M${tu.acquisitionMonth} (${tu.acquisitionDate})` : 'Inicial'}
                    </td>
                    <td className="px-gutter-sm py-1.5 whitespace-nowrap text-light-on-surface-variant">
                      {tu.builtMonth ? `M${tu.builtMonth} (${tu.builtDate})` : '—'}
                    </td>
                    <td className="px-gutter-sm py-1.5 whitespace-nowrap text-light-on-surface-variant">
                      {tu.installedMonth ? `M${tu.installedMonth} (${tu.installedDate})` : '—'}
                    </td>
                    <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                      {tu.stockingMonth ? `M${tu.stockingMonth} (${tu.stockingDate})` : '—'}
                    </td>
                    <td className="px-gutter-sm py-1.5 text-right">{fmtNum(tu.initialFingerlings)}</td>
                    <td className="px-gutter-sm py-1.5 text-right">{tu.ageMonths}m</td>
                    <td className="px-gutter-sm py-1.5 text-right font-semibold">{fmtNum(tu.aliveFish)}</td>
                    <td className="px-gutter-sm py-1.5 text-right font-semibold">{fmtNum(tu.liveBiomassKg, 1)}</td>
                    <td className="px-gutter-sm py-1.5 text-right">{fmtNum(tu.cumulativeFeedKg, 0)}</td>
                    <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                      {tu.estimatedHarvestMonth ? `M${tu.estimatedHarvestMonth} (${tu.estimatedHarvestDate})` : '—'}
                    </td>
                    <td className="px-gutter-sm py-1.5 whitespace-nowrap text-light-on-surface-variant">
                      {tu.lastHarvestMonth ? `M${tu.lastHarvestMonth} (${tu.lastHarvestDate})` : '—'}
                    </td>
                    <td className="px-gutter-sm py-1.5 text-right font-semibold text-light-primary">
                      {tu.harvestKg > 0 ? fmtNum(tu.harvestKg, 0) : '0'}
                    </td>
                    <td className="px-gutter-sm py-1.5 text-right font-semibold">
                      {tu.harvestRevenue > 0 ? fmtBRL(tu.harvestRevenue) : '—'}
                    </td>
                    <td className="px-gutter-sm py-1.5 whitespace-nowrap text-light-on-surface-variant">
                      {tu.nextRestockMonth ? `M${tu.nextRestockMonth} (${tu.nextRestockDate})` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 4C: Visão Individual por Tanque (Histórico de Ciclos, Eventos & Planejado vs. Realizado) */}
        {selectedTankHistory && (
          <section
            aria-label="Visão individual detalhada por tanque"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col"
          >
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Visão Individual por Tanque — {selectedTankHistory.tankId} (Histórico, Eventos & Planejado vs. Realizado)
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Ciclos completos desde a implantação até M{state.horizon}, registro de realizado por lote e linha do tempo auditável de eventos.
                </p>
              </div>
              <label className="flex items-center gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                  Selecionar tanque:
                </span>
                <select
                  value={selectedTankHistory.tankId}
                  onChange={(e) => {
                    setSelectedTankId(e.target.value);
                    setEditingBatchCode(null);
                  }}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-1.5 font-body text-body-sm font-semibold"
                >
                  {tanksHistory.map((th) => (
                    <option key={th.tankId} value={th.tankId}>
                      {th.tankId} · {th.cycles.length} ciclo(s) · {th.currentOperationalStatus}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Tank KPI Header */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-gutter-sm px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant tabular-nums">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant">Capacidade & Implantação</span>
                <span className="font-headline text-title-md text-light-on-surface">
                  {selectedTankHistory.volumeM3} m³ · M{selectedTankHistory.builtMonth}
                </span>
                <span className="font-body text-body-sm text-light-outline">
                  Aq. M{selectedTankHistory.acquisitionMonth} ({selectedTankHistory.acquisitionDate})
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant">Status / Lote atual</span>
                <span className="font-headline text-title-md text-light-primary truncate" title={selectedTankHistory.currentOperationalStatus}>
                  {selectedTankHistory.currentBatchCode || 'Vazio'}
                </span>
                <span className="font-body text-body-sm text-light-outline truncate">
                  {selectedTankHistory.currentOperationalStatus}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant">Próxima despesca</span>
                <span className="font-headline text-title-md text-cash-blue">
                  {selectedTankHistory.nextHarvestMonth
                    ? `M${selectedTankHistory.nextHarvestMonth} (${selectedTankHistory.nextHarvestDate})`
                    : '—'}
                </span>
                <span className="font-body text-body-sm text-light-outline">
                  {selectedTankHistory.completedCyclesCount} / {selectedTankHistory.totalCyclesCount} ciclos concluídos
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant">Despesca acumulada</span>
                <span className="font-headline text-title-md text-light-on-surface">
                  {fmtNum(selectedTankHistory.totalHarvestedKg, 1)} kg
                </span>
                <span className="font-body text-body-sm text-light-outline">
                  Ração: {fmtNum(selectedTankHistory.totalFeedKg, 1)} kg
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant">Receita acumulada</span>
                <span className="font-headline text-title-md text-light-primary">
                  {fmtBRL(selectedTankHistory.totalRevenueBRL)}
                </span>
                <span className="font-body text-body-sm text-light-outline">
                  Custo direto: {fmtBRL(selectedTankHistory.totalDirectCostBRL)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant">Eventos auditados</span>
                <span className="font-headline text-title-md text-light-on-surface">
                  {selectedTankHistory.events.length}
                </span>
                <span className="font-body text-body-sm text-light-outline">
                  Rastreio completo do tanque
                </span>
              </div>
            </div>

            {/* Cycle Ledger Table + Planned vs Realized */}
            <div className="w-full overflow-x-auto border-b border-light-outline-variant">
              <table className="w-full border-collapse text-left min-w-[1260px]">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    {[
                      'Lote',
                      'Ciclo',
                      'Povoam.',
                      'Desp. Prev.',
                      'Desp. Real',
                      'Alevinos',
                      'Peixes Plan.',
                      'Peso (Plan / Real)',
                      'Despesca kg (Plan / Real)',
                      'Ração kg (Plan / Real)',
                      'Receita Plan.',
                      'Custo Direto',
                      'Status',
                      'Realizado',
                    ].map((col, idx) => (
                      <th
                        key={col}
                        className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                          idx <= 4 || idx >= 12 ? 'text-left' : 'text-right'
                        }`}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-sm tabular-nums">
                  {selectedTankHistory.cycles.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="px-gutter-lg py-gutter-md text-center text-light-on-surface-variant">
                        Tanque ainda sem ciclos iniciados no horizonte atual.
                      </td>
                    </tr>
                  ) : (
                    selectedTankHistory.cycles.map((cy) => {
                      const act = state.actualBatchRecords[cy.batchCode];
                      const deltaKg =
                        act?.actualHarvestKg !== undefined
                          ? act.actualHarvestKg - cy.plannedHarvestKg
                          : null;
                      const isEditing = editingBatchCode === cy.batchCode;
                      return (
                        <tr
                          key={cy.batchCode}
                          className={isEditing ? 'bg-positive-container' : 'hover:bg-light-surface-container-low'}
                        >
                          <td className="px-gutter-sm py-1.5 font-mono text-mono-sm font-semibold text-light-on-surface whitespace-nowrap">
                            {cy.batchCode}
                          </td>
                          <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                            C{cy.cycleNumber} · {cy.cycleDurationMonths}m
                          </td>
                          <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                            M{cy.stockingMonth} ({cy.stockingDate})
                          </td>
                          <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                            M{cy.plannedHarvestMonth} ({cy.plannedHarvestDate})
                          </td>
                          <td className="px-gutter-sm py-1.5 whitespace-nowrap text-light-on-surface-variant">
                            {cy.actualHarvestMonth
                              ? `M${cy.actualHarvestMonth} (${cy.actualHarvestDate})`
                              : 'Em curso'}
                          </td>
                          <td className="px-gutter-sm py-1.5 text-right">{fmtNum(cy.initialFingerlings)}</td>
                          <td className="px-gutter-sm py-1.5 text-right">{fmtNum(cy.plannedHarvestedFish)}</td>
                          <td className="px-gutter-sm py-1.5 text-right whitespace-nowrap">
                            {fmtNum(cy.plannedAvgWeightG, 0)}g
                            {act?.actualAvgWeightG !== undefined && (
                              <span className="text-cash-blue font-semibold">
                                {' '}
                                / {fmtNum(act.actualAvgWeightG, 0)}g
                              </span>
                            )}
                          </td>
                          <td className="px-gutter-sm py-1.5 text-right whitespace-nowrap">
                            <span className="font-semibold">{fmtNum(cy.plannedHarvestKg, 1)}</span>
                            {act?.actualHarvestKg !== undefined && (
                              <span className={deltaKg !== null && deltaKg >= 0 ? 'text-light-primary font-semibold' : 'text-coral-alert font-semibold'}>
                                {' '}
                                / {fmtNum(act.actualHarvestKg, 1)} ({deltaKg! >= 0 ? '+' : ''}
                                {fmtNum(deltaKg!, 1)})
                              </span>
                            )}
                          </td>
                          <td className="px-gutter-sm py-1.5 text-right whitespace-nowrap">
                            {fmtNum(cy.plannedFeedKg, 1)}
                            {act?.actualFeedKg !== undefined && (
                              <span className="text-warning-amber font-semibold">
                                {' '}
                                / {fmtNum(act.actualFeedKg, 1)}
                              </span>
                            )}
                          </td>
                          <td className="px-gutter-sm py-1.5 text-right font-semibold text-light-primary">
                            {fmtBRL(cy.plannedRevenueBRL)}
                          </td>
                          <td className="px-gutter-sm py-1.5 text-right">{fmtBRL(cy.totalBatchCostBRL)}</td>
                          <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                            <span className={cy.status === 'closed' ? 'text-light-on-surface-variant' : 'text-light-primary font-semibold'}>
                              {cy.status === 'closed' ? 'Encerrado' : 'Ativo'}
                            </span>
                          </td>
                          <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingBatchCode(isEditing ? null : cy.batchCode)
                              }
                              className="px-2 py-0.5 rounded-xs border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-sm cursor-pointer hover:border-light-primary"
                            >
                              {isEditing ? 'Fechar' : act ? 'Editar Real' : 'Lançar Real'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Inline Planned vs Realized Editor */}
            {editingBatchCode && (() => {
              const targetCycle = selectedTankHistory.cycles.find(
                (c) => c.batchCode === editingBatchCode
              );
              if (!targetCycle) return null;
              const rec = state.actualBatchRecords[editingBatchCode] || {
                batchCode: editingBatchCode,
              };
              return (
                <div className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div>
                      <h3 className="font-title text-title-md text-light-on-surface">
                        Lançamento Realizado do Lote — {editingBatchCode} ({selectedTankHistory.tankId})
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Compare o desempenho real com o planejado ({fmtNum(targetCycle.plannedHarvestKg, 1)} kg · {fmtNum(targetCycle.plannedAvgWeightG, 0)}g · {fmtNum(targetCycle.plannedFeedKg, 1)} kg ração). Os valores são salvos localmente sem alterar a premissa base.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => clearActualBatchRecord(editingBatchCode)}
                      className="px-gutter-sm py-1 rounded-sm border border-coral-alert text-coral-alert font-label text-label-sm cursor-pointer hover:bg-coral-container"
                    >
                      Limpar realizado
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Despesca real (kg)
                      </span>
                      <input
                        type="number"
                        step={10}
                        min={0}
                        placeholder={targetCycle.plannedHarvestKg.toFixed(1)}
                        value={rec.actualHarvestKg ?? ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Math.max(0, parseFloat(e.target.value) || 0);
                          updateActualBatchRecord(editingBatchCode, { actualHarvestKg: v });
                        }}
                        className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Peso médio real (g)
                      </span>
                      <input
                        type="number"
                        step={5}
                        min={0}
                        placeholder={targetCycle.plannedAvgWeightG.toFixed(0)}
                        value={rec.actualAvgWeightG ?? ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Math.max(0, parseFloat(e.target.value) || 0);
                          updateActualBatchRecord(editingBatchCode, { actualAvgWeightG: v });
                        }}
                        className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Sobrevivência real (%)
                      </span>
                      <input
                        type="number"
                        step={0.5}
                        min={0}
                        max={100}
                        placeholder={String(state.cycleSurvivalPct)}
                        value={rec.actualSurvivalPct ?? ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Math.min(100, Math.max(0, parseFloat(e.target.value) || 0));
                          updateActualBatchRecord(editingBatchCode, { actualSurvivalPct: v });
                        }}
                        className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Ração real consumida (kg)
                      </span>
                      <input
                        type="number"
                        step={10}
                        min={0}
                        placeholder={targetCycle.plannedFeedKg.toFixed(1)}
                        value={rec.actualFeedKg ?? ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Math.max(0, parseFloat(e.target.value) || 0);
                          updateActualBatchRecord(editingBatchCode, { actualFeedKg: v });
                        }}
                        className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Observações do lote
                      </span>
                      <input
                        type="text"
                        placeholder="Ex: lote uniforme, oxigênio ok"
                        value={rec.notes ?? ''}
                        onChange={(e) =>
                          updateActualBatchRecord(editingBatchCode, { notes: e.target.value })
                        }
                        className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm"
                      />
                    </label>
                  </div>
                </div>
              );
            })()}

            {/* Tank Events Chronological Feed */}
            <div className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface">
                Linha do Tempo de Eventos — {selectedTankHistory.tankId} ({selectedTankHistory.events.length} registros)
              </h3>
              <div className="w-full overflow-x-auto max-h-[260px] overflow-y-auto border border-light-outline-variant rounded-sm">
                <table className="w-full border-collapse text-left min-w-[920px]">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                    <tr>
                      <th className="px-gutter-sm py-1.5 font-label text-label-sm text-light-on-surface-variant">Mês</th>
                      <th className="px-gutter-sm py-1.5 font-label text-label-sm text-light-on-surface-variant">Tipo</th>
                      <th className="px-gutter-sm py-1.5 font-label text-label-sm text-light-on-surface-variant">Lote</th>
                      <th className="px-gutter-sm py-1.5 text-right font-label text-label-sm text-light-on-surface-variant">Quantidade</th>
                      <th className="px-gutter-sm py-1.5 text-right font-label text-label-sm text-light-on-surface-variant">Valor (R$)</th>
                      <th className="px-gutter-sm py-1.5 font-label text-label-sm text-light-on-surface-variant">Descrição</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant font-body text-body-sm tabular-nums">
                    {selectedTankHistory.events.map((ev) => (
                      <tr
                        key={ev.id}
                        onClick={() => selectMonth(ev.month)}
                        className="hover:bg-light-surface-container-low cursor-pointer"
                      >
                        <td className="px-gutter-sm py-1 font-semibold whitespace-nowrap text-light-primary">
                          M{ev.month} ({ev.date})
                        </td>
                        <td className="px-gutter-sm py-1 font-label text-label-sm whitespace-nowrap">
                          {ev.type}
                        </td>
                        <td className="px-gutter-sm py-1 font-mono text-mono-sm whitespace-nowrap">
                          {ev.batchCode || '—'}
                        </td>
                        <td className="px-gutter-sm py-1 text-right whitespace-nowrap">
                          {fmtNum(ev.quantity, 1)} {ev.unit}
                        </td>
                        <td className="px-gutter-sm py-1 text-right whitespace-nowrap font-semibold">
                          {ev.financialValueBRL !== 0 ? fmtBRL(ev.financialValueBRL) : '—'}
                        </td>
                        <td className="px-gutter-sm py-1 text-light-on-surface-variant">
                          {ev.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Section 5: Independent Cohorts Ledger for Selected Month (§1) */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Lotes Independentes Ativos e Encerrados no Mês {row.month} ({filteredCohorts.length})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Cada lote mantém tanque de origem, ciclo, peso médio, sobrevivência, curva alimentar, previsão de despesca e histórico próprios.
              </p>
            </div>
            <div className="flex items-center gap-1 bg-light-surface-container-low p-1 rounded border border-light-outline-variant">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'growing', label: 'Em crescimento' },
                  { id: 'commercial', label: 'Comerciais' },
                  { id: 'replacement', label: 'Reposições' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCohortFilter(f.id)}
                  className={
                    cohortFilter === f.id
                      ? 'px-2.5 py-1 rounded-sm font-label text-label-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant cursor-pointer whitespace-nowrap'
                      : 'px-2.5 py-1 rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer whitespace-nowrap'
                  }
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full overflow-x-auto max-h-[360px] overflow-y-auto">
            <table className="w-full border-collapse text-left min-w-[1260px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                <tr>
                  {[
                    'Lote',
                    'Tanques',
                    'Ciclo',
                    'Povoamento',
                    'Alev. in.',
                    'Vivos (un)',
                    'Sobrev.',
                    'Peso méd.',
                    'Biomassa (kg)',
                    'Ração (kg)',
                    'FCA',
                    'Comerc. est.',
                    'Despesca (kg)',
                    'Status',
                  ].map((col, idx) => (
                    <th
                      key={col}
                      className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                        idx <= 1 || idx === 13 ? 'text-left' : 'text-right'
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-sm tabular-nums">
                {filteredCohorts.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-gutter-lg py-gutter-lg text-center text-light-on-surface-variant">
                      Nenhum lote encontrado para este filtro no Mês {row.month}.
                    </td>
                  </tr>
                ) : (
                  filteredCohorts.map((c) => (
                    <tr key={c.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-sm py-1.5 font-mono text-mono-sm font-semibold text-light-on-surface whitespace-nowrap">
                        {c.batchCode}
                      </td>
                      <td className="px-gutter-sm py-1.5 font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                        {c.originTankLabel} ({c.tankCount})
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right">
                        C{c.cycleNumber} · {c.age}m
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right whitespace-nowrap">
                        M{c.stockingMonth} ({c.stockingDate})
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right">
                        {fmtNum(c.initialFingerlings)}
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right font-semibold">
                        {fmtNum(c.aliveFishTotal)}
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right">
                        {fmtNum(c.cumulativeSurvivalPct, 1)}%
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right">
                        {fmtNum(c.avgWeightG, 0)} g
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right font-semibold">
                        {fmtNum(c.totalBiomassKg, 1)}
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right">
                        {fmtNum(c.feedKg, 0)}
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right">
                        {fmtDec(c.fcaUsed)}
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right whitespace-nowrap">
                        M{c.estimatedCommercialMonth} ({c.estimatedCommercialDate})
                      </td>
                      <td className="px-gutter-sm py-1.5 text-right font-semibold text-light-primary">
                        {fmtNum(c.harvestKg, 1)}
                      </td>
                      <td className="px-gutter-sm py-1.5 whitespace-nowrap">
                        <span
                          className={
                            c.status === 'closed'
                              ? 'text-light-outline'
                              : c.eligibleForHarvest
                                ? 'text-light-primary font-semibold'
                                : 'text-cash-blue'
                          }
                        >
                          {c.phaseLabel}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 6: Stabilized Regime Simulator (§10) */}
        <section
          aria-label="Simulador de regime estabilizado"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Simulador de Regime Estabilizado (Operação Contínua em Equilíbrio)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Capacidade de produção em regime permanente sem confundir com a fase de implantação inicial (Meses 1–12).
              </p>
            </div>
            <span
              className={`font-label text-label-md ${
                stabilizedResult.sustainable ? 'text-light-primary' : 'text-coral-alert'
              }`}
            >
              {stabilizedResult.sustainable
                ? `Capacidade sustentável (${fmtNum(stabilizedResult.capacityMarginPct, 1)}% de folga)`
                : 'Meta excede capacidade instalada dos tanques'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
            {/* Inputs */}
            <div className="grid grid-cols-2 gap-gutter-sm">
              {[
                { key: 'tanksCount', label: 'Tanques ativos', step: 1, min: 1 },
                { key: 'monthlyHarvestTargetKg', label: 'Meta despesca (kg/mês)', step: 500, min: 500 },
                { key: 'fishPricePerKg', label: 'Preço venda (R$/kg)', step: 0.1, min: 1 },
                { key: 'fca', label: 'FCA de referência', step: 0.05, min: 0.8 },
                { key: 'feedPricePerKg', label: 'Preço ração (R$/kg)', step: 0.1, min: 1 },
                { key: 'energyMonthlyCost', label: 'Energia mensal (R$)', step: 500, min: 0 },
                { key: 'otherCostsMonthly', label: 'Outros custos (R$/mês)', step: 500, min: 0 },
                { key: 'taxRatePct', label: 'Tributos (%)', step: 0.1, min: 0 },
                { key: 'monthlyAporte', label: 'Aporte mensal (R$)', step: 1000, min: 0 },
                { key: 'monthlyCapex', label: 'Investimentos (R$/mês)', step: 1000, min: 0 },
              ].map((field) => (
                <label key={field.key} className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {field.label}
                  </span>
                  <input
                    type="number"
                    step={field.step}
                    min={field.min}
                    value={stabilizedInputs[field.key as keyof StabilizedRegimeInputs]}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setStabilizedInputs((prev) => ({
                        ...prev,
                        [field.key]: Number.isNaN(val) ? 0 : Math.max(field.min, val),
                      }));
                    }}
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-2 py-1.5 font-body text-body-sm tabular-nums text-right"
                  />
                </label>
              ))}
            </div>

            {/* Stabilized Outputs */}
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm tabular-nums">
              <h3 className="font-title text-title-md text-light-on-surface border-b border-light-outline-variant pb-1">
                Regime Contínuo Estabilizado ({stabilizedInputs.tanksCount} tanques)
              </h3>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Capacidade máxima ({stabilizedInputs.tankVolumeM3}m³ × {stabilizedInputs.maxDensityKgM3}kg/m³):</span>
                <span className="font-semibold">{fmtNum(stabilizedResult.maxFarmBiomassKg, 0)} kg</span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Biomassa média em cultivo p/ meta:</span>
                <span className="font-semibold">{fmtNum(stabilizedResult.requiredBiomassForTargetKg, 0)} kg</span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Alevinos necessários/mês (sobrev. {fmtNum(stabilizedResult.expectedCycleSurvivalPct, 1)}%):</span>
                <span className="font-semibold text-cash-blue">{fmtNum(stabilizedResult.neededFingerlingsPerMonth)} un ({fmtBRL(stabilizedResult.fingerlingCostMonthly)})</span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Consumo de ração (meta × FCA {fmtDec(stabilizedInputs.fca)}):</span>
                <span className="font-semibold">{fmtNum(stabilizedResult.estimatedFeedKgMonthly, 0)} kg ({fmtBRL(stabilizedResult.feedCostMonthly)})</span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Receita bruta mensal:</span>
                <span className="font-semibold">{fmtBRL(stabilizedResult.grossRevenueMonthly)}</span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">OPEX mensal total ({fmtBRL(stabilizedResult.costPerKgProduced)}/kg):</span>
                <span className="font-semibold">{fmtBRL(stabilizedResult.totalOpexMonthly)}</span>
              </div>
              <div className="flex justify-between text-body-sm border-t border-light-outline-variant pt-1">
                <span className="font-semibold">Resultado operacional mensal:</span>
                <span className={`font-semibold ${stabilizedResult.operatingResultMonthly >= 0 ? 'text-light-primary' : 'text-coral-alert'}`}>
                  {fmtBRL(stabilizedResult.operatingResultMonthly)} ({fmtNum(stabilizedResult.operatingMarginPct, 1)}%)
                </span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Resultado líquido (após tributos):</span>
                <span className="font-semibold">{fmtBRL(stabilizedResult.netResultMonthly)}</span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="font-semibold">Variação de caixa (c/ aporte − CAPEX):</span>
                <span className={`font-semibold ${stabilizedResult.monthlyCashVariation >= 0 ? 'text-cash-blue' : 'text-coral-alert'}`}>
                  {fmtBRL(stabilizedResult.monthlyCashVariation)}/mês
                </span>
              </div>
            </div>

            {/* Contrast vs Ramp Phase (M1–M12) */}
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm tabular-nums">
              <h3 className="font-title text-title-md text-light-on-surface border-b border-light-outline-variant pb-1">
                Contraste: Fase de Implantação (M1–M{financialTotals.rampMonthsCount})
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Durante os primeiros {financialTotals.rampMonthsCount} meses, os lotes crescem sem receita nos M1–M4 e só estabilizam após o primeiro ciclo completo.
              </p>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Despesca média (M1–M{financialTotals.rampMonthsCount}):</span>
                <span className="font-semibold">
                  {fmtNum(financialTotals.rampTotals.harvestKg / Math.max(1, financialTotals.rampMonthsCount), 0)} kg/mês
                </span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Receita média (M1–M{financialTotals.rampMonthsCount}):</span>
                <span className="font-semibold">
                  {fmtBRL(financialTotals.rampTotals.revenue / Math.max(1, financialTotals.rampMonthsCount))}/mês
                </span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">OPEX médio (M1–M{financialTotals.rampMonthsCount}):</span>
                <span className="font-semibold">
                  {fmtBRL(financialTotals.rampTotals.totalOpex / Math.max(1, financialTotals.rampMonthsCount))}/mês
                </span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-light-on-surface-variant">Resultado op. médio (M1–M{financialTotals.rampMonthsCount}):</span>
                <span className={`font-semibold ${financialTotals.rampTotals.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert'}`}>
                  {fmtBRL(financialTotals.rampTotals.opResult / Math.max(1, financialTotals.rampMonthsCount))}/mês
                </span>
              </div>
              <div className="flex justify-between text-body-sm border-t border-light-outline-variant pt-1">
                <span className="text-light-on-surface-variant">Necessidade de capital externo (M1–M5):</span>
                <span className="font-semibold text-coral-alert">
                  {fmtBRL(financialTotals.rampTotals.externalFinancing)}
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
