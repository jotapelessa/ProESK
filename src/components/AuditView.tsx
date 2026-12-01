import React, { useMemo, useState } from 'react';
import { buildSimulationJson, buildSimulationXml } from '../lib/export';
import {
  BREAK_EVEN_LABELS,
  FinancialProjection,
  getFinancialProjection,
} from '../lib/financialService';
import { fmtBRL, fmtDec, fmtNum } from '../lib/format';
import {
  BreakEvenDefinition,
  ExpansionState,
  runPreAuditBaselineReference,
} from '../lib/simulation';
import { ActiveTab, AppHeader } from './AppHeader';

interface AuditViewProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  state: ExpansionState;
  onSelectMonth: (month: number) => void;
  projection?: FinancialProjection;
}

const QUICK_MONTHS = [1, 5, 6, 10, 11, 12, 17, 18, 24, 36, 60, 72] as const;

export const AuditView: React.FC<AuditViewProps> = ({
  activeTab,
  onTabChange,
  state,
  onSelectMonth,
  projection,
}) => {
  const [alertFilter, setAlertFilter] = useState<'all' | 'critical' | 'warning' | 'pending'>('all');
  const [eventTankFilter, setEventTankFilter] = useState<string>('all');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const activeProj = useMemo(
    () => projection ?? getFinancialProjection(state),
    [projection, state]
  );
  const { rows, constrainedMonths, tanksHistory, events, summary, currentSnapshot, baselineSnapshot } =
    activeProj;

  const baselineRows = useMemo(
    () => runPreAuditBaselineReference(state.horizon),
    [state.horizon]
  );

  const effectiveMonth = Math.min(Math.max(1, state.selectedMonth), state.horizon);
  const row = rows[effectiveMonth - 1] || rows[rows.length - 1];
  const baseRow = baselineRows[effectiveMonth - 1] || baselineRows[baselineRows.length - 1];

  const monthEvents = useMemo(() => {
    const list = events.filter((e) => e.month === effectiveMonth);
    if (eventTankFilter === 'all') return list;
    return list.filter((e) => e.tankId === eventTankFilter);
  }, [events, effectiveMonth, eventTankFilter]);

  const monthEventTankOptions = useMemo(() => {
    const ids = Array.from(
      new Set(events.filter((e) => e.month === effectiveMonth).map((e) => e.tankId))
    );
    return ids.sort();
  }, [events, effectiveMonth]);

  const uniqueEventIdsCount = useMemo(
    () => new Set(events.map((e) => e.id)).size,
    [events]
  );

  // Full-horizon alert inventory
  const allAlerts = useMemo(() => {
    return rows.flatMap((r) => r.auditAlerts);
  }, [rows]);

  const criticalCount = allAlerts.filter((a) => a.severity === 'critical').length;
  const warningCount = allAlerts.filter((a) => a.severity === 'warning').length;
  const pendingCount = allAlerts.filter((a) => a.severity === 'pending').length;

  const filteredHorizonAlerts = useMemo(() => {
    const base =
      alertFilter === 'all'
        ? allAlerts
        : allAlerts.filter((a) => a.severity === alertFilter);
    return base;
  }, [allAlerts, alertFilter]);

  const handleExportAudit = (format: 'json' | 'xml') => {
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
    a.download = `aquascale_auditoria_${state.horizon}m.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedbackMsg(
      `Auditoria completa (${format.toUpperCase()}) com ${rows.length} meses baixada e copiada para a área de transferência.`
    );
  };

  if (!row) {
    return null;
  }

  const totalImpliedFca =
    row.cohorts.reduce((s, c) => s + c.biomassGainKg, 0) > 0
      ? row.feedKg / row.cohorts.reduce((s, c) => s + c.biomassGainKg, 0)
      : 0;

  const expRowsTotal = row.expenseAudit.reduce((s, e) => s + e.amount, 0);
  const reconciledOpexTotal =
    row.opexBreakdown.feed +
    row.opexBreakdown.energy +
    row.opexBreakdown.fingerlings +
    expRowsTotal;

  const totalDeltaBiomassBalance =
    row.initialBiomassKg -
    row.mortalityBiomassKg +
    row.biomassGrowthKg +
    row.restockedBiomassKg -
    row.harvestKg -
    row.liveBiomassKg;

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeTab={activeTab}
        onTabChange={onTabChange}
        title="Auditoria da Simulação"
        subtitle="Rastreabilidade técnica mês a mês de produção, arraçoamento, energia, Central de Custos, impostos, reservas e inconsistências."
        topRightContent={
          <>
            <div className="flex items-center gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-sm py-1">
              <button
                type="button"
                onClick={() => onSelectMonth(Math.max(1, effectiveMonth - 1))}
                disabled={effectiveMonth <= 1}
                aria-label="Mês anterior"
                className="p-1 rounded-xs hover:bg-light-surface-container disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  chevron_left
                </span>
              </button>
              <label htmlFor="audit-month-input" className="font-label text-label-md text-light-on-surface whitespace-nowrap">
                Mês:
              </label>
              <input
                id="audit-month-input"
                type="number"
                min={1}
                max={state.horizon}
                value={effectiveMonth}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) {
                    onSelectMonth(Math.min(state.horizon, Math.max(1, v)));
                  }
                }}
                className="w-14 text-right rounded-xs border border-light-outline-variant bg-light-surface-container-lowest px-1.5 py-0.5 font-body text-body-sm tabular-nums"
              />
              <span className="font-body text-body-sm text-light-outline tabular-nums">
                / {state.horizon}
              </span>
              <button
                type="button"
                onClick={() => onSelectMonth(Math.min(state.horizon, effectiveMonth + 1))}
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
              onClick={() => handleExportAudit('json')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                data_object
              </span>
              <span className="font-label text-label-md">Exportar JSON</span>
            </button>

            <button
              type="button"
              onClick={() => handleExportAudit('xml')}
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
              Atalhos:
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {QUICK_MONTHS.filter((m) => m <= state.horizon).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectMonth(m)}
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

        {/* Active Modeling Context Strip (unboxed clean metadata) */}
        <section
          aria-label="Premissas ativas da auditoria"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
        >
          <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
            <span>
              Despesca:{' '}
              <strong className="text-light-on-surface">
                {state.harvestMethod === 'live_biomass'
                  ? `Método A (${state.harvestRatePct}% da biomassa viva)`
                  : `Método B (${state.harvestRatePct}% da capacidade programada, limitado à biomassa)`}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Reposição contínua:{' '}
              <strong className="text-light-on-surface">
                {state.continuousRestocking ? 'Ativa (c/ custo de alevino)' : 'Desativada'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Ração:{' '}
              <strong className="text-light-on-surface">
                {state.feedMethod === 'feeding_rate' ? 'Taxa alimentar (%/dia)' : 'Crescimento × FCA'}
                {state.usePhaseFeedPrice ? ' · Preço por fase' : ` · ${fmtBRL(state.feedCost)}/kg`}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Tributos:{' '}
              <strong className="text-light-on-surface">
                {state.taxConfig.configured
                  ? `${state.taxConfig.regimeName} (${fmtNum(state.taxConfig.ratePct, 1)}%)`
                  : 'Pendente'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-gutter-md font-label text-label-sm tabular-nums">
            <span className={criticalCount > 0 ? 'text-coral-alert' : 'text-light-primary'}>
              {criticalCount} erro(s) crítico(s) no horizonte
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-warning-amber">{warningCount} advertência(s)</span>
            <span aria-hidden="true">·</span>
            <span className="text-light-on-surface-variant">{pendingCount} pendência(s)</span>
          </div>
        </section>

        {/* PAINEL A — PRODUÇÃO E BALANÇO DE MASSA */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel A — Produção, Estoque Vivo e Conservação de Biomassa (Mês {row.month})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Balanço de massa fechado: Final = Inicial − Mortalidade + Crescimento + Reposição − Despesca (desvio: {fmtNum(totalDeltaBiomassBalance, 3)} kg).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md font-body text-body-sm text-light-on-surface-variant tabular-nums">
              <span>Construídos: <strong className="text-light-on-surface">{row.builtTanks}</strong></span>
              <span>Disponíveis: <strong className="text-light-on-surface">{row.availableTanks}</strong></span>
              <span>Povoados: <strong className="text-light-primary">{row.populatedTanks}</strong></span>
              <span>Prontos p/ despesca: <strong className="text-light-primary">{row.readyForHarvestTanksCount}</strong></span>
              <span>Despescados: <strong className="text-cash-blue">{row.harvestedTanksCount}</strong></span>
              <span>Em obra: <strong className="text-warning-amber">{row.tanksInConstruction}</strong></span>
              <span>Preparo sanitário: <strong className="text-cash-blue">{row.tanksInSanitaryPrep}</strong></span>
              <span>Meta despesca: <strong className="text-light-on-surface">{fmtNum(row.plannedHarvestKg, 0)} kg</strong></span>
              {row.harvestDeficitKg > 0 && (
                <span>Déficit: <strong className="text-coral-alert">{fmtNum(row.harvestDeficitKg, 0)} kg</strong></span>
              )}
              <span>Reposição: <strong className="text-cash-blue">{fmtNum(row.actualRestockedFingerlings)} / {fmtNum(row.neededRestockFingerlings)} un</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-gutter-sm px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant">
            {[
              { k: 'Biomassa inicial', v: `${fmtNum(row.initialBiomassKg, 1)} kg` },
              { k: '(-) Mortalidade', v: `${fmtNum(row.mortalityBiomassKg, 1)} kg` },
              { k: '(+) Crescimento', v: `${fmtNum(row.biomassGrowthKg, 1)} kg` },
              { k: '(+) Reposição', v: `${fmtNum(row.restockedBiomassKg, 1)} kg` },
              { k: '(=) Pré-despesca', v: `${fmtNum(row.preHarvestBiomassKg, 1)} kg` },
              { k: '(-) Despesca', v: `${fmtNum(row.harvestKg, 1)} kg` },
              { k: '(=) Biomassa final', v: `${fmtNum(row.liveBiomassKg, 1)} kg` },
            ].map((item) => (
              <div key={item.k} className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant">{item.k}</span>
                <span className="font-headline text-title-md text-light-on-surface tabular-nums">{item.v}</span>
              </div>
            ))}
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[1180px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  {[
                    'Coorte',
                    'Tq',
                    'Idade',
                    'Peixes in.',
                    'Mort. (un)',
                    'Desp. (un)',
                    'Repos. (un)',
                    'Peixes fin.',
                    'Peso (g)',
                    'Biom. in. (kg)',
                    'Cresc. (kg)',
                    'Pré-desp. (kg)',
                    'Despesca (kg)',
                    'Biom. fin. (kg)',
                    'Receita (R$)',
                  ].map((col, idx) => (
                    <th
                      key={col}
                      scope="col"
                      className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                        idx === 0 ? 'text-left' : 'text-right'
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {row.cohorts.map((c) => (
                  <tr key={c.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm whitespace-nowrap">
                      <span className="font-semibold text-light-on-surface">{c.batchCode}</span>{' '}
                      <span className="text-light-on-surface-variant">
                        · {c.originTankLabel} (M{c.stockingMonth}
                        {c.isReplacementBatch ? `, Rep. C${c.cycleNumber}` : ''})
                      </span>
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{c.tankCount}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{c.age}m</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{fmtNum(c.initialFish)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums text-coral-alert">{fmtNum(c.mortalityFish)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{fmtNum(c.harvestedFish)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums text-cash-blue">{fmtNum(c.restockedFish)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">{fmtNum(c.aliveFishTotal)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{fmtNum(c.avgWeightG, 1)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{fmtNum(c.initialBiomassKg, 1)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums text-light-primary">{fmtNum(c.biomassGainKg, 1)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{fmtNum(c.preHarvestBiomassKg, 1)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold text-light-primary">
                      {fmtNum(c.harvestKg, 1)} ({c.harvestPct}%)
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">{fmtNum(c.totalBiomassKg, 1)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">{fmtBRL(c.harvestRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* PAINEL B — ALIMENTAÇÃO */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel B — Alimentação Biológica e Arraçoamento (Mês {row.month})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {state.feedingDaysPerMonth} dias de manejo · Temperatura {state.temperatureC}°C ({state.useTemperatureFactor ? 'ajuste térmico ativo' : 'fator 1,00'}) · Tanques vazios com consumo 0 kg.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md font-body text-body-sm tabular-nums">
              <span>Ração total: <strong>{fmtNum(row.feedKg, 1)} kg</strong></span>
              <span>Custo total: <strong className="text-warning-amber">{fmtBRL(row.feedCost)}</strong></span>
              <span>FCA médio implícito: <strong>{fmtDec(totalImpliedFca)}</strong></span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[980px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  {[
                    'Coorte',
                    'Fase / Tipo de ração',
                    'Biomassa base (kg)',
                    'Taxa (%/dia)',
                    'Ração diária (kg)',
                    'Ração mensal (kg)',
                    'FCA fase',
                    'FCA implícito',
                    'Preço (R$/kg)',
                    'Custo mensal (R$)',
                  ].map((col, idx) => (
                    <th
                      key={col}
                      scope="col"
                      className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                        idx <= 1 ? 'text-left' : 'text-right'
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {row.cohorts.map((c) => (
                  <tr key={c.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm font-semibold whitespace-nowrap">
                      {c.batchCode} · {c.originTankLabel} ({c.age}m)
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface-variant">
                      {c.feedType}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                      {fmtNum(c.initialBiomassKg, 1)}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                      {fmtNum(c.dailyRatePctUsed, 2)}%
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                      {fmtNum(c.dailyFeedKg, 1)}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">
                      {fmtNum(c.feedKg, 1)}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                      {fmtDec(c.fcaUsed)}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                      {fmtDec(c.impliedFca)}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">
                      {fmtBRL(c.feedPriceUsed)}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">
                      {fmtBRL(c.feedCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* PAINEL C — ENERGIA ELÉTRICA */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel C — Energia Elétrica por Equipamento ({row.energyBreakdown.items.length} equipamentos)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Equipamentos compartilhados (shared) nunca são multiplicados pelo nº de tanques; itens por setor/tanque escalam conforme ativação real.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md font-body text-body-sm tabular-nums">
              <span>Base comp.: <strong>{fmtNum(row.energyBreakdown.sharedKwh, 1)} kWh</strong></span>
              <span>Setores: <strong>{fmtNum(row.energyBreakdown.sectorKwh, 1)} kWh</strong></span>
              <span>Por tanque: <strong>{fmtNum(row.energyBreakdown.tankKwh, 1)} kWh</strong></span>
              <span>Total: <strong className="text-cash-blue">{fmtNum(row.energyKwh, 1)} kWh ({fmtBRL(row.energyCost)})</strong></span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[1040px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  {[
                    'Equipamento',
                    'Setor',
                    'Operação',
                    'Escopo',
                    'kW',
                    'Qtd base',
                    'Qtd ativa',
                    'h/dia',
                    'dias',
                    'Util.',
                    'kWh/mês',
                    'Tarifa',
                    'Custo (R$)',
                    'Status',
                  ].map((col, idx) => (
                    <th
                      key={col}
                      scope="col"
                      className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                        idx <= 3 ? 'text-left' : idx === 13 ? 'text-center' : 'text-right'
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {row.energyBreakdown.items.map((eq) => (
                  <tr key={eq.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm font-semibold">{eq.name}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface-variant">{eq.sector}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface-variant">{eq.operationType}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">
                      {eq.scope === 'shared' ? 'Compartilhado' : eq.scope === 'per_sector' ? 'Por setor' : 'Por tanque'}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{fmtDec(eq.powerKw)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{eq.baseQuantity}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">{eq.activeQuantity}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{eq.hoursPerDay}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{eq.daysPerMonth}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{fmtDec(eq.utilizationFactor)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">{fmtNum(eq.kwh, 1)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums">{fmtBRL(eq.tariff)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold text-cash-blue">{fmtBRL(eq.cost)}</td>
                    <td className="px-gutter-sm py-gutter-xs text-center font-label text-label-sm">
                      <span className={eq.active ? 'text-light-primary' : 'text-light-outline'}>
                        {eq.active ? 'Ativo' : 'Desligado'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* PAINEL D — CENTRAL DE CUSTOS E OPEX */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel D — Central de Custos e Reconciliação Integral do OPEX (Mês {row.month})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Itens individuais detalhados somados a Ração, Energia e Alevinos sem sobreposição. Impostos e CAPEX ficam fora do OPEX.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md font-body text-body-sm tabular-nums">
              <span>Fixo: <strong>{fmtBRL(row.opexBreakdown.fixedTotal)}</strong></span>
              <span>Variável: <strong>{fmtBRL(row.opexBreakdown.variableTotal)}</strong></span>
              <span>OPEX reconciliado: <strong className="text-light-primary">{fmtBRL(reconciledOpexTotal)}</strong></span>
            </div>
          </div>

          <div className="w-full overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full border-collapse text-left min-w-[1060px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                <tr>
                  {[
                    'Despesa / Item',
                    'Categoria',
                    'Centro de custo',
                    'Tipo',
                    'Periodicidade',
                    'Regra de incidência',
                    'Comp. / Pagto',
                    'Origem',
                    'Status',
                    'Valor (R$)',
                  ].map((col, idx) => (
                    <th
                      key={col}
                      scope="col"
                      className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                        idx === 9 ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {/* Motor-computed lines */}
                {[
                  {
                    id: 'auto-feed',
                    name: 'Ração consumida (coortes)',
                    category: 'Alimentação',
                    costCenter: 'Produção Biológica',
                    classification: 'Variável',
                    periodicity: 'Biológica diária',
                    rule: `${fmtNum(row.feedKg, 1)} kg consumidos no mês`,
                    origin: 'Motor biológico',
                    status: 'Configurado',
                    amount: row.opexBreakdown.feed,
                  },
                  {
                    id: 'auto-energy',
                    name: 'Energia elétrica (equipamentos)',
                    category: 'Energia',
                    costCenter: 'Infraestrutura / Planta',
                    classification: 'Misto (Fixo + Var.)',
                    periodicity: 'Por equipamento',
                    rule: `${fmtNum(row.energyKwh, 1)} kWh × ${fmtBRL(state.energyTariff)}/kWh`,
                    origin: 'Motor energético',
                    status: 'Configurado',
                    amount: row.opexBreakdown.energy,
                  },
                  {
                    id: 'auto-fingerlings',
                    name: 'Alevinos (inicial + reposição + expansão)',
                    category: 'Povoamento',
                    costCenter: 'Produção Biológica',
                    classification: 'Variável',
                    periodicity: 'Por lote / reposição',
                    rule: `${fmtNum(row.initialStockingFingerlings)} inic. + ${fmtNum(row.restockingFingerlings)} rep. + ${fmtNum(row.expansionStockingFingerlings)} exp. (${fmtNum(row.totalFingerlingsPurchased)} un × ${fmtBRL(state.opexConfig.fingerlingPrice)}/un)`,
                    origin: 'Motor de lotes',
                    status:
                      state.fingerlingPriceConfigured && state.opexConfig.fingerlingPrice > 0
                        ? 'Configurado'
                        : 'Pendente',
                    amount: row.opexBreakdown.fingerlings,
                  },
                ].map((auto) => (
                  <tr key={auto.id} className="bg-light-surface-container-low/50">
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm font-semibold">{auto.name}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">{auto.category}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface-variant">{auto.costCenter}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">{auto.classification}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">{auto.periodicity}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface-variant">{auto.rule}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm tabular-nums">M{row.month} / M{row.month}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">{auto.origin}</td>
                    <td className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-primary">{auto.status}</td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">{fmtBRL(auto.amount)}</td>
                  </tr>
                ))}

                {row.expenseAudit.map((e) => (
                  <tr key={e.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm font-semibold">{e.name}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">{e.category}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface-variant">{e.costCenter}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">
                      {e.classification === 'fixed' ? 'Fixo' : 'Variável'}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">
                      {e.periodicity === 'monthly'
                        ? 'Mensal'
                        : e.periodicity === 'annual'
                          ? 'Anual'
                          : e.periodicity === 'one_time'
                            ? 'Pontual'
                            : e.periodicity === 'per_populated_tank'
                              ? 'Por tq povoado'
                              : 'Por tq construído'}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface-variant">{e.incidenceRule}</td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm tabular-nums">
                      M{e.competenceMonth} / M{e.paymentMonth}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm">
                      {e.origin === 'parametro_ras'
                        ? 'Parâmetro RAS'
                        : e.origin === 'manual'
                          ? 'Manual'
                          : 'Pendente'}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-label text-label-sm">
                      {!e.configured ? (
                        <span className="text-warning-amber">Pendente</span>
                      ) : e.enabled ? (
                        <span className="text-light-primary">Ativo</span>
                      ) : (
                        <span className="text-light-outline">Inativo</span>
                      )}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">
                      {fmtBRL(e.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* PAINEL E — RESULTADO FINANCEIRO, FLUXO DE CAIXA E RESERVAS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-start">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel E1 — Cascata Financeira do Mês {row.month}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Separação rigorosa entre receita operacional, OPEX, tributos, aportes e investimentos em CAPEX.
              </p>
            </div>

            <div className="flex flex-col gap-1.5 text-body-sm">
              {[
                { lbl: '(+) Receita bruta de despesca', val: fmtBRL(row.grossRevenue), cls: 'text-light-primary font-semibold' },
                { lbl: '(-) Custos variáveis operacionais', val: fmtBRL(-row.variableCosts), cls: 'text-light-on-surface' },
                { lbl: '(-) Custos fixos operacionais', val: fmtBRL(-row.fixedCosts), cls: 'text-light-on-surface' },
                { lbl: '(=) OPEX total operacional', val: fmtBRL(row.totalOpex), cls: 'font-semibold text-light-on-surface border-t border-light-outline-variant pt-1' },
                { lbl: '(=) Resultado operacional (EBIT)', val: fmtBRL(row.opResult), cls: row.opResult >= 0 ? 'font-semibold text-light-primary' : 'font-semibold text-coral-alert' },
                { lbl: `(-) Impostos (${state.taxConfig.regimeName})`, val: fmtBRL(-row.taxes), cls: 'text-light-on-surface-variant' },
                { lbl: '(-) Despesas financeiras', val: fmtBRL(-row.financialExpenses), cls: 'text-light-on-surface-variant' },
                { lbl: '(=) Resultado líquido estimado', val: fmtBRL(row.netResult), cls: row.netResult >= 0 ? 'font-semibold text-light-primary border-t border-light-outline-variant pt-1' : 'font-semibold text-coral-alert border-t border-light-outline-variant pt-1' },
                { lbl: '(+) Recebimentos em caixa (vendas)', val: fmtBRL(row.cashReceipts), cls: 'text-cash-blue' },
                { lbl: '(-) Pagamentos operacionais em caixa', val: fmtBRL(-row.cashOperatingOutflows), cls: 'text-light-on-surface-variant' },
                { lbl: `(+) Aporte externo (M${state.aporteStartMonth}+)`, val: fmtBRL(row.aporte), cls: 'text-cash-blue' },
                { lbl: '(+) Cobertura externa M1–M5 (modo limpa)', val: fmtBRL(row.externalFinancing), cls: 'text-cash-blue' },
                { lbl: '(-) Investimento em novos tanques (CAPEX)', val: fmtBRL(-row.tankInvestment), cls: 'text-warning-amber' },
                { lbl: '(=) Fluxo de caixa líquido no pool', val: fmtBRL(row.monthlyCashFlow), cls: row.monthlyCashFlow >= 0 ? 'font-semibold text-cash-blue border-t border-light-outline-variant pt-1' : 'font-semibold text-coral-alert border-t border-light-outline-variant pt-1' },
                { lbl: '(=) Caixa acumulado final', val: fmtBRL(row.cashReserve), cls: 'font-headline text-title-md text-cash-blue' },
              ].map((line) => (
                <div key={line.lbl} className="flex items-center justify-between py-0.5">
                  <span className="text-light-on-surface-variant">{line.lbl}</span>
                  <span className={`tabular-nums ${line.cls}`}>{line.val}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel E2 — Capital de Giro, Reserva de Segurança e Prazos
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Auditoria explícita da regra de bloqueio: compra usa exclusivamente o caixa livre acima da reserva desejada.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm text-body-sm">
              {[
                { k: 'Caixa pré-CAPEX', v: fmtBRL(row.cashBeforeCapex) },
                { k: 'Capital giro req. (OPEX+Trib.)', v: fmtBRL(row.workingCapitalRequired) },
                { k: 'Contas a receber (prazo)', v: fmtBRL(row.accountsReceivable) },
                { k: 'Contas a pagar (prazo)', v: fmtBRL(row.accountsPayable) },
                { k: 'Reserva desejada', v: fmtBRL(row.desiredSafetyReserve) },
                { k: 'Reserva efetiva coberta', v: fmtBRL(row.effectiveSafetyReserve) },
                { k: 'Caixa livre pré-CAPEX', v: fmtBRL(row.freeCashBeforeCapex) },
                { k: 'Caixa livre pós-CAPEX', v: fmtBRL(row.freeCashAfterCapex) },
                { k: 'Custo unitário / kg produzido', v: row.harvestKg > 0 ? fmtBRL(row.costPerKgProduced) : 'Sem despesca' },
                { k: 'Receita média / kg', v: fmtBRL(row.revenuePerKg) },
                { k: 'Margem operacional', v: row.operatingMarginPct !== null ? `${fmtDec(row.operatingMarginPct)}%` : 'N/A' },
                { k: 'Margem líquida', v: row.netMarginPct !== null ? `${fmtDec(row.netMarginPct)}%` : 'N/A' },
                { k: 'Capital externo M1–M5 acum.', v: fmtBRL(row.cumulativeExternalFinancing) },
                { k: 'CAPEX acumulado', v: fmtBRL(row.cumulativeInvestment) },
              ].map((item) => (
                <div
                  key={item.k}
                  className="rounded bg-light-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs flex flex-col"
                >
                  <span className="font-label text-label-sm text-light-on-surface-variant">{item.k}</span>
                  <span className="font-headline text-title-md text-light-on-surface tabular-nums">{item.v}</span>
                </div>
              ))}
            </div>

            {baseRow && (
              <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-col gap-1 text-body-sm">
                <span className="font-label text-label-sm text-light-primary">
                  Comparativo Auditoria vs. Baseline Pré-Auditoria (Mês {row.month})
                </span>
                <div className="flex justify-between tabular-nums">
                  <span className="text-light-on-surface-variant">OPEX (Auditado vs. Pré):</span>
                  <span>
                    <strong>{fmtBRL(row.totalOpex)}</strong> vs. {fmtBRL(baseRow.totalOpex)}
                  </span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-light-on-surface-variant">Resultado Líquido (Auditado vs. Pré):</span>
                  <span>
                    <strong>{fmtBRL(row.netResult)}</strong> vs. {fmtBRL(baseRow.netResult)}
                  </span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-light-on-surface-variant">Caixa Final (Auditado vs. Pré):</span>
                  <span>
                    <strong>{fmtBRL(row.cashReserve)}</strong> vs. {fmtBRL(baseRow.cashReserve)}
                  </span>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* PAINEL F — AUDITORIA DE INCONSISTÊNCIAS */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel F — Auditoria Automática de Inconsistências (Mês {row.month} e Horizonte {state.horizon}m)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Verificação contínua de conservação de biomassa, limites de despesca, energia, reserva de giro e configurações pendentes.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant">
              {(
                [
                  { id: 'all', label: `Todos (${allAlerts.length})` },
                  { id: 'critical', label: `Críticos (${criticalCount})` },
                  { id: 'warning', label: `Advertências (${warningCount})` },
                  { id: 'pending', label: `Pendentes (${pendingCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAlertFilter(f.id)}
                  className={
                    alertFilter === f.id
                      ? 'px-2 py-1 rounded-sm font-label text-label-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant cursor-pointer whitespace-nowrap'
                      : 'px-2 py-1 rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer whitespace-nowrap'
                  }
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-gutter-lg flex flex-col gap-gutter-md">
            <div>
              <h3 className="font-title text-title-md text-light-on-surface mb-gutter-xs">
                Ocorrências no Mês {row.month}
              </h3>
              {row.auditAlerts.length === 0 ? (
                <div className="rounded bg-positive-container text-on-positive-container px-gutter-md py-gutter-sm flex items-center gap-gutter-sm font-body text-body-sm">
                  <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                    verified
                  </span>
                  <span>
                    Nenhuma inconsistência crítica, advertência ou pendência detectada no Mês {row.month}.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-gutter-xs">
                  {row.auditAlerts.map((a, idx) => (
                    <div
                      key={`${a.code}-${idx}`}
                      className={`rounded px-gutter-md py-gutter-sm flex items-start justify-between gap-gutter-md ${
                        a.severity === 'critical'
                          ? 'bg-coral-container text-on-coral-container'
                          : a.severity === 'warning'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
                      }`}
                    >
                      <div className="flex items-start gap-gutter-sm">
                        <span className="material-symbols-outlined text-headline-sm shrink-0" aria-hidden="true">
                          {a.severity === 'critical' ? 'error' : a.severity === 'warning' ? 'warning' : 'pending'}
                        </span>
                        <div>
                          <div className="font-label text-label-md">
                            [{a.severity === 'critical' ? 'ERRO CRÍTICO' : a.severity === 'warning' ? 'ADVERTÊNCIA' : 'PENDÊNCIA'}] {a.title}
                          </div>
                          <div className="font-body text-body-sm opacity-90">{a.detail}</div>
                        </div>
                      </div>
                      <span className="font-mono text-mono-sm opacity-75 whitespace-nowrap shrink-0">
                        {a.code}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-title text-title-md text-light-on-surface mb-gutter-xs">
                Registro Completo no Horizonte ({filteredHorizonAlerts.length} ocorrências)
              </h3>
              {filteredHorizonAlerts.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Nenhum alerta para o filtro selecionado ao longo dos {state.horizon} meses.
                </p>
              ) : (
                <div className="w-full overflow-x-auto max-h-72 overflow-y-auto border border-light-outline-variant rounded-sm">
                  <table className="w-full border-collapse text-left min-w-[760px]">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                      <tr>
                        <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Mês</th>
                        <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Severidade</th>
                        <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Diagnóstico</th>
                        <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Detalhe</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {filteredHorizonAlerts.map((a, idx) => (
                        <tr
                          key={`${a.month}-${a.code}-${idx}`}
                          onClick={() => onSelectMonth(a.month)}
                          className="hover:bg-light-surface-container-low cursor-pointer"
                        >
                          <td className="px-gutter-sm py-gutter-xs font-body text-body-sm font-semibold tabular-nums whitespace-nowrap text-light-primary">
                            M{a.month}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs font-label text-label-sm whitespace-nowrap">
                            <span
                              className={
                                a.severity === 'critical'
                                  ? 'text-coral-alert'
                                  : a.severity === 'warning'
                                    ? 'text-warning-amber'
                                    : 'text-light-on-surface-variant'
                              }
                            >
                              {a.severity === 'critical'
                                ? 'Erro crítico'
                                : a.severity === 'warning'
                                  ? 'Advertência'
                                  : 'Pendência'}
                            </span>
                          </td>
                          <td className="px-gutter-sm py-gutter-xs font-body text-body-sm font-medium">{a.title}</td>
                          <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface-variant">{a.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* PAINEL G — MOTOR CENTRALIZADO DE EVENTOS PRODUTIVOS */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel G — Motor Centralizado de Eventos Produtivos (Mês {row.month})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Log determinístico e auditável por tanque e lote ({monthEvents.length} evento(s) no filtro · {events.length} no horizonte).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="px-gutter-sm py-1 rounded-sm bg-positive-container text-on-positive-container font-label text-label-sm tabular-nums whitespace-nowrap">
                Idempotente: {uniqueEventIdsCount === events.length ? `${events.length}/${events.length} IDs únicos` : 'Divergência detectada'}
              </span>
              <label className="flex items-center gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">Unidade:</span>
                <select
                  value={eventTankFilter}
                  onChange={(e) => setEventTankFilter(e.target.value)}
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-1 font-body text-body-sm"
                >
                  <option value="all">Todos ({events.filter((e) => e.month === effectiveMonth).length})</option>
                  {monthEventTankOptions.map((tid) => (
                    <option key={tid} value={tid}>
                      {tid}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="w-full overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full border-collapse text-left min-w-[1060px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant sticky top-0 z-10">
                <tr>
                  {[
                    'ID Evento',
                    'Tanque',
                    'Lote',
                    'Tipo',
                    'Qtd / Unid.',
                    'Valor (R$)',
                    'Evento Origem',
                    'Descrição',
                  ].map((col, idx) => (
                    <th
                      key={col}
                      scope="col"
                      className={`px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant whitespace-nowrap ${
                        idx === 4 || idx === 5 ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {monthEvents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-gutter-lg py-gutter-md text-center font-body text-body-sm text-light-on-surface-variant"
                    >
                      Nenhum evento registrado para o filtro no Mês {row.month}.
                    </td>
                  </tr>
                ) : (
                  monthEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                        {ev.id}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-body text-body-sm font-semibold whitespace-nowrap">
                        {ev.tankId}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-primary whitespace-nowrap">
                        {ev.batchCode || '—'}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-label text-label-sm whitespace-nowrap">
                        {ev.type}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtNum(ev.quantity, 1)} {ev.unit}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold whitespace-nowrap">
                        {ev.financialValueBRL !== 0 ? fmtBRL(ev.financialValueBRL) : '—'}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                        {ev.parentEventId || '—'}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface">
                        {ev.description}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* PAINEL H — 6 MARCOS DISTINTOS DE PONTO DE EQUILÍBRIO */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel H — Auditoria do Ponto de Equilíbrio (6 Definições Independentes)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Separação explícita entre resultado operacional mensal, acumulado, fluxo de caixa, saldo de caixa, cobertura de OPEX e cobertura OPEX + CAPEX.
              </p>
            </div>
            <span className="px-gutter-sm py-1 rounded-sm bg-positive-container text-on-positive-container font-label text-label-sm">
              Critério ativo: {BREAK_EVEN_LABELS[summary.breakEvenMetrics.selectedDefinition].shortLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
            {(
              [
                {
                  key: 'monthly_op_result' as BreakEvenDefinition,
                  month: summary.breakEvenMetrics.firstPositiveMonthlyOpResultMonth,
                },
                {
                  key: 'cumulative_op_result' as BreakEvenDefinition,
                  month: summary.breakEvenMetrics.firstPositiveCumulativeOpResultMonth,
                },
                {
                  key: 'monthly_cash_flow' as BreakEvenDefinition,
                  month: summary.breakEvenMetrics.firstPositiveMonthlyCashFlowMonth,
                },
                {
                  key: 'cumulative_cash_balance' as BreakEvenDefinition,
                  month: summary.breakEvenMetrics.firstPositiveCashBalanceMonth,
                },
                {
                  key: 'revenue_covers_opex' as BreakEvenDefinition,
                  month: summary.breakEvenMetrics.firstRevenueCoversOpexMonth,
                },
                {
                  key: 'result_covers_opex_and_capex' as BreakEvenDefinition,
                  month: summary.breakEvenMetrics.firstResultCoversOpexAndCapexMonth,
                },
              ]
            ).map((item) => {
              const meta = BREAK_EVEN_LABELS[item.key];
              const isSelected = summary.breakEvenMetrics.selectedDefinition === item.key;
              return (
                <div
                  key={item.key}
                  onClick={() => item.month && onSelectMonth(item.month)}
                  className={`rounded-sm border p-gutter-sm flex flex-col gap-1 ${
                    isSelected
                      ? 'border-light-primary bg-positive-container cursor-pointer'
                      : 'border-light-outline-variant bg-light-surface-container-low cursor-pointer hover:bg-light-surface-container'
                  }`}
                >
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {meta.title}
                  </span>
                  <strong className="font-headline text-headline-sm tabular-nums text-light-primary">
                    {item.month ? `Mês ${item.month}` : 'Não atingido no horizonte'}
                  </strong>
                  <span className="text-[11px] text-light-outline">{meta.formula}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* PAINEL I — COMPARAÇÃO ANTES E DEPOIS */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Painel I — Comparação Antes e Depois da Auditoria
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Comparativo entre a projeção salva antes das correções ({baselineSnapshot.capturedAtLabel}) e o modelo auditado atual ({currentSnapshot.capturedAtLabel}).
              </p>
            </div>
          </div>
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[720px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant">Indicador</th>
                  <th className="px-gutter-md py-gutter-xs font-label text-label-sm text-right text-light-on-surface-variant">Modelo anterior</th>
                  <th className="px-gutter-md py-gutter-xs font-label text-label-sm text-right text-light-on-surface-variant">Modelo auditado atual</th>
                  <th className="px-gutter-md py-gutter-xs font-label text-label-sm text-right text-light-on-surface-variant">Diferença</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {[
                  { label: 'Resultado M1', before: baselineSnapshot.opResultM1, after: currentSnapshot.opResultM1, isMoney: true },
                  { label: 'OPEX M1', before: baselineSnapshot.opexM1, after: currentSnapshot.opexM1, isMoney: true },
                  { label: 'Energia M1', before: baselineSnapshot.energyM1, after: currentSnapshot.energyM1, isMoney: true },
                  { label: 'Custo fixo M1', before: baselineSnapshot.fixedCostsM1, after: currentSnapshot.fixedCostsM1, isMoney: true },
                  { label: 'Resultado M12', before: baselineSnapshot.opResultM12, after: currentSnapshot.opResultM12, isMoney: true },
                  { label: 'Resultado M24', before: baselineSnapshot.opResultM24, after: currentSnapshot.opResultM24, isMoney: true },
                  { label: 'Resultado M36', before: baselineSnapshot.opResultM36, after: currentSnapshot.opResultM36, isMoney: true },
                  { label: 'Resultado M45', before: baselineSnapshot.opResultM45, after: currentSnapshot.opResultM45, isMoney: true },
                  { label: 'Resultado M60', before: baselineSnapshot.opResultM60, after: currentSnapshot.opResultM60, isMoney: true },
                  { label: 'Resultado M72', before: baselineSnapshot.opResultM72, after: currentSnapshot.opResultM72, isMoney: true },
                  { label: 'Ponto de equilíbrio', before: baselineSnapshot.breakEvenMonth ?? 0, after: currentSnapshot.breakEvenMonth ?? 0, isMoney: false },
                  { label: 'Resultado acumulado M72', before: baselineSnapshot.cumulativeNetResultM72, after: currentSnapshot.cumulativeNetResultM72, isMoney: true },
                ].map((cmpRow) => {
                  const diff = cmpRow.after - cmpRow.before;
                  return (
                    <tr key={cmpRow.label} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-md py-gutter-xs font-body text-body-sm font-medium">{cmpRow.label}</td>
                      <td className="px-gutter-md py-gutter-xs text-right font-body text-body-sm tabular-nums">
                        {cmpRow.isMoney ? fmtBRL(cmpRow.before) : cmpRow.before > 0 ? `Mês ${cmpRow.before}` : 'N/A'}
                      </td>
                      <td className="px-gutter-md py-gutter-xs text-right font-body text-body-sm tabular-nums font-semibold">
                        {cmpRow.isMoney ? fmtBRL(cmpRow.after) : cmpRow.after > 0 ? `Mês ${cmpRow.after}` : 'N/A'}
                      </td>
                      <td className="px-gutter-md py-gutter-xs text-right font-body text-body-sm tabular-nums text-light-on-surface-variant">
                        {cmpRow.isMoney
                          ? `${diff >= 0 ? '+' : ''}${fmtBRL(diff)}`
                          : `${diff >= 0 ? '+' : ''}${diff} m`}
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
