import {
  BreakEvenDefinition,
  Cohort,
  ExpansionState,
  PRE_AUDIT_PROJECTION_BASELINE,
  PreAuditProjectionSnapshot,
  ProductionEvent,
  SimRow,
  SimulationSummary,
  TankHistoryRecord,
  captureProjectionSnapshot,
  runExpansionSimulation,
} from './simulation';

export interface FinancialProjection {
  rows: SimRow[];
  cohorts: Cohort[];
  constrainedMonths: number;
  tanksHistory: TankHistoryRecord[];
  events: ProductionEvent[];
  breakEvenMonth: number | null;
  summary: SimulationSummary;
  currentSnapshot: PreAuditProjectionSnapshot;
  baselineSnapshot: PreAuditProjectionSnapshot;
}

export const BREAK_EVEN_LABELS: Record<
  BreakEvenDefinition,
  { title: string; shortLabel: string; formula: string }
> = {
  monthly_op_result: {
    title: '1º mês com resultado operacional mensal positivo',
    shortLabel: 'Result. op. mensal > 0',
    formula: 'Receita bruta mensal − OPEX total > 0',
  },
  cumulative_op_result: {
    title: '1º mês com resultado operacional acumulado positivo',
    shortLabel: 'Result. op. acum. ≥ 0',
    formula: 'Σ(Receita bruta − OPEX) ≥ 0',
  },
  monthly_cash_flow: {
    title: '1º mês com fluxo de caixa mensal positivo',
    shortLabel: 'Fluxo de caixa mensal > 0',
    formula: 'Aporte + Recebimentos − Saídas OPEX − CAPEX > 0',
  },
  cumulative_cash_balance: {
    title: '1º mês com saldo de caixa acumulado positivo',
    shortLabel: 'Saldo de caixa acum. > 0',
    formula: 'Caixa acumulado final > 0',
  },
  revenue_covers_opex: {
    title: '1º mês em que a receita acumulada cobre o OPEX acumulado',
    shortLabel: 'Receita acum. ≥ OPEX acum.',
    formula: 'Σ Receita bruta ≥ Σ OPEX total',
  },
  result_covers_opex_and_capex: {
    title: '1º mês em que o resultado acumulado cobre OPEX e CAPEX',
    shortLabel: 'Result. líq. acum. ≥ CAPEX acum.',
    formula: 'Σ Resultado líquido ≥ Σ CAPEX total',
  },
};

let lastStateRef: ExpansionState | null = null;
let lastProjection: FinancialProjection | null = null;

/**
 * Serviço financeiro único (fonte da verdade para Dashboard, Fluxo de Caixa,
 * Tabela Mensal, Produção Contínua, Rampa Biológica, Auditoria e Exportações).
 */
export function getFinancialProjection(state: ExpansionState): FinancialProjection {
  if (lastStateRef === state && lastProjection !== null) {
    return lastProjection;
  }
  const sim = runExpansionSimulation(state);
  const currentSnapshot = captureProjectionSnapshot(
    sim.rows,
    sim.summary,
    'Modelo auditado atual'
  );
  const projection: FinancialProjection = {
    ...sim,
    currentSnapshot,
    baselineSnapshot: PRE_AUDIT_PROJECTION_BASELINE,
  };
  lastStateRef = state;
  lastProjection = projection;
  return projection;
}

export interface MonthAuditMemoryRow {
  field: string;
  valueBRLOrQty: number;
  unit: 'BRL' | 'kg' | 'kWh' | 'un' | 'tanques';
  origin: string;
  formula: string;
}

export function getMonthAuditMemory(row: SimRow): MonthAuditMemoryRow[] {
  return [
    {
      field: 'Tanques instalados / povoados',
      valueBRLOrQty: row.populatedTanks,
      unit: 'tanques',
      origin: 'Pipeline físico e lotes ativos',
      formula: `${row.builtTanks} construídos · ${row.populatedTanks} com biomassa ativa`,
    },
    {
      field: 'Biomassa vendida (despesca)',
      valueBRLOrQty: row.harvestKg,
      unit: 'kg',
      origin: `${row.harvestBatchesCount} lote(s) maduro(s) despescado(s) no início do mês`,
      formula: `${row.harvestedTanksCount} tq × biomassa comercial = ${row.harvestKg.toFixed(1)} kg`,
    },
    {
      field: 'Receita bruta',
      valueBRLOrQty: row.grossRevenue,
      unit: 'BRL',
      origin: 'Despesca realizada no mês + outras receitas operacionais',
      formula: `Despesca R$ ${row.harvestRevenue.toFixed(2)} + Outras R$ ${row.otherRevenues.toFixed(2)}`,
    },
    {
      field: 'Ração',
      valueBRLOrQty: row.opexBreakdown.feed,
      unit: 'BRL',
      origin: 'Consumo por lote ativo (fca_growth / curva alimentar)',
      formula: `${row.feedKg.toFixed(1)} kg consumidos nos lotes ativos`,
    },
    {
      field: 'Alevinos',
      valueBRLOrQty: row.opexBreakdown.fingerlings,
      unit: 'BRL',
      origin: 'Povoamento inicial + reposição + expansão',
      formula: `${row.totalFingerlingsPurchased} un (${row.initialStockingFingerlings} inic. + ${row.restockingFingerlings} rep. + ${row.expansionStockingFingerlings} exp.)`,
    },
    {
      field: 'Energia elétrica',
      valueBRLOrQty: row.opexBreakdown.energy,
      unit: 'BRL',
      origin: '9 equipamentos (compartilhado, setor, tanque e unidade ligada)',
      formula: `${row.energyKwh.toFixed(1)} kWh (Comp: ${row.energyBreakdown.sharedKwh.toFixed(0)} + Setor: ${row.energyBreakdown.sectorKwh.toFixed(0)} + Tq: ${row.energyBreakdown.tankKwh.toFixed(0)})`,
    },
    {
      field: 'OPEX total',
      valueBRLOrQty: row.totalOpex,
      unit: 'BRL',
      origin: 'Central de Custos + Ração + Energia + Alevinos',
      formula: `Fixos R$ ${row.fixedCosts.toFixed(2)} + Variáveis R$ ${row.variableCosts.toFixed(2)}`,
    },
    {
      field: 'Resultado operacional (EBIT)',
      valueBRLOrQty: row.opResult,
      unit: 'BRL',
      origin: 'Competência operacional (sem aportes e sem CAPEX)',
      formula: `Receita R$ ${row.grossRevenue.toFixed(2)} − OPEX R$ ${row.totalOpex.toFixed(2)}`,
    },
    {
      field: 'Fluxo de caixa mensal',
      valueBRLOrQty: row.monthlyCashFlow,
      unit: 'BRL',
      origin: 'Entradas de caixa − saídas operacionais − CAPEX',
      formula: `Aporte R$ ${row.aporte.toFixed(2)} + Receb. R$ ${row.cashReceipts.toFixed(2)} − Saídas R$ ${row.cashOperatingOutflows.toFixed(2)} − CAPEX R$ ${row.totalCapex.toFixed(2)}`,
    },
  ];
}
