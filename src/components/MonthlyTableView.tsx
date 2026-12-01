import React, { useMemo, useState } from 'react';
import {
  buildSimulationCsv,
  buildSimulationJson,
  buildSimulationXml,
} from '../lib/export';
import {
  FinancialProjection,
  getFinancialProjection,
  getMonthAuditMemory,
} from '../lib/financialService';
import { fmtBRL, fmtNum } from '../lib/format';
import {
  ExpansionScheduleMode,
  ExpansionState,
} from '../lib/simulation';
import { ActiveTab, AppHeader } from './AppHeader';

interface MonthlyTableViewProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  state: ExpansionState;
  setState: React.Dispatch<React.SetStateAction<ExpansionState>>;
  projection?: FinancialProjection;
}

type TableRangeFilter = 'all' | '1-12' | '13-36' | '37-72' | 'expansion' | 'zero-harvest';
type TableViewMode = 'financeira' | 'operacional' | 'auditoria';

interface ColDef {
  label: string;
  tip: string;
  align?: 'left' | 'right';
  sticky?: boolean;
}

const PASTEL_COL_PALETTE = [
  { col: 'bg-slate-50/90', th: 'bg-slate-100' },
  { col: 'bg-sky-50/70', th: 'bg-sky-100' },
  { col: 'bg-emerald-50/70', th: 'bg-emerald-100' },
  { col: 'bg-amber-50/70', th: 'bg-amber-100' },
  { col: 'bg-violet-50/70', th: 'bg-violet-100' },
  { col: 'bg-teal-50/70', th: 'bg-teal-100' },
  { col: 'bg-rose-50/70', th: 'bg-rose-100' },
  { col: 'bg-indigo-50/70', th: 'bg-indigo-100' },
];

const TableColGroup: React.FC<{ cols: ColDef[] }> = ({ cols }) => (
  <colgroup>
    {cols.map((col, idx) => (
      <col
        key={col.label}
        className={PASTEL_COL_PALETTE[idx % PASTEL_COL_PALETTE.length].col}
      />
    ))}
  </colgroup>
);

const ColumnHeader: React.FC<{ col: ColDef; index: number }> = ({ col, index }) => {
  const thBg = PASTEL_COL_PALETTE[index % PASTEL_COL_PALETTE.length].th;
  return (
    <th
      scope="col"
      title={col.tip}
      className={`group relative px-1 py-2 font-label text-[10px] xl:text-[11px] leading-tight text-light-on-surface-variant cursor-help select-none ${thBg} ${
        col.sticky
          ? 'text-left sticky left-0 z-30 border-r border-light-outline-variant'
          : col.align === 'left'
            ? 'text-left'
            : 'text-right'
      }`}
    >
      <span className="inline-flex items-center gap-0.5 border-b border-dotted border-light-outline-variant">
        {col.label}
      </span>
      <span
        role="tooltip"
        className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-opacity duration-150 absolute top-full left-1/2 -translate-x-1/2 mt-1 z-40 w-48 p-2 rounded bg-light-on-surface text-light-surface-container-lowest text-[11px] font-body font-normal normal-case text-left shadow-md leading-snug"
      >
        {col.tip}
      </span>
    </th>
  );
};

const FINANCEIRA_COLS: ColDef[] = [
  { label: 'Mês', tip: 'Mês da simulação (M1 a M72). Clique na linha para inspecionar.', align: 'left', sticky: true },
  { label: 'Constr.', tip: 'Total de tanques construídos/instalados disponíveis na planta.' },
  { label: 'Disp.', tip: 'Tanques construídos vazios e prontos para receber alevinos.' },
  { label: 'Pov.', tip: 'Tanques atualmente povoados com peixes vivos.' },
  { label: 'Novos', tip: 'Quantidade de tanques povoados pela primeira vez neste mês.' },
  { label: 'Obra', tip: 'Tanques em construção civil ou em preparo sanitário.' },
  { label: 'Biom. (kg)', tip: 'Biomassa total viva ao final do mês (em kg).' },
  { label: 'Ração (kg)', tip: 'Quantidade total de ração consumida pelos lotes ativos no mês.' },
  { label: 'C. Ração', tip: 'Custo financeiro da ração consumida no mês (R$).' },
  { label: 'Energ. (kWh)', tip: 'Consumo elétrico total dos equipamentos ligados no mês (kWh).' },
  { label: 'C. Energ.', tip: 'Custo de energia elétrica no mês (kWh × tarifa).' },
  { label: 'Outros OPEX', tip: 'Mão de obra, manutenção, sanidade, água, alevinos e administração.' },
  { label: 'Receita', tip: 'Receita bruta de despesca realizada no mês + outras receitas.' },
  { label: 'Res. Op.', tip: 'Resultado Operacional (EBIT) = Receita Bruta − OPEX Total.' },
  { label: 'Impostos', tip: 'Tributos calculados sobre receita bruta ou lucro operacional.' },
  { label: 'Res. Líq.', tip: 'Resultado Líquido = Resultado Operacional − Impostos − Desp. Financeiras.' },
  { label: 'Aporte', tip: 'Capital mensal aportado pelos sócios (entra apenas no caixa).' },
  { label: 'CAPEX', tip: 'Investimento em novos tanques e infraestrutura (* = adiado por caixa).' },
  { label: 'Fluxo Mês', tip: 'Variação líquida de caixa do mês (Aporte + Receb. − Saídas − CAPEX).' },
  { label: 'Caixa Final', tip: 'Saldo acumulado de caixa disponível ao final do mês.' },
];

const OPERACIONAL_COLS: ColDef[] = [
  { label: 'Mês', tip: 'Mês da simulação.', align: 'left', sticky: true },
  { label: 'Plan.', tip: 'Novos tanques planejados e acumulado planejado no mês.' },
  { label: 'Exec.', tip: 'Novos tanques efetivamente adquiridos e total construído.' },
  { label: 'Adiados', tip: 'Tanques adiados por falta de caixa livre acima da reserva mínima.' },
  { label: 'Lotes', tip: 'Quantidade de lotes (coortes) ativos em cultivo.' },
  { label: 'Desp.', tip: 'Número de tanques despescados no mês.' },
  { label: 'IDs Desp.', tip: 'Identificação dos tanques colhidos no mês.', align: 'left' },
  { label: 'Peixes', tip: 'Total de peixes despescados no mês.' },
  { label: 'Desp. (kg)', tip: 'Biomassa total colhida/vendida no mês (kg).' },
  { label: 'Rec. Desp.', tip: 'Receita gerada exclusivamente pela despesca do mês.' },
  { label: 'Ração (kg)', tip: 'Consumo total de ração no mês (kg).' },
  { label: 'Alev. (un)', tip: 'Alevinos adquiridos (povoamento inicial + reposição + expansão).' },
  { label: 'C. Alev.', tip: 'Custo total dos alevinos adquiridos no mês.' },
  { label: 'Vol. (m³)', tip: 'Volume útil total construído na fazenda (m³).' },
  { label: 'OPEX', tip: 'Custo operacional total do mês (R$).' },
  { label: 'Res. Op.', tip: 'Resultado operacional do mês (Receita − OPEX).' },
  { label: 'Motivo/Obs', tip: 'Observação operacional ou motivo de adiamento por caixa.', align: 'left' },
];

const AUDITORIA_COLS: ColDef[] = [
  { label: 'Mês', tip: 'Mês auditado.', align: 'left', sticky: true },
  { label: 'Inst.', tip: 'Tanques instalados na fazenda.' },
  { label: 'Pov.', tip: 'Tanques povoados no mês.' },
  { label: 'Lotes', tip: 'Lotes ativos em engorda.' },
  { label: 'Desp.', tip: 'Tanques despescados no mês.' },
  { label: 'Vend. (kg)', tip: 'Biomassa vendida na despesca (kg).' },
  { label: 'Receita', tip: 'Receita bruta reconhecida no mês.' },
  { label: 'Ração', tip: 'Custo de ração do mês (R$).' },
  { label: 'Alev.', tip: 'Custo de alevinos (ou Pendente se não configurado).' },
  { label: 'Energia', tip: 'Custo de energia elétrica (R$).' },
  { label: 'Equipe', tip: 'Salários + encargos + alimentação de funcionários.' },
  { label: 'Manut.', tip: 'Manutenção preventiva fixa + variável por tanque.' },
  { label: 'Sanid.', tip: 'Tratamento de água, medicamentos e análises laboratoriais.' },
  { label: 'Admin.', tip: 'Administração, contador, internet, seguros e licenças.' },
  { label: 'Outros', tip: 'Reposição hídrica, combustível, logística e eventuais.' },
  { label: 'OPEX', tip: 'Soma exata de todas as despesas operacionais.' },
  { label: 'CAPEX', tip: 'Investimentos em novos tanques e extras.' },
  { label: 'Imp.', tip: 'Impostos do mês.' },
  { label: 'Res. Op.', tip: 'Resultado operacional (Receita − OPEX).' },
  { label: 'Res. Líq.', tip: 'Resultado líquido após impostos e desp. financeiras.' },
  { label: 'Aporte', tip: 'Aporte dos sócios no mês.' },
  { label: 'Fluxo', tip: 'Fluxo de caixa líquido do mês.' },
  { label: 'Caixa Ac.', tip: 'Saldo acumulado de caixa.' },
];

export const MonthlyTableView: React.FC<MonthlyTableViewProps> = ({
  activeTab,
  onTabChange,
  state,
  setState,
  projection,
}) => {
  const [rangeFilter, setRangeFilter] = useState<TableRangeFilter>('all');
  const [viewMode, setViewMode] = useState<TableViewMode>('financeira');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const {
    rows: simRows,
    constrainedMonths,
    tanksHistory,
    events,
    summary,
  } = useMemo(() => projection ?? getFinancialProjection(state), [projection, state]);

  const effectiveSelectedMonth = Math.min(Math.max(1, state.selectedMonth), state.horizon);

  const selectMonth = (m: number) => {
    setState((prev) => ({
      ...prev,
      selectedMonth: Math.min(Math.max(1, m), prev.horizon),
    }));
  };

  const filteredRows = useMemo(() => {
    if (rangeFilter === '1-12') return simRows.filter((r) => r.month <= 12);
    if (rangeFilter === '13-36') return simRows.filter((r) => r.month >= 13 && r.month <= 36);
    if (rangeFilter === '37-72') return simRows.filter((r) => r.month >= 37);
    if (rangeFilter === 'expansion') return simRows.filter((r) => r.purchasedExpansionTanks > 0);
    if (rangeFilter === 'zero-harvest') return simRows.filter((r) => r.harvestKg === 0);
    return simRows;
  }, [simRows, rangeFilter]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        newlyPopulatedTanks: acc.newlyPopulatedTanks + r.newlyPopulatedTanks,
        plannedNewTanks: acc.plannedNewTanks + r.plannedNewTanks,
        purchasedExpansionTanks:
          acc.purchasedExpansionTanks + r.purchasedExpansionTanks,
        deferredExpansionTanks:
          acc.deferredExpansionTanks + r.deferredExpansionTanks,
        harvestedTanksCount: acc.harvestedTanksCount + r.harvestedTanksCount,
        harvestedFishCount: acc.harvestedFishCount + r.harvestedFishCount,
        harvestKg: acc.harvestKg + r.harvestKg,
        harvestRevenue: acc.harvestRevenue + r.harvestRevenue,
        totalFingerlingsPurchased:
          acc.totalFingerlingsPurchased + r.totalFingerlingsPurchased,
        fingerlingCostTotal: acc.fingerlingCostTotal + r.fingerlingCostTotal,
        feedKg: acc.feedKg + r.feedKg,
        feedCost: acc.feedCost + r.feedCost,
        energyKwh: acc.energyKwh + r.energyKwh,
        energyCost: acc.energyCost + r.energyCost,
        otherCosts: acc.otherCosts + r.otherCosts,
        totalOpex: acc.totalOpex + r.totalOpex,
        grossRevenue: acc.grossRevenue + r.grossRevenue,
        opResult: acc.opResult + r.opResult,
        taxes: acc.taxes + r.taxes,
        netResult: acc.netResult + r.netResult,
        aporte: acc.aporte + r.aporte,
        tankInvestment: acc.tankInvestment + r.tankInvestment,
        monthlyCashFlow: acc.monthlyCashFlow + r.monthlyCashFlow,
      }),
      {
        newlyPopulatedTanks: 0,
        plannedNewTanks: 0,
        purchasedExpansionTanks: 0,
        deferredExpansionTanks: 0,
        harvestedTanksCount: 0,
        harvestedFishCount: 0,
        harvestKg: 0,
        harvestRevenue: 0,
        totalFingerlingsPurchased: 0,
        fingerlingCostTotal: 0,
        feedKg: 0,
        feedCost: 0,
        energyKwh: 0,
        energyCost: 0,
        otherCosts: 0,
        totalOpex: 0,
        grossRevenue: 0,
        opResult: 0,
        taxes: 0,
        netResult: 0,
        aporte: 0,
        tankInvestment: 0,
        monthlyCashFlow: 0,
      }
    );
  }, [filteredRows]);

  const lastFilteredRow = filteredRows[filteredRows.length - 1];
  const lastAllRow = simRows[simRows.length - 1];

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
      `${format.toUpperCase()} completo com ${simRows.length} meses baixado e copiado para a área de transferência.`
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeTab={activeTab}
        onTabChange={onTabChange}
        title="Tabela Mensal Operacional e Financeira"
        subtitle={`Visão consolidada (${simRows.length} meses) — passe o mouse nos títulos das colunas para ver a explicação de cada dado.`}
        topRightContent={
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((v) => !v)}
                aria-expanded={exportMenuOpen}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-sm cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  download
                </span>
                <span>Exportar</span>
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                  expand_more
                </span>
              </button>
              {exportMenuOpen && (
                <div className="absolute right-0 mt-1 w-44 rounded-md border border-light-outline-variant bg-light-surface-container-lowest shadow-lg z-40 py-1 flex flex-col">
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleExport('json');
                    }}
                    className="px-gutter-md py-1.5 text-left font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-md text-light-primary" aria-hidden="true">
                      data_object
                    </span>
                    <span>Exportar JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleExport('xml');
                    }}
                    className="px-gutter-md py-1.5 text-left font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-md text-cash-blue" aria-hidden="true">
                      code
                    </span>
                    <span>Exportar XML</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleExport('csv');
                    }}
                    className="px-gutter-md py-1.5 text-left font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-md text-light-on-surface-variant" aria-hidden="true">
                      table_view
                    </span>
                    <span>Exportar CSV</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onTabChange('configuracoes')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-sm cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                settings
              </span>
              <span>Configurações</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('auditoria')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm tabular-nums cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                fact_check
              </span>
              <span>Auditar Mês {effectiveSelectedMonth}</span>
            </button>
          </div>
        }
      />

      <main className="flex-1 w-full px-gutter-md lg:px-gutter-lg py-gutter-md flex flex-col gap-gutter-md">
        {/* Barra Harmônica de Controles da Tabela (Visão + Período) */}
        <section
          aria-label="Controles de visualização e filtro da tabela"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md"
        >
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">Visão:</span>
            <div
              role="group"
              aria-label="Modo de visualização da tabela"
              className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant"
            >
              {(
                [
                  { id: 'financeira', label: 'Financeira (20 col.)' },
                  { id: 'operacional', label: 'Operacional (17 col.)' },
                  { id: 'auditoria', label: 'Auditoria (23 col.)' },
                ] as const
              ).map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  onClick={() => setViewMode(vm.id)}
                  className={
                    viewMode === vm.id
                      ? 'px-2.5 py-1 rounded-sm font-label text-label-sm bg-light-primary text-light-on-primary cursor-pointer whitespace-nowrap'
                      : 'px-2.5 py-1 rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer whitespace-nowrap'
                  }
                >
                  {vm.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">Período:</span>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant">
              {(
                [
                  { id: 'all', label: `Todos (${simRows.length}m)` },
                  { id: '1-12', label: 'M1–M12' },
                  { id: '13-36', label: 'M13–M36' },
                  { id: '37-72', label: 'M37–M72' },
                  { id: 'expansion', label: 'Com compra tq' },
                  { id: 'zero-harvest', label: 'Sem despesca' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRangeFilter(f.id)}
                  className={
                    rangeFilter === f.id
                      ? 'px-2 py-1 rounded-sm font-label text-label-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant cursor-pointer whitespace-nowrap'
                      : 'px-2 py-1 rounded-sm font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer whitespace-nowrap'
                  }
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </section>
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

        {/* Compact Full-Width Totals Strip */}
        <section
          aria-label="Resumo do recorte selecionado"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md"
        >
          <div className="flex flex-wrap items-center gap-gutter-lg font-body text-body-sm tabular-nums">
            <span>
              Exibindo:{' '}
              <strong className="text-light-on-surface">{filteredRows.length} meses</strong>
            </span>
            <span>
              Aportes:{' '}
              <strong className="text-cash-blue">{fmtBRL(totals.aporte)}</strong>
            </span>
            <span>
              Receita bruta:{' '}
              <strong className="text-light-primary">{fmtBRL(totals.grossRevenue)}</strong>
            </span>
            <span>
              Result. op.:{' '}
              <strong className={totals.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert'}>
                {fmtBRL(totals.opResult)}
              </strong>
            </span>
            <span>
              Invest. tq:{' '}
              <strong className="text-warning-amber">{fmtBRL(totals.tankInvestment)}</strong>
            </span>
            <span>
              Caixa M{lastAllRow?.month ?? state.horizon}:{' '}
              <strong className="text-cash-blue">{fmtBRL(lastAllRow?.cashReserve ?? 0)}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
            <span>Clique em qualquer linha para selecionar o mês de auditoria</span>
            <span aria-hidden="true">·</span>
            <span>* bloqueio pela reserva de giro</span>
          </div>
        </section>

        {/* Banner Explicativo do Modo de Expansão (Planejado vs. Caixa) */}
        {(() => {
          const m6 = simRows.find((r) => r.month === 6);
          const m12 = simRows.find((r) => r.month === 12);
          const firstBuy = simRows.find((r) => r.purchasedExpansionTanks > 0);
          return (
            <section
              aria-label="Modo de expansão ativo na tabela"
              className={
                state.expansionScheduleMode === 'cash_constrained' && constrainedMonths > 0
                  ? 'rounded border border-warning-amber bg-warning-container text-on-warning-container px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md'
                  : 'rounded border border-light-primary bg-positive-container text-on-positive-container px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md'
              }
            >
              <div className="font-body text-body-sm">
                {state.expansionScheduleMode === 'cash_constrained' ? (
                  <>
                    <strong>Modo Restrito por Caixa:</strong>{' '}
                    {m12 && m12.deferredExpansionTanks > 0 ? (
                      <>
                        expansão adiada a partir do M12 (caixa M12 ={' '}
                        <strong className="tabular-nums">{fmtBRL(m12.cashReserve)}</strong> vs. reserva mínima{' '}
                        <strong className="tabular-nums">{fmtBRL(m12.desiredSafetyReserve)}</strong>
                        {state.rampTreatment === 'deduct' && m6 && m6.cashReserve < 0
                          ? `, impactado pelo déficit de ${fmtBRL(m6.cashReserve)} em M1–M6`
                          : ''}
                        ). 1ª compra liberada no{' '}
                        <strong>{firstBuy ? `Mês ${firstBuy.month}` : 'nenhum mês'}</strong>.
                      </>
                    ) : (
                      <>
                        expansão respeitando caixa livre e reserva de segurança (1ª compra no{' '}
                        <strong>{firstBuy ? `Mês ${firstBuy.month}` : 'nenhum mês'}</strong>).
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <strong>Modo Cronograma Planejado:</strong> segue integralmente o teto físico
                    (M12 = 11 tq, M18 = 17 tq, M24 = 24 tq … M72 = {lastAllRow?.plannedBuiltTanks ?? 195} tq),
                    independentemente da reserva mínima de caixa.
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-gutter-xs">
                {(
                  [
                    { id: 'cash_constrained', label: 'Restrito por Caixa' },
                    { id: 'planned', label: 'Cronograma Planejado (M12→195)' },
                  ] as Array<{ id: ExpansionScheduleMode; label: string }>
                ).map((modeOpt) => (
                  <button
                    key={modeOpt.id}
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        expansionScheduleMode: modeOpt.id,
                      }))
                    }
                    className={
                      state.expansionScheduleMode === modeOpt.id
                        ? 'px-gutter-sm py-1 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer whitespace-nowrap'
                        : 'px-gutter-sm py-1 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm cursor-pointer whitespace-nowrap hover:bg-light-surface-container'
                    }
                  >
                    {modeOpt.label}
                  </button>
                ))}
              </div>
            </section>
          );
        })()}

        {/* Sticky-Header Scrollable Table with Pastel Columns */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md flex flex-col">
          <div className="w-full overflow-auto max-h-[calc(100vh-250px)] min-h-[420px] rounded-md">
            {viewMode === 'financeira' ? (
              <table className="w-full table-auto border-collapse text-left text-[11px] xl:text-xs">
                <TableColGroup cols={FINANCEIRA_COLS} />
                <thead className="border-b border-light-outline-variant sticky top-0 z-20 shadow-[0_1px_0_0_rgba(0,0,0,0.06)]">
                  <tr>
                    {FINANCEIRA_COLS.map((col, idx) => (
                      <ColumnHeader key={col.label} col={col} index={idx} />
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={20}
                        className="px-gutter-lg py-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant"
                      >
                        Nenhum mês corresponde ao filtro selecionado.{' '}
                        <button
                          type="button"
                          onClick={() => setRangeFilter('all')}
                          className="text-light-primary font-semibold underline cursor-pointer ml-1"
                        >
                          Exibir todos os meses
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r) => {
                      const isSel = r.month === effectiveSelectedMonth;
                      const opCls =
                        r.opResult >= 0
                          ? 'text-light-primary font-semibold'
                          : 'text-coral-alert font-semibold';
                      const netCls =
                        r.netResult >= 0
                          ? 'text-light-primary font-semibold'
                          : 'text-coral-alert font-semibold';
                      const cashCls =
                        r.cashReserve < 0 || r.cashReserve < r.desiredSafetyReserve
                          ? 'text-coral-alert font-semibold'
                          : 'text-light-on-surface font-semibold';
                      return (
                        <tr
                          key={r.month}
                          aria-selected={isSel}
                          onClick={() => selectMonth(r.month)}
                          className={
                            isSel
                              ? 'bg-positive-container cursor-pointer'
                              : 'hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change'
                          }
                        >
                          <td
                            className={`px-2 py-1.5 font-body text-body-sm tabular-nums font-semibold whitespace-nowrap sticky left-0 z-10 border-r border-light-outline-variant ${
                              isSel ? 'bg-positive-container' : 'bg-light-surface-container-lowest'
                            }`}
                          >
                            M{r.month}
                          </td>
                          <td
                            title={r.expansionDelayReason || undefined}
                            className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap"
                          >
                            <span>{r.builtTanks}</span>
                            {r.builtTanks < r.plannedBuiltTanks && (
                              <span className="ml-1 text-[11px] text-warning-amber font-normal">
                                (plan. {r.plannedBuiltTanks})
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums text-light-on-surface-variant whitespace-nowrap">
                            {r.availableTanks}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums font-semibold text-light-primary whitespace-nowrap">
                            {r.populatedTanks}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {r.newlyPopulatedTanks > 0 ? `+${r.newlyPopulatedTanks}` : '0'}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums text-warning-amber whitespace-nowrap">
                            {r.tanksUnderConstruction}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtNum(r.liveBiomassKg, 0)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtNum(r.feedKg, 0)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtBRL(r.feedCost)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtNum(r.energyKwh, 0)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtBRL(r.energyCost)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums text-light-on-surface-variant whitespace-nowrap">
                            {fmtBRL(r.otherCosts)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtBRL(r.grossRevenue)}
                          </td>
                          <td className={`px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${opCls}`}>
                            {fmtBRL(r.opResult)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums text-light-on-surface-variant whitespace-nowrap">
                            {fmtBRL(r.taxes)}
                          </td>
                          <td className={`px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${netCls}`}>
                            {fmtBRL(r.netResult)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums text-light-on-surface-variant whitespace-nowrap">
                            {fmtBRL(r.aporte)}
                          </td>
                          <td
                            className={`px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${
                              r.blockedByCash ? 'text-coral-alert font-semibold' : ''
                            }`}
                          >
                            {fmtBRL(r.tankInvestment)}
                            {r.blockedByCash ? ' *' : ''}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtBRL(r.monthlyCashFlow)}
                          </td>
                          <td className={`px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${cashCls}`}>
                            {fmtBRL(r.cashReserve)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredRows.length > 0 && (
                  <tfoot className="bg-light-surface-container-low border-t-2 border-light-outline-variant font-semibold">
                    <tr>
                      <td className="px-2 py-2.5 font-label text-label-sm text-light-on-surface whitespace-nowrap sticky left-0 bg-light-surface-container-low z-10 border-r border-light-outline-variant">
                        Total ({filteredRows.length}m)
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {lastFilteredRow?.builtTanks ?? 0}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {lastFilteredRow?.availableTanks ?? 0}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-light-primary whitespace-nowrap">
                        {lastFilteredRow?.populatedTanks ?? 0}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        +{totals.newlyPopulatedTanks}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {lastFilteredRow?.tanksUnderConstruction ?? 0}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtNum(lastFilteredRow?.liveBiomassKg ?? 0, 0)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtNum(totals.feedKg, 0)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtBRL(totals.feedCost)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtNum(totals.energyKwh, 0)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtBRL(totals.energyCost)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtBRL(totals.otherCosts)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-light-primary whitespace-nowrap">
                        {fmtBRL(totals.grossRevenue)}
                      </td>
                      <td
                        className={`px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${
                          totals.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert'
                        }`}
                      >
                        {fmtBRL(totals.opResult)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtBRL(totals.taxes)}
                      </td>
                      <td
                        className={`px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${
                          totals.netResult >= 0 ? 'text-light-primary' : 'text-coral-alert'
                        }`}
                      >
                        {fmtBRL(totals.netResult)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-cash-blue whitespace-nowrap">
                        {fmtBRL(totals.aporte)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-warning-amber whitespace-nowrap">
                        {fmtBRL(totals.tankInvestment)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtBRL(totals.monthlyCashFlow)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-cash-blue whitespace-nowrap">
                        {fmtBRL(lastFilteredRow?.cashReserve ?? 0)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            ) : viewMode === 'operacional' ? (
              <table className="w-full table-auto border-collapse text-left text-[11px] xl:text-xs">
                <TableColGroup cols={OPERACIONAL_COLS} />
                <thead className="border-b border-light-outline-variant sticky top-0 z-20 shadow-[0_1px_0_0_rgba(0,0,0,0.06)]">
                  <tr>
                    {OPERACIONAL_COLS.map((col, idx) => (
                      <ColumnHeader key={col.label} col={col} index={idx} />
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={17}
                        className="px-gutter-lg py-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant"
                      >
                        Nenhum mês corresponde ao filtro selecionado.{' '}
                        <button
                          type="button"
                          onClick={() => setRangeFilter('all')}
                          className="text-light-primary font-semibold underline cursor-pointer ml-1"
                        >
                          Exibir todos os meses
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r) => {
                      const isSel = r.month === effectiveSelectedMonth;
                      const opCls =
                        r.opResult >= 0
                          ? 'text-light-primary font-semibold'
                          : 'text-coral-alert font-semibold';
                      const volumeM3 = r.builtTanks * state.tankVolumeM3;
                      const note =
                        r.expansionDelayReason || r.harvestDeficitReason || '—';
                      return (
                        <tr
                          key={r.month}
                          aria-selected={isSel}
                          onClick={() => selectMonth(r.month)}
                          className={
                            isSel
                              ? 'bg-positive-container cursor-pointer'
                              : 'hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change'
                          }
                        >
                          <td
                            className={`px-2 py-1.5 font-body text-body-sm tabular-nums font-semibold whitespace-nowrap sticky left-0 z-10 border-r border-light-outline-variant ${
                              isSel ? 'bg-positive-container' : 'bg-light-surface-container-lowest'
                            }`}
                          >
                            M{r.month} ({r.calendarLabel})
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            +{r.plannedNewTanks} ({r.plannedBuiltTanks})
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums font-semibold text-light-primary whitespace-nowrap">
                            +{r.purchasedExpansionTanks} ({r.builtTanks})
                          </td>
                          <td
                            className={`px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${
                              r.deferredExpansionTanks > 0 ? 'text-coral-alert font-semibold' : 'text-light-on-surface-variant'
                            }`}
                          >
                            {r.deferredExpansionTanks}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {r.activeBatchesCount}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums font-semibold text-cash-blue whitespace-nowrap">
                            {r.harvestedTanksCount}
                          </td>
                          <td className="px-2 py-1.5 text-left font-mono text-mono-sm text-light-on-surface-variant max-w-[180px] truncate" title={r.harvestedTankIds.join(', ')}>
                            {r.harvestedTankIds.length > 0 ? r.harvestedTankIds.join(', ') : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtNum(r.harvestedFishCount, 0)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums font-semibold whitespace-nowrap">
                            {fmtNum(r.harvestKg, 1)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums text-light-primary whitespace-nowrap">
                            {fmtBRL(r.harvestRevenue)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtNum(r.feedKg, 1)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums text-cash-blue whitespace-nowrap">
                            {fmtNum(r.totalFingerlingsPurchased, 0)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {!state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0
                              ? 'Pendente'
                              : fmtBRL(r.fingerlingCostTotal)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtNum(volumeM3, 0)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                            {fmtBRL(r.totalOpex)}
                          </td>
                          <td className={`px-2 py-1.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${opCls}`}>
                            {fmtBRL(r.opResult)}
                          </td>
                          <td className="px-2 py-1.5 text-left font-body text-body-sm text-light-on-surface-variant max-w-[260px] truncate" title={note}>
                            {note}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredRows.length > 0 && (
                  <tfoot className="bg-light-surface-container-low border-t-2 border-light-outline-variant font-semibold">
                    <tr>
                      <td className="px-2 py-2.5 font-label text-label-sm text-light-on-surface whitespace-nowrap sticky left-0 bg-light-surface-container-low z-10 border-r border-light-outline-variant">
                        Total ({filteredRows.length}m)
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        +{totals.plannedNewTanks} ({lastFilteredRow?.plannedBuiltTanks ?? 0})
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-light-primary whitespace-nowrap">
                        +{totals.purchasedExpansionTanks} ({lastFilteredRow?.builtTanks ?? 0})
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-coral-alert whitespace-nowrap">
                        {totals.deferredExpansionTanks}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {lastFilteredRow?.activeBatchesCount ?? 0}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-cash-blue whitespace-nowrap">
                        {totals.harvestedTanksCount}
                      </td>
                      <td className="px-2 py-2.5 text-left font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        —
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtNum(totals.harvestedFishCount, 0)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtNum(totals.harvestKg, 1)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-light-primary whitespace-nowrap">
                        {fmtBRL(totals.harvestRevenue)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtNum(totals.feedKg, 1)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums text-cash-blue whitespace-nowrap">
                        {fmtNum(totals.totalFingerlingsPurchased, 0)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {!state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0
                          ? 'Pendente'
                          : fmtBRL(totals.fingerlingCostTotal)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtNum((lastFilteredRow?.builtTanks ?? 0) * state.tankVolumeM3, 0)}
                      </td>
                      <td className="px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap">
                        {fmtBRL(totals.totalOpex)}
                      </td>
                      <td
                        className={`px-2 py-2.5 text-right font-body text-body-sm tabular-nums whitespace-nowrap ${
                          totals.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert'
                        }`}
                      >
                        {fmtBRL(totals.opResult)}
                      </td>
                      <td className="px-2 py-2.5 text-left font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        Ciclo pós-repov.: {state.growoutMonths}m
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            ) : (
              <table className="w-full table-auto border-collapse text-left text-[11px] xl:text-xs">
                <TableColGroup cols={AUDITORIA_COLS} />
                <thead className="border-b border-light-outline-variant sticky top-0 z-20 shadow-[0_1px_0_0_rgba(0,0,0,0.06)]">
                  <tr>
                    {AUDITORIA_COLS.map((col, idx) => (
                      <ColumnHeader key={col.label} col={col} index={idx} />
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredRows.map((r) => {
                    const isSel = r.month === effectiveSelectedMonth;
                    const sanityCost =
                      r.opexBreakdown.treatment +
                      r.opexBreakdown.medicine +
                      r.opexBreakdown.waterAnalysis;
                    const otherGroup =
                      r.opexBreakdown.waterReplacement + r.opexBreakdown.other;
                    return (
                      <tr
                        key={r.month}
                        aria-selected={isSel}
                        onClick={() => selectMonth(r.month)}
                        className={
                          isSel
                            ? 'bg-positive-container cursor-pointer'
                            : 'hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change'
                        }
                      >
                        <td
                          className={`px-2 py-1.5 font-body text-body-sm tabular-nums font-semibold whitespace-nowrap sticky left-0 z-10 border-r border-light-outline-variant ${
                            isSel ? 'bg-positive-container' : 'bg-light-surface-container-lowest'
                          }`}
                        >
                          M{r.month}
                        </td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{r.installedTanks}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums font-semibold text-light-primary">{r.populatedTanks}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{r.activeBatchesCount}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{r.harvestedTanksCount}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtNum(r.harvestKg, 0)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums text-light-primary">{fmtBRL(r.grossRevenue)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtBRL(r.opexBreakdown.feed)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">
                          {!state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0
                            ? 'Pend.'
                            : fmtBRL(r.opexBreakdown.fingerlings)}
                        </td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums text-cash-blue">{fmtBRL(r.opexBreakdown.energy)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtBRL(r.opexBreakdown.labor)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtBRL(r.opexBreakdown.maintenance)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtBRL(sanityCost)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtBRL(r.opexBreakdown.admin)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtBRL(otherGroup)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums font-semibold">{fmtBRL(r.totalOpex)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums text-warning-amber">{fmtBRL(r.totalCapex)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtBRL(r.taxes)}</td>
                        <td className={`px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums font-semibold ${r.opResult >= 0 ? 'text-light-primary' : 'text-coral-alert'}`}>
                          {fmtBRL(r.opResult)}
                        </td>
                        <td className={`px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums font-semibold ${r.netResult >= 0 ? 'text-light-primary' : 'text-coral-alert'}`}>
                          {fmtBRL(r.netResult)}
                        </td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums text-cash-blue">{fmtBRL(r.aporte)}</td>
                        <td className="px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums">{fmtBRL(r.monthlyCashFlow)}</td>
                        <td className={`px-1 py-1.5 text-right font-body text-[11px] xl:text-xs tabular-nums font-semibold ${r.cashReserve >= 0 ? 'text-light-on-surface' : 'text-coral-alert'}`}>
                          {fmtBRL(r.cashReserve)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Memória de Cálculo do Mês Selecionado */}
        {(() => {
          const selRow = simRows[effectiveSelectedMonth - 1];
          if (!selRow) return null;
          const memRows = getMonthAuditMemory(selRow);
          return (
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Memória de Cálculo e Origem — Mês {selRow.month}
                </h2>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Fonte única: financialService
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
                {memRows.map((mItem) => (
                  <div
                    key={mItem.field}
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-gutter-sm flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {mItem.field}
                      </span>
                      <strong className="font-body text-body-sm tabular-nums text-light-on-surface">
                        {mItem.unit === 'BRL'
                          ? fmtBRL(mItem.valueBRLOrQty)
                          : `${fmtNum(mItem.valueBRLOrQty, mItem.unit === 'kg' ? 1 : 0)} ${mItem.unit}`}
                      </strong>
                    </div>
                    <span className="text-[11px] text-light-primary">{mItem.origin}</span>
                    <span className="text-[11px] text-light-outline tabular-nums">{mItem.formula}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        })()}
      </main>
    </div>
  );
};
