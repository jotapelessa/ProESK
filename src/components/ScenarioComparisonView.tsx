import React, { useMemo, useState } from 'react';
import { FinancialProjection } from '../lib/financialService';
import { fmtBRL, fmtDec, fmtNum } from '../lib/format';
import {
  AcqMode,
  ComparisonInputs,
  DEFAULTS_EXPANSION,
  ExpansionState,
  PriorityOrder,
  ScenarioResult,
  ScenarioType,
  runScenarioPresets72m,
  compareGrowoutCycles,
  simulateScenario,
} from '../lib/simulation';
import { ActiveTab, AppHeader } from './AppHeader';

interface ScenarioComparisonViewProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  inputs: ComparisonInputs;
  setInputs: React.Dispatch<React.SetStateAction<ComparisonInputs>>;
  expansionState?: ExpansionState;
  projection?: FinancialProjection;
  onAdoptGrowoutCycle?: (months: 5 | 6) => void;
}

interface ScenarioMeta {
  title: string;
  sub: string;
  color: string;
  shortLabel: string;
}

const SCENARIO_META: Record<ScenarioType, ScenarioMeta> = {
  base: {
    title: 'CENÁRIO 1 — BASE',
    sub: 'Operação convencional',
    color: '#6B8299',
    shortLabel: 'Base',
  },
  factory: {
    title: 'FÁBRICA PRÓPRIA',
    sub: 'Verticalização de ração',
    color: '#0E5647',
    shortLabel: 'Fábrica',
  },
  solar: {
    title: 'SOLAR GRID-TIE',
    sub: 'Autoprodução energética',
    color: '#4A89B8',
    shortLabel: 'Solar',
  },
  both: {
    title: 'FÁBRICA + SOLAR',
    sub: 'Verticalização combinada',
    color: '#5D9D8A',
    shortLabel: 'Ambos',
  },
};

export const ScenarioComparisonView: React.FC<ScenarioComparisonViewProps> = ({
  activeTab,
  onTabChange,
  inputs,
  setInputs,
  expansionState,
  onAdoptGrowoutCycle,
}) => {
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [selectedPresetKey, setSelectedPresetKey] = useState<'conservador' | 'base' | 'otimista'>('base');

  const activeExpansionBase = expansionState || DEFAULTS_EXPANSION;

  const presetScenarios72m = useMemo(
    () => runScenarioPresets72m(activeExpansionBase),
    [activeExpansionBase]
  );

  const cycleComparator = useMemo(
    () => compareGrowoutCycles(activeExpansionBase),
    [activeExpansionBase]
  );

  const updateNum = (key: keyof ComparisonInputs, raw: string, fallback = 0) => {
    const parsed = parseFloat(raw);
    setInputs((prev) => ({
      ...prev,
      [key]: Number.isNaN(parsed) ? fallback : parsed,
    }));
  };

  const {
    all,
    resBase,
    resFac,
    resSol,
    resBoth,
    factorySavingPerKg,
    solarNetSaving,
  } = useMemo(() => {
    const commFeed = 4.0;
    const fEnergyCost = inputs.fEnergyKwh * inputs.sTariff;
    const fUnitEst =
      inputs.fRaw +
      inputs.fInd +
      (inputs.fLabor + fEnergyCost + inputs.fMaint) / 60000;
    const fSavingKg = Math.max(0, commFeed - fUnitEst);
    const sNet = Math.max(
      0,
      Math.min(inputs.sGen, inputs.sCons) * inputs.sTariff * (inputs.sComp / 100) -
        inputs.sMaint
    );

    const expRef = expansionState || DEFAULTS_EXPANSION;
    const base = simulateScenario('base', inputs, expRef);
    const fac = simulateScenario('factory', inputs, expRef);
    const sol = simulateScenario('solar', inputs, expRef);
    const both = simulateScenario('both', inputs, expRef);

    const list: Array<ScenarioResult & ScenarioMeta> = [
      { ...base, ...SCENARIO_META.base },
      { ...fac, ...SCENARIO_META.factory },
      { ...sol, ...SCENARIO_META.solar },
      { ...both, ...SCENARIO_META.both },
    ];

    return {
      all: list,
      resBase: base,
      resFac: fac,
      resSol: sol,
      resBoth: both,
      factorySavingPerKg: fSavingKg,
      solarNetSaving: sNet,
    };
  }, [inputs]);

  // Reinvestment summary for Fábrica + Solar
  const firstBuyMonth = resBoth.factoryMonth || resBoth.solarMonth;
  const beforeCash = firstBuyMonth
    ? resBoth.series.find((s) => s.month === Math.max(1, firstBuyMonth - 1))?.cash || 0
    : resBase.finalCash;
  const investedVal =
    (resBoth.factoryMonth ? inputs.fCapex : 0) +
    (resBoth.solarMonth ? inputs.sCapex : 0);
  const afterCash = firstBuyMonth
    ? resBoth.series.find((s) => s.month === firstBuyMonth)?.cash || 0
    : resBase.finalCash;
  const accSaving =
    resBoth.avgMonthlySaving *
    (firstBuyMonth ? Math.max(0, inputs.horizon - firstBuyMonth) : 0);

  // Auto Recommendations
  const recommendations = useMemo(() => {
    const recs: Array<{ type: 'ok' | 'warn' | 'err'; text: string }> = [];
    if (!resFac.factoryMonth) {
      recs.push({
        type: 'warn',
        text: `Reserva insuficiente para implantação da Fábrica de Ração no horizonte de ${inputs.horizon} meses mantendo ${fmtBRL(inputs.minSafety)} de segurança.`,
      });
    } else {
      recs.push({
        type: 'ok',
        text: `Fábrica de Ração financeiramente possível no Mês ${resFac.factoryMonth} (payback em ${resFac.paybackMonths || '—'} meses).`,
      });
    }

    if (
      resSol.paybackMonths &&
      resSol.solarMonth &&
      resSol.solarMonth + resSol.paybackMonths > inputs.horizon
    ) {
      recs.push({
        type: 'warn',
        text: `Energia solar (implantação Mês ${resSol.solarMonth}) ainda não recupera o CAPEX dentro do horizonte de ${inputs.horizon} meses.`,
      });
    }

    if (inputs.acqMode === 'simultaneous' && !resBoth.factoryMonth) {
      recs.push({
        type: 'err',
        text: 'Investimento simultâneo compromete o capital de giro mínimo. Recomenda-se aquisição sequencial.',
      });
    }

    if (
      resBoth.factoryMonth &&
      resBoth.solarMonth &&
      resBoth.finalCash > resBase.finalCash
    ) {
      recs.push({
        type: 'ok',
        text: `Estratégia combinada (Fábrica M${resBoth.factoryMonth} + Solar M${resBoth.solarMonth}) supera o Cenário Base em ${fmtBRL(resBoth.finalCash - resBase.finalCash)} ao final de ${inputs.horizon} meses.`,
      });
    }

    return recs;
  }, [inputs.horizon, inputs.minSafety, inputs.acqMode, resFac, resSol, resBoth, resBase]);

  const handleExportComp = () => {
    const header =
      'Cenario;CAPEX_BRL;Racao_kg_BRL;Custo_Total_kg_BRL;Margem_Liq_Pct;Receita_Acum_BRL;Fluxo_Acum_BRL;Payback_Meses;Reserva_Final_BRL';
    const lines = all.map((c) =>
      [
        c.title,
        c.capex.toFixed(2),
        c.avgFeedPerKg.toFixed(2),
        c.costPerKgFish.toFixed(2),
        c.netMarginPct !== null ? c.netMarginPct.toFixed(2) : 'N/A',
        c.totalRev.toFixed(2),
        c.totalCashFlow.toFixed(2),
        c.paybackMonths ?? 'N/A',
        c.finalCash.toFixed(2),
      ].join(';')
    );
    const csv = [header, ...lines].join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(csv).catch(() => {});
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquascale_comparativo_${inputs.horizon}m.csv`;
    a.click();
    URL.revokeObjectURL(url);

    setFeedbackMsg(
      'Resumo comparativo dos 4 cenários exportado em CSV e copiado para a área de transferência.'
    );
  };

  // Chart A metrics
  const maxCost = Math.max(...all.map((c) => c.costPerKgFish), 1);

  // Chart B metrics
  const allCashPts = all.flatMap((c) => c.series.map((s) => s.cash));
  const minC = Math.min(...allCashPts, 0);
  const maxC = Math.max(...allCashPts, 100000);
  const rangeC = maxC - minC || 1;

  // Chart C metrics
  const pbItems = all.filter((c) => c.type !== 'base');
  const maxPb = Math.max(...pbItems.map((c) => c.paybackMonths || inputs.horizon), 36);

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeTab={activeTab}
        onTabChange={onTabChange}
        title="Comparativo de Cenários"
        subtitle="Análise de rentabilidade, verticalização e investimentos estratégicos."
        topRightContent={
          <>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm border border-light-outline-variant whitespace-nowrap shrink-0">
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                schedule
              </span>
              Atualizado em 29/11/2026
            </span>

            <button
              type="button"
              onClick={handleExportComp}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                content_copy
              </span>
              <span className="font-label text-label-md">Exportar Comparativo</span>
            </button>
          </>
        }
        subBarRightContent={
          <>
            <label className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                Horizonte:
              </span>
              <select
                value={inputs.horizon}
                onChange={(e) => updateNum('horizon', e.target.value, 36)}
                className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface"
              >
                <option value={24}>24 meses</option>
                <option value={36}>36 meses</option>
                <option value={48}>48 meses</option>
                <option value={60}>60 meses</option>
              </select>
            </label>

            <label className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                Cenário em destaque:
              </span>
              <select
                value={inputs.selected}
                onChange={(e) =>
                  setInputs((prev) => ({
                    ...prev,
                    selected: e.target.value as ScenarioType,
                  }))
                }
                className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface"
              >
                <option value="base">Cenário 1 — Base</option>
                <option value="factory">Fábrica Própria</option>
                <option value="solar">Solar Grid-Tie</option>
                <option value="both">Fábrica + Solar</option>
              </select>
            </label>
          </>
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

        {/* Comparador Oficial de Ciclos (5 meses vs. 6 meses pós-repovoamento) */}
        <section
          aria-label="Comparador oficial de ciclos 5 meses vs 6 meses"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Comparador Oficial de Ciclos — 5 meses vs. 6 meses pós-repovoamento
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Mantém o 1º ciclo dos 10 tanques iniciais em 6 meses (despescas M7–M11) e compara o ciclo de engorda pós-repovoamento ao longo de {cycleComparator.cycle5.horizonMonths} meses.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  onAdoptGrowoutCycle?.(5);
                  setFeedbackMsg('Ciclo de 5 meses pós-repovoamento adotado no simulador principal.');
                }}
                className={`px-gutter-md py-gutter-xs rounded font-label text-label-sm cursor-pointer transition-colors duration-state-change whitespace-nowrap ${
                  activeExpansionBase.growoutMonths === 5
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary'
                }`}
              >
                {activeExpansionBase.growoutMonths === 5 ? 'Ativo: Ciclo 5m' : 'Adotar Ciclo 5m'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onAdoptGrowoutCycle?.(6);
                  setFeedbackMsg('Ciclo de 6 meses pós-repovoamento adotado no simulador principal.');
                }}
                className={`px-gutter-md py-gutter-xs rounded font-label text-label-sm cursor-pointer transition-colors duration-state-change whitespace-nowrap ${
                  activeExpansionBase.growoutMonths === 6
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary'
                }`}
              >
                {activeExpansionBase.growoutMonths === 6 ? 'Ativo: Ciclo 6m' : 'Adotar Ciclo 6m'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
            {/* 12 Metrics Side-by-Side Table */}
            <div className="lg:col-span-2 w-full overflow-x-auto border border-light-outline-variant rounded-sm">
              <table className="w-full border-collapse text-left min-w-[540px]">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                      Indicador ({cycleComparator.cycle5.horizonMonths} meses)
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-primary">
                      Ciclo 5m
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-cash-blue">
                      Ciclo 6m
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs text-right font-label text-label-sm text-light-on-surface-variant">
                      Delta (5m − 6m)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant text-body-sm tabular-nums">
                  {[
                    {
                      label: 'Ciclos concluídos',
                      v5: fmtNum(cycleComparator.cycle5.totalCyclesCompleted, 0),
                      v6: fmtNum(cycleComparator.cycle6.totalCyclesCompleted, 0),
                      diff: `${cycleComparator.deltas.cyclesDiff >= 0 ? '+' : ''}${fmtNum(cycleComparator.deltas.cyclesDiff, 0)}`,
                      pos: cycleComparator.deltas.cyclesDiff >= 0,
                    },
                    {
                      label: 'Produção total despescada (kg)',
                      v5: `${fmtNum(cycleComparator.cycle5.totalHarvestKg, 0)} kg`,
                      v6: `${fmtNum(cycleComparator.cycle6.totalHarvestKg, 0)} kg`,
                      diff: `${cycleComparator.deltas.harvestKgDiff >= 0 ? '+' : ''}${fmtNum(cycleComparator.deltas.harvestKgDiff, 0)} kg`,
                      pos: cycleComparator.deltas.harvestKgDiff >= 0,
                    },
                    {
                      label: 'Peixes despescados (un)',
                      v5: fmtNum(cycleComparator.cycle5.totalHarvestedFish, 0),
                      v6: fmtNum(cycleComparator.cycle6.totalHarvestedFish, 0),
                      diff: `${cycleComparator.cycle5.totalHarvestedFish - cycleComparator.cycle6.totalHarvestedFish >= 0 ? '+' : ''}${fmtNum(cycleComparator.cycle5.totalHarvestedFish - cycleComparator.cycle6.totalHarvestedFish, 0)}`,
                      pos: cycleComparator.cycle5.totalHarvestedFish >= cycleComparator.cycle6.totalHarvestedFish,
                    },
                    {
                      label: 'Receita bruta acumulada',
                      v5: fmtBRL(cycleComparator.cycle5.totalGrossRevenue),
                      v6: fmtBRL(cycleComparator.cycle6.totalGrossRevenue),
                      diff: `${cycleComparator.deltas.revenueDiff >= 0 ? '+' : ''}${fmtBRL(cycleComparator.deltas.revenueDiff)}`,
                      pos: cycleComparator.deltas.revenueDiff >= 0,
                    },
                    {
                      label: 'OPEX acumulado',
                      v5: fmtBRL(cycleComparator.cycle5.totalOpex),
                      v6: fmtBRL(cycleComparator.cycle6.totalOpex),
                      diff: `${cycleComparator.cycle5.totalOpex - cycleComparator.cycle6.totalOpex >= 0 ? '+' : ''}${fmtBRL(cycleComparator.cycle5.totalOpex - cycleComparator.cycle6.totalOpex)}`,
                      pos: cycleComparator.cycle5.totalOpex <= cycleComparator.cycle6.totalOpex,
                    },
                    {
                      label: 'Resultado operacional (EBIT)',
                      v5: fmtBRL(cycleComparator.cycle5.totalOpResult),
                      v6: fmtBRL(cycleComparator.cycle6.totalOpResult),
                      diff: `${cycleComparator.deltas.opResultDiff >= 0 ? '+' : ''}${fmtBRL(cycleComparator.deltas.opResultDiff)}`,
                      pos: cycleComparator.deltas.opResultDiff >= 0,
                    },
                    {
                      label: 'Resultado líquido acumulado',
                      v5: fmtBRL(cycleComparator.cycle5.totalNetResult),
                      v6: fmtBRL(cycleComparator.cycle6.totalNetResult),
                      diff: `${cycleComparator.deltas.netResultDiff >= 0 ? '+' : ''}${fmtBRL(cycleComparator.deltas.netResultDiff)}`,
                      pos: cycleComparator.deltas.netResultDiff >= 0,
                    },
                    {
                      label: 'CAPEX total (tanques + extras)',
                      v5: fmtBRL(cycleComparator.cycle5.totalCapex),
                      v6: fmtBRL(cycleComparator.cycle6.totalCapex),
                      diff: `${cycleComparator.deltas.capexDiff >= 0 ? '+' : ''}${fmtBRL(cycleComparator.deltas.capexDiff)}`,
                      pos: true,
                    },
                    {
                      label: 'Tanques construídos ao final',
                      v5: `${cycleComparator.cycle5.finalBuiltTanks}`,
                      v6: `${cycleComparator.cycle6.finalBuiltTanks}`,
                      diff: `${cycleComparator.deltas.builtTanksDiff >= 0 ? '+' : ''}${cycleComparator.deltas.builtTanksDiff}`,
                      pos: cycleComparator.deltas.builtTanksDiff >= 0,
                    },
                    {
                      label: 'Caixa final acumulado',
                      v5: fmtBRL(cycleComparator.cycle5.finalCashReserve),
                      v6: fmtBRL(cycleComparator.cycle6.finalCashReserve),
                      diff: `${cycleComparator.deltas.finalCashDiff >= 0 ? '+' : ''}${fmtBRL(cycleComparator.deltas.finalCashDiff)}`,
                      pos: cycleComparator.deltas.finalCashDiff >= 0,
                    },
                    {
                      label: 'Custo médio / kg produzido',
                      v5: fmtBRL(cycleComparator.cycle5.avgCostPerKg),
                      v6: fmtBRL(cycleComparator.cycle6.avgCostPerKg),
                      diff: `${cycleComparator.deltas.costPerKgDiff >= 0 ? '+' : ''}${fmtBRL(cycleComparator.deltas.costPerKgDiff)}`,
                      pos: cycleComparator.deltas.costPerKgDiff <= 0,
                    },
                    {
                      label: 'Break-even acumulado',
                      v5: cycleComparator.cycle5.breakEvenMonth ? `Mês ${cycleComparator.cycle5.breakEvenMonth}` : 'Não atingido',
                      v6: cycleComparator.cycle6.breakEvenMonth ? `Mês ${cycleComparator.cycle6.breakEvenMonth}` : 'Não atingido',
                      diff:
                        cycleComparator.cycle5.breakEvenMonth && cycleComparator.cycle6.breakEvenMonth
                          ? `${cycleComparator.cycle5.breakEvenMonth - cycleComparator.cycle6.breakEvenMonth} m`
                          : '—',
                      pos: true,
                    },
                  ].map((item) => (
                    <tr key={item.label} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-sm py-1.5 font-medium text-light-on-surface">{item.label}</td>
                      <td className="px-gutter-sm py-1.5 text-right font-semibold text-light-primary">{item.v5}</td>
                      <td className="px-gutter-sm py-1.5 text-right font-semibold text-cash-blue">{item.v6}</td>
                      <td className={`px-gutter-sm py-1.5 text-right font-semibold ${item.pos ? 'text-light-primary' : 'text-coral-alert'}`}>
                        {item.diff}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Análise de Lacunas M7–M18 + Dual-Curve SVG */}
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded-sm bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface">
                  Análise de Lacunas M7–M18 (continuidade)
                </span>
                <div className="flex justify-between text-body-sm tabular-nums">
                  <span className="text-light-on-surface-variant">Meses sem despesca (M7+, Ciclo 5m):</span>
                  <strong className={cycleComparator.cycle5.zeroHarvestMonthsAfterM7 === 0 ? 'text-light-primary' : 'text-warning-amber'}>
                    {cycleComparator.cycle5.zeroHarvestMonthsAfterM7}
                  </strong>
                </div>
                <div className="flex justify-between text-body-sm tabular-nums">
                  <span className="text-light-on-surface-variant">Meses sem despesca (M7+, Ciclo 6m):</span>
                  <strong className={cycleComparator.cycle6.zeroHarvestMonthsAfterM7 === 0 ? 'text-light-primary' : 'text-warning-amber'}>
                    {cycleComparator.cycle6.zeroHarvestMonthsAfterM7}
                  </strong>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant pt-1">
                  Com repovoamento no dia seguinte e ciclo pós-repovoamento de 5 meses, T01–T02 voltam a despescar em M12 (zero meses sem despesca entre M7 e M18). Com 6 meses, o repovoamento de M7 despesca apenas em M13, criando lacuna natural no Mês 12.
                </p>
              </div>

              <div className="rounded-sm bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Produção acumulada (t): 5m vs 6m
                  </span>
                  <div className="flex items-center gap-gutter-sm font-label text-label-sm">
                    <span className="text-light-primary">● 5m</span>
                    <span className="text-cash-blue">● 6m</span>
                  </div>
                </div>
                {(() => {
                  let acc5 = 0;
                  let acc6 = 0;
                  const pts5 = cycleComparator.cycle5.rows.map((r) => {
                    acc5 += r.harvestKg / 1000;
                    return { m: r.month, v: acc5 };
                  });
                  const pts6 = cycleComparator.cycle6.rows.map((r) => {
                    acc6 += r.harvestKg / 1000;
                    return { m: r.month, v: acc6 };
                  });
                  const maxV = Math.max(acc5, acc6, 1);
                  const toPoly = (arr: Array<{ m: number; v: number }>) =>
                    arr
                      .map((p, idx) => {
                        const x = 34 + (idx / Math.max(1, arr.length - 1)) * 284;
                        const y = 148 - (p.v / maxV) * 124;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ');
                  return (
                    <svg
                      viewBox="0 0 330 172"
                      className="w-full h-auto"
                      role="img"
                      aria-label="Comparativo de produção acumulada entre ciclos de 5 e 6 meses"
                    >
                      <line x1="34" y1="20" x2="34" y2="148" stroke="#E1E3E0" />
                      <line x1="34" y1="148" x2="318" y2="148" stroke="#E1E3E0" />
                      <polyline fill="none" stroke="#4A89B8" strokeWidth="2.2" points={toPoly(pts6)} />
                      <polyline fill="none" stroke="#0E5647" strokeWidth="2.5" points={toPoly(pts5)} />
                      <text x="34" y="164" fontSize="10" fill="#6F7975">M1</text>
                      <text x="318" y="164" textAnchor="end" fontSize="10" fill="#6F7975">
                        M{cycleComparator.cycle5.horizonMonths}: {fmtNum(acc5, 0)}t / {fmtNum(acc6, 0)}t
                      </text>
                      <text x="30" y="26" textAnchor="end" fontSize="10" fill="#6F7975">
                        {fmtNum(maxV, 0)}t
                      </text>
                    </svg>
                  );
                })()}
              </div>
            </div>
          </div>
        </section>

        {/* Cenários 72 Meses — Conservador vs. Base vs. Otimista (§12) */}
        <section
          aria-label="Cenários 72 meses Conservador, Base e Otimista"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Simulação Comparativa 72 Meses — Conservador vs. Base vs. Otimista
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Projeção integral de 72 meses sem alterar as premissas ativas do Simulador Principal (ciclo ativo pós-repovoamento, aportes M1+ e expansão M12+).
              </p>
            </div>
            <span className="font-label text-label-sm text-light-primary whitespace-nowrap">
              Base ativa preservada • Leitura isolada
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            {presetScenarios72m.map((p) => {
              const isSel = p.key === selectedPresetKey;
              return (
                <article
                  key={p.key}
                  onClick={() => setSelectedPresetKey(p.key)}
                  className={`rounded-md border p-gutter-md flex flex-col justify-between gap-gutter-sm cursor-pointer transition-colors duration-state-change ${
                    isSel
                      ? 'border-light-primary bg-light-surface-container-low ring-1 ring-light-primary'
                      : 'border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
                    <div>
                      <h3 className="font-title text-title-md text-light-on-surface">
                        {p.label}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {p.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 text-body-sm tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">Tanques finais (M72):</span>
                      <span className="font-semibold text-light-primary">
                        {p.finalBuiltTanks} construídos · {p.finalPopulatedTanks} povoados
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">Produção acum. (72m):</span>
                      <span className="font-semibold">{fmtNum(p.totalHarvestKg, 0)} kg</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">Aportes acumulados:</span>
                      <span>{fmtBRL(p.totalAportes)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">Receita acumulada:</span>
                      <span className="font-semibold">{fmtBRL(p.totalRevenue)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">OPEX acumulado:</span>
                      <span>{fmtBRL(p.totalOpex)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">Resultado op. acum.:</span>
                      <span className={p.totalOpResult >= 0 ? 'font-semibold text-light-primary' : 'font-semibold text-coral-alert'}>
                        {fmtBRL(p.totalOpResult)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">Investimentos (CAPEX):</span>
                      <span className="text-warning-amber">{fmtBRL(p.totalInvestments)}</span>
                    </div>
                  </div>

                  <div className="pt-gutter-xs border-t border-light-outline-variant flex items-center justify-between tabular-nums">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Caixa final (M72)
                    </span>
                    <span className={`font-headline text-title-md ${p.finalCash >= 0 ? 'text-cash-blue' : 'text-coral-alert'}`}>
                      {fmtBRL(p.finalCash)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4 Cards Comparativos */}
        <section
          aria-label="Cards comparativos de estratégias"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
        >
          {all.map((c) => {
            const isSel = c.type === inputs.selected;
            const impl =
              c.type === 'base'
                ? 'Mês 1'
                : c.type === 'factory'
                  ? c.factoryMonth
                    ? `Mês ${c.factoryMonth}`
                    : 'Aguardando caixa'
                  : c.type === 'solar'
                    ? c.solarMonth
                      ? `Mês ${c.solarMonth}`
                      : 'Aguardando caixa'
                    : c.factoryMonth || c.solarMonth
                      ? `M${c.factoryMonth || '-'} / M${c.solarMonth || '-'}`
                      : 'Aguardando caixa';

            return (
              <article
                key={c.type}
                onClick={() => setInputs((prev) => ({ ...prev, selected: c.type }))}
                className={`h-full bg-light-surface-container-lowest border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm cursor-pointer transition-colors duration-state-change ${
                  isSel
                    ? 'border-light-primary ring-1 ring-light-primary'
                    : 'border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <header className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                  <div>
                    <span className="font-label text-label-sm text-light-primary">
                      {c.title}
                    </span>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {c.sub}
                    </p>
                  </div>
                  <span className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low font-label text-label-sm tabular-nums whitespace-nowrap shrink-0">
                    {fmtBRL(c.capex)}
                  </span>
                </header>

                <div className="flex flex-col gap-gutter-xs text-body-sm">
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">Custo/kg peixe:</span>
                    <span className="font-semibold tabular-nums">
                      R$ {fmtDec(c.costPerKgFish)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">Margem oper.:</span>
                    <span className="font-semibold tabular-nums">
                      {c.netMarginPct !== null
                        ? `${fmtDec(c.netMarginPct)}%`
                        : 'Configurar OPEX'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">Economia/mês:</span>
                    <span className="font-semibold text-light-primary tabular-nums">
                      {fmtBRL(c.avgMonthlySaving)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">Implantação:</span>
                    <span className="font-semibold">{impl}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">Payback:</span>
                    <span className="font-semibold tabular-nums">
                      {c.paybackMonths ? `${c.paybackMonths} meses` : '—'}
                    </span>
                  </div>
                </div>

                <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Caixa final ({inputs.horizon}m)
                  </span>
                  <span className="font-headline text-title-md text-cash-blue tabular-nums">
                    {fmtBRL(c.finalCash)}
                  </span>
                </footer>
              </article>
            );
          })}
        </section>

        {/* Estratégia de Reinvestimento + Análise Automática */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
          <section className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Estratégia de Reinvestimento
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  A compra só ocorre quando a reserva comporta o CAPEX preservando o capital de giro mínimo.
                </p>
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm border border-light-outline-variant whitespace-nowrap">
                Regra de caixa ativa
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Reserva mínima de segurança (R$)
                </span>
                <input
                  type="number"
                  step={25000}
                  value={inputs.minSafety}
                  onChange={(e) => updateNum('minSafety', e.target.value, 0)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Gatilho Fábrica (R$ em caixa)
                </span>
                <input
                  type="number"
                  step={50000}
                  value={inputs.trigFactory}
                  onChange={(e) => updateNum('trigFactory', e.target.value, 0)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Gatilho Solar (R$ em caixa)
                </span>
                <input
                  type="number"
                  step={50000}
                  value={inputs.trigSolar}
                  onChange={(e) => updateNum('trigSolar', e.target.value, 0)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Ordem de prioridade
                </span>
                <select
                  value={inputs.priority}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      priority: e.target.value as PriorityOrder,
                    }))
                  }
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm"
                >
                  <option value="factory-first">1º Fábrica de Ração → 2º Solar</option>
                  <option value="solar-first">1º Solar Grid-Tie → 2º Fábrica</option>
                </select>
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Modo de aquisição
                </span>
                <select
                  value={inputs.acqMode}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      acqMode: e.target.value as AcqMode,
                    }))
                  }
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm"
                >
                  <option value="sequential">Sequencial (preserva giro)</option>
                  <option value="simultaneous">Simultânea (quando comportar)</option>
                </select>
              </label>
              <div className="flex flex-col gap-gutter-xs justify-center rounded bg-light-surface-container-low px-gutter-md py-gutter-sm border border-light-outline-variant">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Reserva disponível p/ investimento (M{inputs.horizon} Base)
                </span>
                <span className="font-headline text-headline-sm text-cash-blue tabular-nums">
                  {fmtBRL(Math.max(0, resBase.finalCash - inputs.minSafety))}
                </span>
              </div>
            </div>

            {/* Impacto da Compra (6 indicadores) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              {[
                { k: 'Reserva antes da compra', v: fmtBRL(beforeCash) },
                { k: 'Valor investido', v: fmtBRL(investedVal) },
                { k: 'Reserva após a compra', v: fmtBRL(afterCash) },
                {
                  k: 'Mês da aquisição',
                  v: firstBuyMonth ? `Mês ${firstBuyMonth}` : 'Não ativado',
                },
                {
                  k: 'Impacto no fluxo',
                  v: fmtBRL(resBoth.finalCash - resBase.finalCash),
                },
                { k: 'Economia acumulada', v: fmtBRL(accSaving) },
              ].map((item) => (
                <div
                  key={item.k}
                  className="rounded bg-light-surface-container-low p-gutter-sm border border-light-outline-variant flex flex-col gap-gutter-xs"
                >
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {item.k}
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface tabular-nums">
                    {item.v}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Recomendação Financeira */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Recomendação Financeira
              </h2>
              <span className="material-symbols-outlined text-light-primary text-headline-md" aria-hidden="true">
                analytics
              </span>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              {recommendations.map((r, i) => {
                const cls =
                  r.type === 'ok'
                    ? 'bg-positive-container text-on-positive-container'
                    : r.type === 'err'
                      ? 'bg-coral-container text-on-coral-container'
                      : 'bg-warning-container text-on-warning-container';
                const icon =
                  r.type === 'ok'
                    ? 'check_circle'
                    : r.type === 'err'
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
                    <span className="font-body text-body-sm">{r.text}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Configuração dos Investimentos (Painel Editável) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
          {/* Fábrica de Ração */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Configuração: Fábrica de Ração
                </h2>
                <p className="font-body text-body-sm text-light-outline">
                  Campos marcados são estimativas editáveis.
                </p>
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap">
                Estimativa editável
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  CAPEX (R$)
                </span>
                <input
                  type="number"
                  step={10000}
                  value={inputs.fCapex}
                  onChange={(e) => updateNum('fCapex', e.target.value, 650000)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Capacidade (kg/mês)
                </span>
                <input
                  type="number"
                  step={5000}
                  value={inputs.fCapKg}
                  onChange={(e) => updateNum('fCapKg', e.target.value, 120000)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Matéria-prima (R$/kg)
                </span>
                <input
                  type="number"
                  step={0.05}
                  value={inputs.fRaw}
                  onChange={(e) => updateNum('fRaw', e.target.value, 2.35)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Industrial (R$/kg)
                </span>
                <input
                  type="number"
                  step={0.05}
                  value={inputs.fInd}
                  onChange={(e) => updateNum('fInd', e.target.value, 0.3)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Mão de obra (R$/mês)
                </span>
                <input
                  type="number"
                  step={500}
                  value={inputs.fLabor}
                  onChange={(e) => updateNum('fLabor', e.target.value, 12000)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Energia (kWh/mês)
                </span>
                <input
                  type="number"
                  step={500}
                  value={inputs.fEnergyKwh}
                  onChange={(e) => updateNum('fEnergyKwh', e.target.value, 8500)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Manutenção (R$/mês)
                </span>
                <input
                  type="number"
                  step={500}
                  value={inputs.fMaint}
                  onChange={(e) => updateNum('fMaint', e.target.value, 3500)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <div className="flex flex-col gap-gutter-xs justify-center rounded bg-positive-container px-gutter-sm py-gutter-xs">
                <span className="font-label text-label-sm text-on-positive-container">
                  Economia proj./kg
                </span>
                <span className="font-headline text-title-md text-on-positive-container tabular-nums">
                  R$ {fmtDec(factorySavingPerKg)}
                </span>
              </div>
            </div>
          </div>

          {/* Energia Solar */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Configuração: Energia Solar Grid-Tie
                </h2>
                <p className="font-body text-body-sm text-light-outline">
                  Parâmetros energéticos editáveis para cálculo real de economia.
                </p>
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap">
                Estimativa editável
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  CAPEX (R$)
                </span>
                <input
                  type="number"
                  step={10000}
                  value={inputs.sCapex}
                  onChange={(e) => updateNum('sCapex', e.target.value, 780000)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Potência (kWp)
                </span>
                <input
                  type="number"
                  step={10}
                  value={inputs.sKwp}
                  onChange={(e) => updateNum('sKwp', e.target.value, 220)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Geração (kWh/mês)
                </span>
                <input
                  type="number"
                  step={1000}
                  value={inputs.sGen}
                  onChange={(e) => updateNum('sGen', e.target.value, 28500)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Consumo RAS (kWh/mês)
                </span>
                <input
                  type="number"
                  step={1000}
                  value={inputs.sCons}
                  onChange={(e) => updateNum('sCons', e.target.value, 32000)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Tarifa (R$/kWh)
                </span>
                <input
                  type="number"
                  step={0.05}
                  value={inputs.sTariff}
                  onChange={(e) => updateNum('sTariff', e.target.value, 0.82)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Compensação (%)
                </span>
                <input
                  type="number"
                  step={5}
                  min={0}
                  max={100}
                  value={inputs.sComp}
                  onChange={(e) => updateNum('sComp', e.target.value, 85)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Manutenção (R$/mês)
                </span>
                <input
                  type="number"
                  step={200}
                  value={inputs.sMaint}
                  onChange={(e) => updateNum('sMaint', e.target.value, 1400)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
                />
              </label>
              <div className="flex flex-col gap-gutter-xs justify-center rounded bg-positive-container px-gutter-sm py-gutter-xs">
                <span className="font-label text-label-sm text-on-positive-container">
                  Economia líq./mês
                </span>
                <span className="font-headline text-title-md text-on-positive-container tabular-nums">
                  {fmtBRL(solarNetSaving)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Gráficos Comparativos */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
          {/* Gráfico A */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-on-surface">
              Gráfico A — Custo por kg produzido
            </h3>
            <p className="font-body text-body-sm text-light-outline">
              Comparação de custo total por kg (ração + energia).
            </p>
            <svg viewBox="0 0 360 220" className="w-full h-auto" role="img" aria-label="Gráfico A de custo por kg produzido">
              {all.map((c, i) => {
                const x = 35 + i * 82;
                const h = (c.costPerKgFish / maxCost) * 140;
                const y = 175 - h;
                return (
                  <g key={c.type}>
                    <rect x={x} y={y} width={46} height={h} rx="4" fill={c.color} />
                    <text
                      x={x + 23}
                      y={y - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#191C1B"
                      fontFamily="Instrument Sans"
                    >
                      R$ {fmtDec(c.costPerKgFish)}
                    </text>
                    <text
                      x={x + 23}
                      y={196}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#6F7975"
                      fontFamily="Instrument Sans"
                    >
                      {c.shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Gráfico B */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-start justify-between gap-gutter-xs">
              <div>
                <h3 className="font-title text-title-md text-light-on-surface">
                  Gráfico B — Fluxo de caixa acumulado
                </h3>
                <p className="font-body text-body-sm text-light-outline">
                  Evolução da reserva financeira ao longo do horizonte.
                </p>
              </div>
              <div className="flex flex-wrap gap-gutter-sm text-label-sm font-label">
                {all.map((c) => (
                  <span key={c.type} className="inline-flex items-center gap-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: c.color }}
                    />
                    {c.shortLabel}
                  </span>
                ))}
              </div>
            </div>
            <svg
              viewBox="0 0 360 220"
              className="w-full h-auto select-none cursor-crosshair"
              role="img"
              aria-label="Gráfico B de fluxo de caixa acumulado"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0 || resBase.series.length === 0) return;
                const svgX = ((e.clientX - rect.left) / rect.width) * 360;
                const ratio = Math.max(0, Math.min(1, (svgX - 42) / 300));
                const idx = Math.round(ratio * (resBase.series.length - 1));
                const targetMonth = resBase.series[idx]?.month ?? null;
                if (targetMonth !== hoveredMonth) {
                  setHoveredMonth(targetMonth);
                }
              }}
              onMouseLeave={() => setHoveredMonth(null)}
            >
              <line x1="42" y1="20" x2="42" y2="180" stroke="#E1E3E0" />
              <line x1="42" y1="180" x2="345" y2="180" stroke="#E1E3E0" />
              {all.map((c) => {
                const pts = c.series
                  .map((s, idx) => {
                    const px = 42 + (idx / Math.max(1, c.series.length - 1)) * 300;
                    const py = 180 - ((s.cash - minC) / rangeC) * 155;
                    return `${px.toFixed(1)},${py.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polyline
                    key={c.type}
                    fill="none"
                    stroke={c.color}
                    strokeWidth={c.type === inputs.selected ? '2.8' : '1.8'}
                    strokeOpacity={c.type === inputs.selected ? 1 : 0.75}
                    points={pts}
                  />
                );
              })}
              {/* Hover month marker */}
              {hoveredMonth !== null && (() => {
                const idx = hoveredMonth - 1;
                const px = 42 + (idx / Math.max(1, inputs.horizon - 1)) * 300;
                return (
                  <line
                    x1={px}
                    y1={20}
                    x2={px}
                    y2={180}
                    stroke="#BFC9C4"
                    strokeDasharray="3 2"
                  />
                );
              })()}
              <text x="42" y="196" fontSize="10" fill="#6F7975">
                M1
              </text>
              <text x="342" y="196" textAnchor="end" fontSize="10" fill="#6F7975">
                {hoveredMonth
                  ? `M${hoveredMonth}: ${fmtBRL(
                      all
                        .find((c) => c.type === inputs.selected)
                        ?.series.find((s) => s.month === hoveredMonth)?.cash || 0
                    )}`
                  : `M${inputs.horizon}`}
              </text>
            </svg>
          </div>

          {/* Gráfico C */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-on-surface">
              Gráfico C — Payback dos investimentos
            </h3>
            <p className="font-body text-body-sm text-light-outline">
              Meses necessários para recuperar o CAPEX após implantação.
            </p>
            <svg viewBox="0 0 360 220" className="w-full h-auto" role="img" aria-label="Gráfico C de payback dos investimentos">
              {pbItems.map((c, i) => {
                const y = 30 + i * 52;
                const val = c.paybackMonths || inputs.horizon;
                const w = (val / maxPb) * 200;
                const label =
                  c.type === 'factory'
                    ? 'Fábrica'
                    : c.type === 'solar'
                      ? 'Solar'
                      : 'Combinado';
                return (
                  <g key={c.type}>
                    <text
                      x={10}
                      y={y + 16}
                      fontSize="11"
                      fontWeight="600"
                      fill="#191C1B"
                      fontFamily="Instrument Sans"
                    >
                      {label}
                    </text>
                    <rect x={85} y={y} width={w} height={24} rx="4" fill={c.color} />
                    <text
                      x={92 + w}
                      y={y + 16}
                      fontSize="11"
                      fill="#3F4945"
                      fontFamily="Instrument Sans"
                    >
                      {c.paybackMonths ? `${c.paybackMonths} m` : 'N/A'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Tabela Comparativa */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Tabela Comparativa de Estratégias
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Distinção explícita entre margem após ração e margem líquida estimada (requer configuração de OPEX administrativo e tributos).
              </p>
            </div>
            <label className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                OPEX geral + tributos sobre receita (%):
              </span>
              <input
                type="number"
                min={0}
                max={40}
                step={1}
                value={inputs.taxOpexPct}
                onChange={(e) => updateNum('taxOpexPct', e.target.value, 0)}
                className="w-20 text-right rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-sm tabular-nums"
              />
            </label>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[920px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                    Cenário
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    CAPEX
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Ração/kg
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Custo total/kg
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Margem líq. est.
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Receita acum.
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Fluxo acum.
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Payback
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">
                    Reserva final
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {all.map((c) => {
                  const isSel = c.type === inputs.selected;
                  return (
                    <tr
                      key={c.type}
                      onClick={() => setInputs((prev) => ({ ...prev, selected: c.type }))}
                      className={
                        isSel
                          ? 'bg-positive-container cursor-pointer'
                          : 'hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change'
                      }
                    >
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm font-semibold text-light-on-surface">
                        {c.title}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {fmtBRL(c.capex)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        R$ {fmtDec(c.avgFeedPerKg)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums font-semibold">
                        R$ {fmtDec(c.costPerKgFish)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {c.netMarginPct !== null
                          ? `${fmtDec(c.netMarginPct)}%`
                          : 'Configurar OPEX'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {fmtBRL(c.totalRev)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums text-light-primary font-semibold">
                        {fmtBRL(c.totalCashFlow)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums">
                        {c.paybackMonths ? `${c.paybackMonths} m` : '—'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-body text-body-sm tabular-nums font-semibold text-cash-blue">
                        {fmtBRL(c.finalCash)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};
