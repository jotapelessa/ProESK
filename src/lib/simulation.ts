import {
  AuditAlert,
  BatchActualRecord,
  BreakEvenDefinition,
  BreakEvenMetrics,
  ChartZoom,
  Cohort,
  CohortSnapshot,
  CycleComparatorResult,
  CycleScenarioSummary,
  EnergyBreakdown,
  EquipmentAuditRow,
  EquipmentItem,
  ExpansionState,
  ExpenseAuditRow,
  ExpenseItem,
  ExpenseValidationStatus,
  FeedingCurvePoint,
  OpexBreakdown,
  OpexConfig,
  PipelineBatch,
  PreAuditProjectionSnapshot,
  PresetScenarioKey,
  ProductionEvent,
  ProductionEventType,
  SimRow,
  SimulationSummary,
  StabilizedRegimeInputs,
  StabilizedRegimeResult,
  TankCalendarCellState,
  TankCycleRecord,
  TankHistoryRecord,
  TankOperationalStatus,
  TankUnitSnapshot,
} from './types';

export * from './types';

export const DEFAULT_FEEDING_CURVE: FeedingCurvePoint[] = [
  {
    age: 1,
    label: 'Mês 1 (Alevino ~10–45g)',
    minWeightG: 10,
    maxWeightG: 45,
    feedType: 'Inicial 45% PB (Pó / 1mm)',
    pelletSizeMm: 'Pó / 1 mm',
    mealsPerDay: 6,
    phaseFeedPrice: 5.2,
    dailyRatePct: 7.8,
    phaseFca: 1.05,
    expectedMonthlyGainPct: 720,
  },
  {
    age: 2,
    label: 'Mês 2 (Juvenil I ~45–160g)',
    minWeightG: 45,
    maxWeightG: 160,
    feedType: 'Juvenil 40% PB (2mm)',
    pelletSizeMm: '2 mm',
    mealsPerDay: 5,
    phaseFeedPrice: 4.5,
    dailyRatePct: 4.9,
    phaseFca: 1.12,
    expectedMonthlyGainPct: 255,
  },
  {
    age: 3,
    label: 'Mês 3 (Juvenil II ~160–340g)',
    minWeightG: 160,
    maxWeightG: 340,
    feedType: 'Crescimento 36% PB (4mm)',
    pelletSizeMm: '4 mm',
    mealsPerDay: 4,
    phaseFeedPrice: 4.1,
    dailyRatePct: 3.1,
    phaseFca: 1.2,
    expectedMonthlyGainPct: 112,
  },
  {
    age: 4,
    label: 'Mês 4 (Crescimento ~340–520g)',
    minWeightG: 340,
    maxWeightG: 520,
    feedType: 'Crescimento 32% PB (6mm)',
    pelletSizeMm: '6 mm',
    mealsPerDay: 3,
    phaseFeedPrice: 3.95,
    dailyRatePct: 1.85,
    phaseFca: 1.28,
    expectedMonthlyGainPct: 52,
  },
  {
    age: 5,
    label: 'Mês 5 (Engorda I ~520–700g)',
    minWeightG: 520,
    maxWeightG: 700,
    feedType: 'Terminação 32% PB (6–8mm)',
    pelletSizeMm: '6–8 mm',
    mealsPerDay: 3,
    phaseFeedPrice: 4.0,
    dailyRatePct: 1.35,
    phaseFca: 1.35,
    expectedMonthlyGainPct: 32,
  },
  {
    age: 6,
    label: 'Mês 6 (Engorda II ~700–800g)',
    minWeightG: 700,
    maxWeightG: 800,
    feedType: 'Terminação 32% PB (6–8mm)',
    pelletSizeMm: '6–8 mm',
    mealsPerDay: 2,
    phaseFeedPrice: 4.0,
    dailyRatePct: 1.25,
    phaseFca: 1.38,
    expectedMonthlyGainPct: 28,
  },
  {
    age: 7,
    label: 'Mês 7+ (Regime pleno >800g)',
    minWeightG: 800,
    maxWeightG: 1000,
    feedType: 'Terminação 32% PB (6–8mm)',
    pelletSizeMm: '6–8 mm',
    mealsPerDay: 2,
    phaseFeedPrice: 4.0,
    dailyRatePct: 1.12,
    phaseFca: 1.4,
    expectedMonthlyGainPct: 26,
  },
];

export const DEFAULT_EQUIPMENT: EquipmentItem[] = [
  {
    id: 'eq-pumps',
    name: 'Bombas de circulação',
    powerKw: 7.5,
    quantity: 2,
    hoursPerDay: 24,
    daysPerMonth: 30,
    utilizationFactor: 0.85,
    scope: 'shared',
    operationType: 'Contínuo 24h',
    sector: 'Recirculação',
    activationMonth: 1,
    enabled: true,
    runWhenEmpty: true,
  },
  {
    id: 'eq-blowers',
    name: 'Sopradores',
    powerKw: 2.5,
    quantity: 2,
    hoursPerDay: 24,
    daysPerMonth: 30,
    utilizationFactor: 0.85,
    scope: 'shared',
    operationType: 'Contínuo 24h',
    sector: 'Tratamento',
    activationMonth: 1,
    enabled: false,
    runWhenEmpty: true,
  },
  {
    id: 'eq-biofilters',
    name: 'Biofiltros',
    powerKw: 1.5,
    quantity: 2,
    hoursPerDay: 24,
    daysPerMonth: 30,
    utilizationFactor: 0.85,
    scope: 'shared',
    operationType: 'Contínuo 24h',
    sector: 'Tratamento',
    activationMonth: 1,
    enabled: true,
    runWhenEmpty: true,
  },
  {
    id: 'eq-aerators',
    name: 'Aeradores',
    powerKw: 1.5,
    quantity: 1,
    hoursPerDay: 24,
    daysPerMonth: 30,
    utilizationFactor: 1.0,
    scope: 'per_tank',
    operationType: 'Contínuo 24h',
    sector: 'Aeração e O2',
    activationMonth: 1,
    enabled: true,
    runWhenEmpty: false,
  },
  {
    id: 'eq-oxygen',
    name: 'Sistemas de oxigenação',
    powerKw: 3.0,
    quantity: 1,
    hoursPerDay: 20,
    daysPerMonth: 30,
    utilizationFactor: 0.75,
    scope: 'per_sector',
    operationType: 'Cíclico',
    sector: 'Aeração e O2',
    activationMonth: 1,
    enabled: false,
    runWhenEmpty: false,
  },
  {
    id: 'eq-drum-filters',
    name: 'Filtros mecânicos (tambor)',
    powerKw: 2.2,
    quantity: 2,
    hoursPerDay: 24,
    daysPerMonth: 30,
    utilizationFactor: 0.65,
    scope: 'shared',
    operationType: 'Contínuo 24h',
    sector: 'Tratamento',
    activationMonth: 1,
    enabled: true,
    runWhenEmpty: true,
  },
  {
    id: 'eq-uv',
    name: 'Sistemas UV',
    powerKw: 1.8,
    quantity: 1,
    hoursPerDay: 24,
    daysPerMonth: 30,
    utilizationFactor: 0.9,
    scope: 'per_sector',
    operationType: 'Contínuo 24h',
    sector: 'Tratamento',
    activationMonth: 1,
    enabled: true,
    runWhenEmpty: false,
  },
  {
    id: 'eq-lighting',
    name: 'Iluminação operacional',
    powerKw: 0.15,
    quantity: 10,
    hoursPerDay: 12,
    daysPerMonth: 30,
    utilizationFactor: 0.9,
    scope: 'shared',
    operationType: 'Cíclico',
    sector: 'Infraestrutura',
    activationMonth: 1,
    enabled: false,
    runWhenEmpty: true,
  },
  {
    id: 'eq-aux',
    name: 'Equipamentos auxiliares',
    powerKw: 0.4,
    quantity: 1,
    hoursPerDay: 12,
    daysPerMonth: 30,
    utilizationFactor: 0.6,
    scope: 'per_tank',
    operationType: 'Sob demanda',
    sector: 'Infraestrutura',
    activationMonth: 1,
    enabled: false,
    runWhenEmpty: false,
  },
];

const OPTIONAL_EQUIPMENT_IDS = new Set([
  'eq-blowers',
  'eq-oxygen',
  'eq-lighting',
  'eq-aux',
]);

export function applyEnergyProfileToEquipment(
  equipment: EquipmentItem[],
  mode: 'lean' | 'full'
): EquipmentItem[] {
  return equipment.map((eq) =>
    OPTIONAL_EQUIPMENT_IDS.has(eq.id)
      ? { ...eq, enabled: mode === 'full' }
      : eq
  );
}

export const DEFAULT_EXPENSES: ExpenseItem[] = [
  {
    id: 'exp-salarios',
    name: 'Salários operacionais',
    category: 'Pessoal',
    amount: 7500,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Valor mensal fixo da equipe de manejo RAS',
    sizingCriteria: 'Dimensionado para equipe plena (10+ tanques) desde M1 — validar escala com 2 tanques',
    validationStatus: 'pendente_validacao',
    costCenter: 'Operação',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-encargos',
    name: 'Encargos trabalhistas',
    category: 'Pessoal',
    amount: 3300,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: '44% sobre folha salarial mensal',
    sizingCriteria: 'Proporcional à folha salarial plena (44% de R$ 7.500) — validar escala M1',
    validationStatus: 'pendente_validacao',
    costCenter: 'Operação',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-alim-func',
    name: 'Alimentação de funcionários',
    category: 'Pessoal',
    amount: 1200,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Vale/refeitório mensal fixo',
    sizingCriteria: 'Dimensionado para equipe completa desde M1 — validar headcount inicial',
    validationStatus: 'pendente_validacao',
    costCenter: 'Operação',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-manut-fixa',
    name: 'Manutenção preventiva fixa',
    category: 'Manutenção',
    amount: 2500,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Preventiva mensal de bombas, sopradores e rede',
    sizingCriteria: 'Provisão mensal fixa para planta de 10 tanques — validar necessidade em equipamentos novos (M1–M6)',
    validationStatus: 'pendente_validacao',
    costCenter: 'Manutenção',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-manut-tanque',
    name: 'Manutenção por tanque povoado',
    category: 'Manutenção',
    amount: 120,
    periodicity: 'per_populated_tank',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Valor × tanques efetivamente povoados',
    sizingCriteria: 'Variável por tanque povoado (R$ 120/tq)',
    validationStatus: 'validado',
    costCenter: 'Manutenção',
    classification: 'variable',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-quimicos',
    name: 'Produtos químicos / tratamento',
    category: 'Tratamento de Água',
    amount: 180,
    periodicity: 'per_populated_tank',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Valor × tanques povoados (calcário, bicarbonato, sal)',
    sizingCriteria: 'Variável por tanque povoado (R$ 180/tq)',
    validationStatus: 'validado',
    costCenter: 'Qualidade da Água',
    classification: 'variable',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-medicamentos',
    name: 'Medicamentos e profilaxia',
    category: 'Sanidade',
    amount: 110,
    periodicity: 'per_populated_tank',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Valor × tanques povoados',
    sizingCriteria: 'Variável por tanque povoado (R$ 110/tq)',
    validationStatus: 'validado',
    costCenter: 'Sanidade',
    classification: 'variable',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-analise-fixa',
    name: 'Análises laboratoriais fixas',
    category: 'Qualidade da Água',
    amount: 900,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Reagentes base e calibração de sondas',
    sizingCriteria: 'Contrato/reagentes fixos mensais — validar necessidade integral com 2 tanques em M1',
    validationStatus: 'pendente_validacao',
    costCenter: 'Qualidade da Água',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-analise-tanque',
    name: 'Análises por tanque povoado',
    category: 'Qualidade da Água',
    amount: 60,
    periodicity: 'per_populated_tank',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Valor × tanques povoados (amônia, nitrito, alcalinidade)',
    sizingCriteria: 'Variável por tanque povoado (R$ 60/tq)',
    validationStatus: 'validado',
    costCenter: 'Qualidade da Água',
    classification: 'variable',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-agua',
    name: 'Água e reposição hídrica',
    category: 'Água',
    amount: 140,
    periodicity: 'per_populated_tank',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Valor × tanques povoados (reposição de evaporação/retrolavagem)',
    sizingCriteria: 'Variável por tanque povoado (R$ 140/tq)',
    validationStatus: 'validado',
    costCenter: 'Qualidade da Água',
    classification: 'variable',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-internet',
    name: 'Internet e telemetria',
    category: 'Administração',
    amount: 350,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Conectividade e monitoramento remoto',
    sizingCriteria: 'Custo fixo da unidade (independe do nº de tanques)',
    validationStatus: 'validado',
    costCenter: 'Administrativo',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-contador',
    name: 'Contador e assessoria fiscal',
    category: 'Administração',
    amount: 1400,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Honorários contábeis mensais',
    sizingCriteria: 'Honorário mensal integral desde M1 — validar faixa inicial sem faturamento (M1–M6)',
    validationStatus: 'pendente_validacao',
    costCenter: 'Administrativo',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-admin',
    name: 'Administração geral',
    category: 'Administração',
    amount: 1750,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Material de escritório, sistema e despesas administrativas',
    sizingCriteria: 'Provisão administrativa fixa desde M1 — validar escopo na fase pré-operacional',
    validationStatus: 'pendente_validacao',
    costCenter: 'Administrativo',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-combustivel',
    name: 'Combustível e gerador',
    category: 'Operação / Apoio',
    amount: 400,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Diesel de reserva e deslocamentos internos',
    sizingCriteria: 'Reserva fixa mensal — validar consumo efetivo na fase inicial',
    validationStatus: 'pendente_validacao',
    costCenter: 'Logística',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-transporte',
    name: 'Transporte e logística',
    category: 'Logística',
    amount: 250,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Fretes operacionais de insumos',
    sizingCriteria: 'Provisão fixa mensal — validar incidência em meses sem despesca (M1–M6)',
    validationStatus: 'pendente_validacao',
    costCenter: 'Logística',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-seguros',
    name: 'Seguros patrimoniais',
    category: 'Seguros e Licenças',
    amount: 150,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Provisão mensal de seguro da planta RAS',
    sizingCriteria: 'Custo fixo patrimonial sobre os 10 tanques construídos',
    validationStatus: 'validado',
    costCenter: 'Administrativo',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-licencas',
    name: 'Licenças ambientais e outorgas',
    category: 'Seguros e Licenças',
    amount: 100,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Rateio mensal de licenciamento e taxas',
    sizingCriteria: 'Custo fixo regulatório obrigatório desde M1',
    validationStatus: 'validado',
    costCenter: 'Administrativo',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
  {
    id: 'exp-outras',
    name: 'Outras despesas operacionais',
    category: 'Outros',
    amount: 100,
    periodicity: 'monthly',
    startMonth: 1,
    endMonth: 0,
    incidenceRule: 'Reserva mensal para despesas operacionais eventuais',
    sizingCriteria: 'Reserva eventual fixa — validar necessidade recorrente',
    validationStatus: 'pendente_validacao',
    costCenter: 'Administrativo',
    classification: 'fixed',
    competenceOffset: 0,
    paymentDelayMonths: 0,
    origin: 'parametro_ras',
    configured: true,
    enabled: true,
  },
];

export const DEFAULTS_EXPANSION: ExpansionState = {
  horizon: 72,
  projectStartDate: '2026-01',
  rampTreatment: 'deduct',
  initialBuiltTanks: 10,
  initialStockingSchedule: [2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0],
  maxTanks: 195,
  tankCost: 20000,
  monthlyAporte: 20000,
  aporteStartMonth: 1,
  accelInterval: 12,
  initialCap: 1,
  fishPrice: 10.8,
  feedCost: 4.0,
  usePhaseFeedPrice: false,
  otherRevenuesMonthly: 0,
  extraInvestments: [],
  actualBatchRecords: {},
  expansionScheduleMode: 'planned',
  tankVolumeM3: 150,
  maxOperationalDensityKgM3: 50,
  effectiveDensityKgM3: 50,
  growoutMonths: 5,
  cycleSanitaryPrepMonths: 0,
  minCommercialWeightG: 800,
  desiredHarvestWeightG: 800,
  harvestMethod: 'live_biomass',
  harvestStrategy: 'integral',
  restockingMode: 'integral_tank_prep',
  harvestTargetMode: 'fixed_monthly',
  monthlyHarvestTargetKg: 10000,
  maxHarvestsPerMonth: 100,
  harvestRatePct: 100,
  continuousRestocking: true,
  feedMethod: 'fca_growth',
  fca: 1.4,
  initialFingerlingsPerTank: 7500,
  fingerlingPriceConfigured: false,
  simulatedFingerlingPrice: 0.25,
  initialWeightG: 10,
  targetHarvestWeightG: 800,
  cycleSurvivalPct: 95,
  monthlySurvivalPct: Number((Math.pow(0.95, 1 / 5) * 100).toFixed(4)),
  feedingDaysPerMonth: 30,
  temperatureC: 28,
  useTemperatureFactor: false,
  feedingCurve: DEFAULT_FEEDING_CURVE,
  energyTariff: 0.82,
  tanksPerSector: 5,
  equipment: DEFAULT_EQUIPMENT,
  expenses: DEFAULT_EXPENSES,
  opexConfig: {
    fingerlingPrice: 0,
    laborMonthly: 12000,
    maintenanceFixed: 2500,
    maintenancePerTank: 120,
    treatmentPerTank: 180,
    medicinePerTank: 110,
    waterAnalysisFixed: 900,
    waterAnalysisPerTank: 60,
    waterReplacementPerTank: 140,
    adminMonthly: 3500,
    otherFixedMonthly: 1000,
  },
  taxConfig: {
    regimeName: 'Funrural / Presumido Rural (editável)',
    taxBase: 'gross_revenue',
    ratePct: 2.3,
    financialExpensesMonthly: 0,
    configured: true,
  },
  salesReceiptDelayMonths: 0,
  feedPaymentDelayMonths: 0,
  suppliersPaymentDelayMonths: 0,
  constructionMonths: 0,
  prepMonths: 0,
  expansionStockingStartMonth: 12,
  expansionBatchSize: 1,
  preserveCushion: true,
  reserveMonths: 1.5,
  minWorkingCapitalFixed: 50000,
  blockBelowMin: true,
  breakEvenDefinition: 'cumulative_op_result',
  initialCashBalance: 0,
  scaleSharedEnergyWithOccupancy: true,
  useAgeBasedTankEnergy: true,
  tanksPerPlant: 25,
  energyLoadMode: 'lean',
  firstHarvestMonth: 6,
  firstCycleDays: 150,
  staffCount: 3,
  salaryPerEmployee: 2500,
  payrollTaxPct: 44,
  mealAllowancePerEmployee: 400,
  selectedMonth: 12,
  zoom: 'all' as ChartZoom,
};

export function migrateExpansionState(partial: Partial<ExpansionState>): ExpansionState {
  const growout = Math.max(2, Math.round(partial.growoutMonths ?? DEFAULTS_EXPANSION.growoutMonths));
  const cycleSurv =
    partial.cycleSurvivalPct !== undefined
      ? partial.cycleSurvivalPct
      : partial.monthlySurvivalPct !== undefined
        ? Number((Math.pow(partial.monthlySurvivalPct / 100, growout) * 100).toFixed(2))
        : DEFAULTS_EXPANSION.cycleSurvivalPct;
  const monthlySurv =
    partial.monthlySurvivalPct !== undefined
      ? partial.monthlySurvivalPct
      : Number((Math.pow(Math.max(0.4, cycleSurv / 100), 1 / growout) * 100).toFixed(4));

  const mergedCurve =
    partial.feedingCurve && partial.feedingCurve.length > 0
      ? partial.feedingCurve.map((pt, idx) => ({
          ...(DEFAULT_FEEDING_CURVE[idx] || DEFAULT_FEEDING_CURVE[DEFAULT_FEEDING_CURVE.length - 1]),
          ...pt,
        }))
      : DEFAULT_FEEDING_CURVE;

  const rawFingerlingPrice = partial.opexConfig?.fingerlingPrice ?? DEFAULTS_EXPANSION.opexConfig.fingerlingPrice;
  const fingerlingConfigured =
    partial.fingerlingPriceConfigured !== undefined
      ? partial.fingerlingPriceConfigured && rawFingerlingPrice > 0
      : rawFingerlingPrice > 0;

  return {
    ...DEFAULTS_EXPANSION,
    ...partial,
    otherRevenuesMonthly: Math.max(0, partial.otherRevenuesMonthly ?? 0),
    extraInvestments: Array.isArray(partial.extraInvestments) ? partial.extraInvestments : [],
    actualBatchRecords: partial.actualBatchRecords ? { ...partial.actualBatchRecords } : {},
    expansionScheduleMode: partial.expansionScheduleMode || 'planned',
    fingerlingPriceConfigured: fingerlingConfigured,
    cycleSurvivalPct: cycleSurv,
    monthlySurvivalPct: monthlySurv,
    opexConfig: {
      ...DEFAULTS_EXPANSION.opexConfig,
      ...(partial.opexConfig || {}),
    },
    taxConfig: {
      ...DEFAULTS_EXPANSION.taxConfig,
      ...(partial.taxConfig || {}),
    },
    expenses:
      partial.expenses && partial.expenses.length > 0
        ? partial.expenses.map((exp) => {
            const def = DEFAULT_EXPENSES.find((d) => d.id === exp.id);
            return {
              ...exp,
              sizingCriteria: exp.sizingCriteria ?? def?.sizingCriteria ?? 'Manual / configurado pelo usuário',
              validationStatus:
                exp.validationStatus ??
                (!exp.configured || exp.origin === 'pendente'
                  ? 'pendente_validacao'
                  : def?.validationStatus ?? 'validado'),
            };
          })
        : DEFAULT_EXPENSES,
    equipment:
      partial.equipment && partial.equipment.length > 0
        ? partial.equipment.map((eq) => ({
            ...eq,
            activeQuantity: eq.activeQuantity ?? eq.quantity,
          }))
        : DEFAULT_EQUIPMENT,
    breakEvenDefinition: partial.breakEvenDefinition || 'cumulative_op_result',
    initialCashBalance: Math.max(0, partial.initialCashBalance ?? 0),
    scaleSharedEnergyWithOccupancy: partial.scaleSharedEnergyWithOccupancy ?? true,
    useAgeBasedTankEnergy: partial.useAgeBasedTankEnergy ?? true,
    tanksPerPlant: Math.max(1, partial.tanksPerPlant ?? 25),
    energyLoadMode: partial.energyLoadMode ?? 'lean',
    firstHarvestMonth: Math.max(3, Math.min(12, Math.round(partial.firstHarvestMonth ?? 6))),
    firstCycleDays: partial.firstCycleDays !== undefined ? Math.max(60, Math.round(partial.firstCycleDays)) : 150,
    growoutDays: partial.growoutDays !== undefined ? Math.max(60, Math.round(partial.growoutDays)) : undefined,
    dayExactScheduling: Boolean(partial.dayExactScheduling),
    simulatedFingerlingPrice: partial.simulatedFingerlingPrice ?? 0.25,
    staffCount: partial.staffCount ?? 3,
    salaryPerEmployee: partial.salaryPerEmployee ?? 2500,
    payrollTaxPct: partial.payrollTaxPct ?? 44,
    mealAllowancePerEmployee: partial.mealAllowancePerEmployee ?? 400,
    feedingCurve: mergedCurve,
  };
}

export function applyStaffConfigToExpenses(
  expenses: ExpenseItem[],
  staffCount: number,
  salaryPerEmployee: number,
  payrollTaxPct: number,
  mealAllowancePerEmployee: number
): ExpenseItem[] {
  const safeCount = Math.max(0, Math.round(staffCount));
  const safeSalary = Math.max(0, salaryPerEmployee);
  const safeTaxPct = Math.max(0, payrollTaxPct);
  const safeMeal = Math.max(0, mealAllowancePerEmployee);

  const totalSalaries = safeCount * safeSalary;
  const totalPayrollTaxes = totalSalaries * (safeTaxPct / 100);
  const totalMeals = safeCount * safeMeal;

  return expenses.map((exp) => {
    if (exp.id === 'exp-salarios') {
      return {
        ...exp,
        amount: totalSalaries,
        incidenceRule: `${safeCount} funcionário(s) × R$ ${safeSalary.toFixed(2)}`,
      };
    }
    if (exp.id === 'exp-encargos') {
      return {
        ...exp,
        amount: totalPayrollTaxes,
        incidenceRule: `${safeTaxPct}% sobre folha salarial de R$ ${totalSalaries.toFixed(2)}`,
      };
    }
    if (exp.id === 'exp-alim-func') {
      return {
        ...exp,
        amount: totalMeals,
        incidenceRule: `${safeCount} funcionário(s) × R$ ${safeMeal.toFixed(2)}/mês`,
      };
    }
    return exp;
  });
}

export function deriveOpexConfigFromExpenses(
  expenses: ExpenseItem[],
  fingerlingPrice: number
): OpexConfig {
  const sumIds = (ids: string[]) =>
    expenses
      .filter((e) => e.enabled && e.configured && ids.includes(e.id))
      .reduce((s, e) => s + e.amount, 0);

  return {
    fingerlingPrice,
    laborMonthly: sumIds(['exp-salarios', 'exp-encargos', 'exp-alim-func']),
    maintenanceFixed: sumIds(['exp-manut-fixa']),
    maintenancePerTank: sumIds(['exp-manut-tanque']),
    treatmentPerTank: sumIds(['exp-quimicos']),
    medicinePerTank: sumIds(['exp-medicamentos']),
    waterAnalysisFixed: sumIds(['exp-analise-fixa']),
    waterAnalysisPerTank: sumIds(['exp-analise-tanque']),
    waterReplacementPerTank: sumIds(['exp-agua']),
    adminMonthly: sumIds(['exp-internet', 'exp-contador', 'exp-admin']),
    otherFixedMonthly: sumIds([
      'exp-combustivel',
      'exp-transporte',
      'exp-seguros',
      'exp-licencas',
      'exp-outras',
    ]),
  };
}

export function formatMonthDateLabel(startDate: string, monthOffset: number): string {
  const parts = (startDate || '2026-01').split('-');
  const baseYear = parseInt(parts[0] || '2026', 10) || 2026;
  const baseMonth = parseInt(parts[1] || '1', 10) || 1;
  const zeroIdx = baseMonth - 1 + (monthOffset - 1);
  const year = baseYear + Math.floor(zeroIdx / 12);
  const monthNum = ((zeroIdx % 12) + 12) % 12 + 1;
  return `${year}-${String(monthNum).padStart(2, '0')}`;
}

export function formatTankId(index: number): string {
  return `T${String(index).padStart(2, '0')}`;
}

export function formatTankLabel(tankIds: string[]): string {
  if (tankIds.length === 0) return 'Sem tanque';
  if (tankIds.length === 1) return tankIds[0];
  return `${tankIds[0]}–${tankIds[tankIds.length - 1]}`;
}

export function getHarvestFactor(age: number, growoutMonths = 5): number {
  const g = Math.max(2, Math.round(growoutMonths));
  if (age < g) return 0;
  if (age === g) return 0.5;
  if (age === g + 1) return 0.8;
  return 1.0;
}

export function getFeedFactor(age: number): number {
  if (age <= 4) return 0.55;
  if (age === 5) return 0.85;
  if (age === 6) return 0.95;
  return 1.0;
}

export function monthlyPurchaseCap(
  month: number,
  initialCap = 1,
  accelInterval = 12
): number {
  if (month < 12) return 0;
  if (month < 24) return initialCap;
  const interval = Math.max(1, accelInterval);
  const step = Math.floor((month - 24) / interval);
  return Math.min(initialCap + 4, initialCap + 1 + step);
}

export const getMonthlyCap = monthlyPurchaseCap;

export function getTankDailyHoursFactorByAge(ageMonths: number): number {
  if (ageMonths <= 1) return 8 / 24;
  if (ageMonths === 2) return 12 / 24;
  if (ageMonths === 3) return 18 / 24;
  return 1.0;
}

export function calculateEquipmentEnergy(
  equipment: EquipmentItem[],
  month: number,
  populatedTanks: number,
  tanksPerSector: number,
  energyTariff: number,
  scaleSharedWithOccupancy = false,
  referenceBaseTanks = 10,
  populatedTankAges?: number[],
  useAgeBasedTankEnergy = false,
  tanksPerPlant = 25
): EnergyBreakdown {
  let sharedKwh = 0;
  let sectorKwh = 0;
  let tankKwh = 0;
  let effectiveUnitKwh = 0;
  const safeSectorSize = Math.max(1, tanksPerSector);
  const safePlantSize = Math.max(1, tanksPerPlant);
  const activeSectors = populatedTanks > 0 ? Math.ceil(populatedTanks / safeSectorSize) : 0;
  const activePlants = populatedTanks > 0 ? Math.ceil(populatedTanks / safePlantSize) : 0;
  const avgAgeFactor =
    useAgeBasedTankEnergy && populatedTankAges && populatedTankAges.length > 0
      ? populatedTankAges.reduce((s, age) => s + getTankDailyHoursFactorByAge(age), 0) /
        populatedTankAges.length
      : 1;
  const sectorOccupancyFactor =
    useAgeBasedTankEnergy && populatedTanks > 0 && activeSectors > 0
      ? Math.min(1, populatedTanks / (activeSectors * safeSectorSize))
      : 1;
  const sharedOccupancyFactor =
    useAgeBasedTankEnergy && populatedTanks > 0 && populatedTanks < referenceBaseTanks
      ? Math.max(0.5, Math.min(1, populatedTanks / Math.max(1, referenceBaseTanks)))
      : 1;
  const items: EquipmentAuditRow[] = [];

  for (const eq of equipment) {
    const isMonthActive = eq.enabled && month >= eq.activationMonth;
    const installedQty = Math.max(0, eq.quantity);
    const configuredActiveQty =
      eq.activeQuantity !== undefined
        ? Math.min(installedQty, Math.max(0, eq.activeQuantity))
        : installedQty;
    let activeQty = 0;
    let effectiveHoursPerDay = eq.hoursPerDay;
    let effectiveUtilFactor = Math.max(0, Math.min(1, eq.utilizationFactor));

    if (isMonthActive) {
      if (eq.scope === 'shared') {
        if (populatedTanks > 0 || eq.runWhenEmpty) {
          const plants = activePlants > 0 ? activePlants : 1;
          let perPlantQty = configuredActiveQty;
          if (scaleSharedWithOccupancy && configuredActiveQty >= 2 && populatedTanks < referenceBaseTanks) {
            const ratio = Math.max(0.1, populatedTanks / Math.max(1, referenceBaseTanks));
            perPlantQty = Math.min(
              configuredActiveQty,
              Math.max(1, Math.ceil(configuredActiveQty * ratio))
            );
          }
          activeQty = perPlantQty * plants;
          if (populatedTanks > 0) {
            effectiveUtilFactor *= sharedOccupancyFactor;
          }
          if (useAgeBasedTankEnergy && populatedTanks > 0 && eq.id !== 'eq-lighting') {
            effectiveHoursPerDay = eq.hoursPerDay * avgAgeFactor;
          }
        } else {
          activeQty = 0;
        }
      } else if (eq.scope === 'per_sector') {
        const sectors = activeSectors > 0 ? activeSectors : eq.runWhenEmpty ? 1 : 0;
        activeQty = configuredActiveQty * sectors;
        if (populatedTanks > 0) {
          effectiveUtilFactor *= sectorOccupancyFactor;
        }
        if (useAgeBasedTankEnergy && populatedTanks > 0) {
          effectiveHoursPerDay = eq.hoursPerDay * avgAgeFactor;
        }
      } else if (eq.scope === 'per_tank') {
        const tanks = populatedTanks > 0 ? populatedTanks : eq.runWhenEmpty ? 1 : 0;
        activeQty = configuredActiveQty * tanks;
        if (
          useAgeBasedTankEnergy &&
          populatedTankAges &&
          populatedTankAges.length > 0
        ) {
          effectiveHoursPerDay = eq.hoursPerDay * avgAgeFactor;
        }
      } else if (eq.scope === 'per_active_unit') {
        activeQty = populatedTanks > 0 || eq.runWhenEmpty ? configuredActiveQty : 0;
      }
    }

    const util = Number(effectiveUtilFactor.toFixed(4));
    const kwh = eq.powerKw * activeQty * effectiveHoursPerDay * eq.daysPerMonth * util;
    const cost = kwh * energyTariff;

    if (eq.scope === 'shared') sharedKwh += kwh;
    else if (eq.scope === 'per_sector') sectorKwh += kwh;
    else if (eq.scope === 'per_tank') tankKwh += kwh;
    else effectiveUnitKwh += kwh;

    items.push({
      id: eq.id,
      name: eq.name,
      sector: eq.sector,
      operationType: eq.operationType,
      scope: eq.scope,
      powerKw: eq.powerKw,
      installedQuantity: installedQty,
      baseQuantity: configuredActiveQty,
      activeQuantity: activeQty,
      hoursPerDay: Number(effectiveHoursPerDay.toFixed(2)),
      daysPerMonth: eq.daysPerMonth,
      utilizationFactor: util,
      kwh,
      tariff: energyTariff,
      cost,
      active: isMonthActive && activeQty > 0,
    });
  }

  const totalKwh = sharedKwh + sectorKwh + tankKwh + effectiveUnitKwh;
  return {
    sharedKwh,
    sectorKwh,
    tankKwh,
    effectiveUnitKwh,
    totalKwh,
    sharedCost: sharedKwh * energyTariff,
    sectorCost: sectorKwh * energyTariff,
    tankCost: tankKwh * energyTariff,
    effectiveUnitCost: effectiveUnitKwh * energyTariff,
    totalCost: totalKwh * energyTariff,
    items,
  };
}

function evaluateExpenseItems(
  expenses: ExpenseItem[],
  month: number,
  populatedTanks: number,
  builtTanks: number
): {
  auditRows: ExpenseAuditRow[];
  pendingCount: number;
  pendingValidationCount: number;
  confirmedExpenses: number;
  pendingValidationExpenses: number;
  fixedExpenses: number;
  variableExpenses: number;
  byCategory: {
    labor: number;
    maintenance: number;
    treatment: number;
    medicine: number;
    waterAnalysis: number;
    waterReplacement: number;
    admin: number;
    other: number;
  };
} {
  const auditRows: ExpenseAuditRow[] = [];
  let pendingCount = 0;
  let pendingValidationCount = 0;
  let confirmedExpenses = 0;
  let pendingValidationExpenses = 0;
  let fixedExpenses = 0;
  let variableExpenses = 0;

  const byCategory = {
    labor: 0,
    maintenance: 0,
    treatment: 0,
    medicine: 0,
    waterAnalysis: 0,
    waterReplacement: 0,
    admin: 0,
    other: 0,
  };

  for (const exp of expenses) {
    if (!exp.configured || exp.origin === 'pendente') {
      pendingCount++;
    }
    const valStatus: ExpenseValidationStatus =
      exp.validationStatus ??
      (!exp.configured || exp.origin === 'pendente'
        ? 'pendente_validacao'
        : 'validado');
    if (valStatus === 'pendente_validacao') {
      pendingValidationCount++;
    }

    const inWindow =
      exp.enabled &&
      exp.configured &&
      month >= exp.startMonth &&
      (exp.endMonth === 0 || month <= exp.endMonth);

    let computedAmount = 0;
    if (inWindow) {
      if (exp.periodicity === 'monthly') {
        computedAmount = exp.amount;
      } else if (exp.periodicity === 'annual') {
        computedAmount = (month - exp.startMonth) % 12 === 0 ? exp.amount : 0;
      } else if (exp.periodicity === 'one_time') {
        computedAmount = month === exp.startMonth ? exp.amount : 0;
      } else if (exp.periodicity === 'per_populated_tank') {
        computedAmount = exp.amount * populatedTanks;
      } else if (exp.periodicity === 'per_built_tank') {
        computedAmount = exp.amount * builtTanks;
      }
    }

    if (valStatus === 'pendente_validacao') {
      pendingValidationExpenses += computedAmount;
    } else {
      confirmedExpenses += computedAmount;
    }

    if (exp.classification === 'fixed') {
      fixedExpenses += computedAmount;
    } else {
      variableExpenses += computedAmount;
    }

    if (exp.category === 'Pessoal') byCategory.labor += computedAmount;
    else if (exp.category === 'Manutenção') byCategory.maintenance += computedAmount;
    else if (exp.category === 'Tratamento de Água') byCategory.treatment += computedAmount;
    else if (exp.category === 'Sanidade') byCategory.medicine += computedAmount;
    else if (exp.category === 'Qualidade da Água') byCategory.waterAnalysis += computedAmount;
    else if (exp.category === 'Água') byCategory.waterReplacement += computedAmount;
    else if (
      exp.category === 'Administração' ||
      exp.category === 'Seguros e Licenças'
    ) {
      byCategory.admin += computedAmount;
    } else {
      byCategory.other += computedAmount;
    }

    auditRows.push({
      id: exp.id,
      name: exp.name,
      category: exp.category,
      costCenter: exp.costCenter,
      classification: exp.classification,
      periodicity: exp.periodicity,
      incidenceRule: exp.incidenceRule,
      sizingCriteria: exp.sizingCriteria ?? 'Manual / configurado',
      validationStatus: valStatus,
      competenceMonth: month + exp.competenceOffset,
      paymentMonth: month + exp.paymentDelayMonths,
      origin: exp.origin,
      configured: exp.configured,
      enabled: exp.enabled,
      amount: computedAmount,
    });
  }

  return {
    auditRows,
    pendingCount,
    pendingValidationCount,
    confirmedExpenses,
    pendingValidationExpenses,
    fixedExpenses,
    variableExpenses,
    byCategory,
  };
}

// S-curve normalized weight progression fractions across 6 phases (10g -> 800g)
const CYCLE_WEIGHT_FRACTIONS = [0, 0.045, 0.15, 0.32, 0.54, 0.78, 1.0];

function getNormalizedCurveFraction(progress01: number): number {
  const clamped = Math.max(0, Math.min(1, progress01));
  const scaled = clamped * (CYCLE_WEIGHT_FRACTIONS.length - 1);
  const idx = Math.floor(scaled);
  const rem = scaled - idx;
  if (idx >= CYCLE_WEIGHT_FRACTIONS.length - 1) return 1.0;
  return (
    CYCLE_WEIGHT_FRACTIONS[idx] +
    rem * (CYCLE_WEIGHT_FRACTIONS[idx + 1] - CYCLE_WEIGHT_FRACTIONS[idx])
  );
}

interface InternalTankState {
  tankId: string;
  acquisitionMonth: number;
  builtMonth: number;
  installedMonth: number;
  readyMonth: number;
  sanitaryPrepMonth: number | null;
  sanitaryPrepRemaining: number;
  hasHarvestedBefore: boolean;
  lastHarvestMonth: number | null;
  nextRestockMonth: number | null;
  cumulativeFeedKg: number;
}

interface QueuedReplacement {
  stockMonth: number;
  tankIds: string[];
  fingerlingsCount: number;
  cycleNumber: number;
  parentCohortId: number;
}

export function runExpansionSimulation(rawState: ExpansionState): {
  rows: SimRow[];
  cohorts: Cohort[];
  constrainedMonths: number;
  tanksHistory: TankHistoryRecord[];
  events: ProductionEvent[];
  breakEvenMonth: number | null;
  summary: SimulationSummary;
} {
  const state = migrateExpansionState(rawState);
  const rows: SimRow[] = [];
  const cohorts: Cohort[] = [];
  const pipeline: PipelineBatch[] = [];
  const queuedReplacements: QueuedReplacement[] = [];
  const events: ProductionEvent[] = [];

  let nextEventSeq = 1;
  const emitEvent = (ev: Omit<ProductionEvent, 'id'>): string => {
    const id = `EV-${String(nextEventSeq++).padStart(6, '0')}`;
    events.push({ id, ...ev });
    return id;
  };

  const tankUnitsState: InternalTankState[] = [];
  for (let i = 1; i <= state.initialBuiltTanks; i++) {
    const tid = formatTankId(i);
    tankUnitsState.push({
      tankId: tid,
      acquisitionMonth: 1,
      builtMonth: 1,
      installedMonth: 1,
      readyMonth: 1,
      sanitaryPrepMonth: 1,
      sanitaryPrepRemaining: 0,
      hasHarvestedBefore: false,
      lastHarvestMonth: null,
      nextRestockMonth: null,
      cumulativeFeedKg: 0,
    });
    if (!state.legacySingleCohortMode) {
      emitEvent({
        tankId: tid,
        batchCode: null,
        cohortId: null,
        date: formatMonthDateLabel(state.projectStartDate, 1),
        month: 1,
        type: 'TANK_IMPLANTATION',
        quantity: state.tankVolumeM3,
        unit: 'm³',
        financialValueBRL: 0,
        parentEventId: null,
        description: `Tanque ${tid} (${state.tankVolumeM3} m³) implantado e disponível desde o Mês 1 (sem CAPEX adicional).`,
      });
    }
  }

  let nextTankSeq = state.initialBuiltTanks + 1;
  let nextCohortId = 1;
  let builtTanks = state.initialBuiltTanks;
  let installedTanks = state.initialBuiltTanks;
  let readyTanksTotal = state.initialBuiltTanks;
  let cumulativePlannedBuiltTanks = state.initialBuiltTanks;
  let cumulativeDeferredTanks = 0;
  let cumulativePurchasedTanks = 0;
  let cumulativeInvestment = 0;
  let cumulativeExtraCapex = 0;
  let cumulativeCapex = 0;
  let cumulativeExternalFinancing = 0;
  let cumulativeAportes = 0;
  let cumulativeTotalOpex = 0;
  let cumulativeOpResult = 0;
  let cumulativeNetResult = 0;
  let cumulativeCapitalNeed = 0;
  let cashReserve = Math.max(0, state.initialCashBalance ?? 0);
  let constrainedMonths = 0;
  let breakEvenMonth: number | null = null;
  let firstPositiveMonthlyOpResultMonth: number | null = null;
  let firstPositiveCumulativeOpResultMonth: number | null = null;
  let firstPositiveMonthlyCashFlowMonth: number | null = null;
  let firstPositiveCashBalanceMonth: number | null = null;
  let firstRevenueCoversOpexMonth: number | null = null;
  let firstResultCoversOpexAndCapexMonth: number | null = null;
  const selectedBreakEvenDef: BreakEvenDefinition =
    state.breakEvenDefinition || 'cumulative_op_result';

  // Cash vs Accrual scheduling buffers
  const scheduledReceipts = new Map<number, number>();
  const scheduledFeedPayments = new Map<number, number>();
  const scheduledOtherPayments = new Map<number, number>();
  let cumulativeGrossRevenue = 0;
  let cumulativeCashReceipts = 0;
  let cumulativePayablesAccrued = 0;
  let cumulativePayablesPaid = 0;

  const effectiveDensity = Math.min(
    Math.max(1, state.maxOperationalDensityKgM3),
    Math.max(1, state.effectiveDensityKgM3)
  );
  const tankCapacityBiomassKg = Math.max(100, state.tankVolumeM3) * effectiveDensity;
  const maxBiologicalFishWeightG = Math.max(
    state.targetHarvestWeightG * 1.25,
    state.desiredHarvestWeightG * 1.25,
    800
  );
  const growoutMonths = state.growoutDays
    ? Math.max(2, Math.ceil(state.growoutDays / 30))
    : Math.max(2, Math.round(state.growoutMonths));

  const effectiveCycleSurvival = state.legacySingleCohortMode
    ? Math.pow(
        Math.max(0.5, Math.min(1, state.monthlySurvivalPct / 100)),
        Math.max(1, growoutMonths - 1)
      )
    : Math.max(0.4, Math.min(1, state.cycleSurvivalPct / 100));

  const desiredMarketFishPerTank = state.legacySingleCohortMode
    ? (tankCapacityBiomassKg * 1000) / Math.max(100, state.desiredHarvestWeightG)
    : state.initialFingerlingsPerTank * effectiveCycleSurvival;

  const effectiveFingerlingPrice = state.fingerlingPriceConfigured
    ? Math.max(0, state.opexConfig.fingerlingPrice)
    : 0;

  const tempFactor = state.useTemperatureFactor
    ? Math.max(0.5, Math.min(1.15, 1 + (state.temperatureC - 28) * 0.04))
    : 1.0;
  const days = Math.max(1, state.feedingDaysPerMonth);

  const spawnTankCohort = (opts: {
    tankIds: string[];
    stockingMonth: number;
    growthStartMonth: number;
    fingerlings: number;
    cycleNumber: number;
    cycleDurationMonths: number;
    parentCohortId: number | null;
    isReplacementBatch: boolean;
    parentEventId?: string | null;
  }): Cohort => {
    const cid = nextCohortId++;
    const batchCode = `LOTE-${String(cid).padStart(3, '0')}`;
    const cycleDur = Math.max(2, Math.round(opts.cycleDurationMonths));
    const plannedHarvestMonth = state.legacySingleCohortMode
      ? opts.growthStartMonth + cycleDur - 1
      : opts.growthStartMonth + cycleDur;
    const estMonth = plannedHarvestMonth;
    const initialBio = (opts.fingerlings * state.initialWeightG) / 1000;
    const fingerlingCost = opts.fingerlings * effectiveFingerlingPrice;
    const newCohort: Cohort = {
      id: cid,
      batchCode,
      originTankIds: opts.tankIds,
      originTankLabel: formatTankLabel(opts.tankIds),
      stockingMonth: opts.stockingMonth,
      growthStartMonth: opts.growthStartMonth,
      stockingDate: formatMonthDateLabel(state.projectStartDate, opts.stockingMonth),
      cycleNumber: opts.cycleNumber,
      cycleDurationMonths: cycleDur,
      plannedHarvestMonth,
      parentCohortId: opts.parentCohortId,
      isReplacementBatch: opts.isReplacementBatch,
      tankCount: opts.tankIds.length,
      initialFingerlings: opts.fingerlings,
      initialFingerlingsPerTank: Math.round(
        opts.fingerlings / Math.max(1, opts.tankIds.length)
      ),
      initialWeightG: state.initialWeightG,
      aliveFishTotal: opts.fingerlings,
      cumulativeSurvivalPct: 100,
      cumulativeMortalityFish: 0,
      currentAvgWeightG: state.initialWeightG,
      liveBiomassKg: initialBio,
      estimatedCommercialMonth: estMonth,
      estimatedCommercialDate: formatMonthDateLabel(state.projectStartDate, estMonth),
      harvestHistory: [],
      costHistory: {
        totalFeedKg: 0,
        totalFeedCost: 0,
        totalFingerlingCost: fingerlingCost,
        totalEnergyCost: 0,
      },
      status: 'active',
      closedMonth: null,
    };
    cohorts.push(newCohort);

    if (!state.legacySingleCohortMode) {
      const dateStr = formatMonthDateLabel(state.projectStartDate, opts.stockingMonth);
      for (const tid of opts.tankIds) {
        const stockEvId = emitEvent({
          tankId: tid,
          batchCode,
          cohortId: cid,
          date: dateStr,
          month: opts.stockingMonth,
          type: opts.isReplacementBatch ? 'RESTOCKING' : 'INITIAL_STOCKING',
          quantity: Math.round(opts.fingerlings / Math.max(1, opts.tankIds.length)),
          unit: 'alevinos',
          financialValueBRL: fingerlingCost / Math.max(1, opts.tankIds.length),
          parentEventId: opts.parentEventId ?? null,
          description: `${opts.isReplacementBatch ? 'Repovoamento' : 'Povoamento inicial'} do ${tid} (${batchCode}, Ciclo ${opts.cycleNumber}) com ${Math.round(opts.fingerlings / Math.max(1, opts.tankIds.length)).toLocaleString('pt-BR')} alevinos.`,
        });
        emitEvent({
          tankId: tid,
          batchCode,
          cohortId: cid,
          date: dateStr,
          month: opts.stockingMonth,
          type: 'BATCH_START',
          quantity: initialBio / Math.max(1, opts.tankIds.length),
          unit: 'kg',
          financialValueBRL: 0,
          parentEventId: stockEvId,
          description: `Início da engorda do ${batchCode} (${tid}), ciclo de ${cycleDur} meses.`,
        });
        emitEvent({
          tankId: tid,
          batchCode,
          cohortId: cid,
          date: formatMonthDateLabel(state.projectStartDate, plannedHarvestMonth),
          month: plannedHarvestMonth,
          type: 'NEXT_HARVEST_FORECAST',
          quantity: desiredMarketFishPerTank * (state.desiredHarvestWeightG / 1000),
          unit: 'kg',
          financialValueBRL: 0,
          parentEventId: stockEvId,
          description: `Previsão de despesca do ${batchCode} (${tid}) no Mês ${plannedHarvestMonth}.`,
        });
      }
    }

    return newCohort;
  };

  for (let m = 1; m <= state.horizon; m++) {
    const cap = monthlyPurchaseCap(m, state.initialCap, state.accelInterval);
    const calendarLabel = formatMonthDateLabel(state.projectStartDate, m);
    const openingCashReserve = cashReserve;

    // Planned physical schedule (independent of working capital blocks)
    const plannedNewTanks =
      m >= 12 ? Math.min(cap, Math.max(0, state.maxTanks - cumulativePlannedBuiltTanks)) : 0;
    cumulativePlannedBuiltTanks += plannedNewTanks;
    const plannedBuiltTanks = cumulativePlannedBuiltTanks;

    // 1. Process delayed pipeline arrivals (built/installed/ready at start of Month m)
    let newlyBuiltThisMonth = 0;
    let readyNewlyThisMonth = 0;
    for (const batch of pipeline) {
      if (batch.builtMonth === m && batch.purchaseMonth < m) {
        newlyBuiltThisMonth += batch.count;
      }
      if (batch.readyMonth === m && batch.purchaseMonth < m) {
        readyNewlyThisMonth += batch.count;
        for (let k = 0; k < batch.count; k++) {
          const newTid = formatTankId(nextTankSeq++);
          tankUnitsState.push({
            tankId: newTid,
            acquisitionMonth: batch.purchaseMonth,
            builtMonth: batch.builtMonth,
            installedMonth: batch.builtMonth,
            readyMonth: batch.readyMonth,
            sanitaryPrepMonth: batch.readyMonth > batch.builtMonth ? batch.readyMonth : null,
            sanitaryPrepRemaining: 0,
            hasHarvestedBefore: false,
            lastHarvestMonth: null,
            nextRestockMonth: null,
            cumulativeFeedKg: 0,
          });
          if (!state.legacySingleCohortMode) {
            emitEvent({
              tankId: newTid,
              batchCode: null,
              cohortId: null,
              date: calendarLabel,
              month: m,
              type: 'TANK_IMPLANTATION',
              quantity: state.tankVolumeM3,
              unit: 'm³',
              financialValueBRL: state.tankCost,
              parentEventId: null,
              description: `Tanque ${newTid} concluído e disponível no Mês ${m} (adquirido em M${batch.purchaseMonth}).`,
            });
          }
        }
      }
    }
    builtTanks += newlyBuiltThisMonth;
    installedTanks += newlyBuiltThisMonth;
    readyTanksTotal += readyNewlyThisMonth;

    const getActiveCohortsInTank = (tankId: string) =>
      cohorts.filter((c) => c.status === 'active' && c.originTankIds.includes(tankId));

    // Track opening carried biomass & start-of-month harvest (Non-Legacy Mode)
    const carriedCohortsAtStart = cohorts.filter((c) => c.status === 'active');
    const openingCarriedBioMap = new Map<number, number>();
    for (const c of carriedCohortsAtStart) {
      openingCarriedBioMap.set(c.id, c.liveBiomassKg);
    }

    let totalInitialBiomassKg = 0;
    let totalMortalityBiomassKg = 0;
    let totalGrowthBiomassKg = 0;
    let totalRestockedBiomassKg = 0;
    let totalPreHarvestBiomassKg = 0;
    let totalLiveBiomassKg = 0;
    let totalFeedKg = 0;
    let totalFeedCost = 0;
    let totalHarvestKg = 0;
    let totalRevenue = 0;
    let totalHarvestedFishCount = 0;
    let totalLegacyRestockedFishCount = 0;
    let totalAliveFish = 0;
    let totalMortalityFish = 0;
    let neededRestockFingerlings = 0;
    let actualRestockedFingerlings = 0;
    let restockingFingerlings = 0;
    let newReplacementCohortsCount = 0;
    let closedCohortsCount = 0;
    let harvestBatchesCount = 0;

    const cohortSnapshots: CohortSnapshot[] = [];
    const tankHarvestMap = new Map<string, number>();
    const tankHarvestRevenueMap = new Map<string, number>();
    const harvestedTanksSet = new Set<string>();
    const readyTanksSet = new Set<string>();
    const restockedByTank = new Map<string, number>();
    const startOfMonthPartialHarvestKg = new Map<number, number>();

    // Planned harvest target for Month m (reference)
    const plannedHarvestKg = state.legacySingleCohortMode
      ? (Math.max(1, carriedCohortsAtStart.reduce((s, c) => s + c.tankCount, 0)) / 10) *
        state.monthlyHarvestTargetKg
      : state.harvestTargetMode === 'fixed_monthly'
        ? state.monthlyHarvestTargetKg
        : (Math.max(1, carriedCohortsAtStart.length) / 10) * state.monthlyHarvestTargetKg;

    let commercialBiomassAvailableAtStartKg = 0;

    // 1B. Start-of-Month Harvest & Next-Day Restocking (Non-Legacy Mode)
    if (!state.legacySingleCohortMode) {
      const startCandidates = carriedCohortsAtStart
        .filter((c) => {
          const ageCompletedAtStart = m - c.growthStartMonth;
          return (
            m >= c.plannedHarvestMonth &&
            ageCompletedAtStart >= c.cycleDurationMonths &&
            c.currentAvgWeightG >= state.minCommercialWeightG &&
            c.liveBiomassKg > 0.5
          );
        })
        .sort((a, b) =>
          a.stockingMonth !== b.stockingMonth
            ? a.stockingMonth - b.stockingMonth
            : a.id - b.id
        );

      for (const c of startCandidates) {
        commercialBiomassAvailableAtStartKg += c.liveBiomassKg;
        for (const tid of c.originTankIds) readyTanksSet.add(tid);
      }

      let allocatedStartHarvestKg = 0;
      for (const c of startCandidates) {
        if (harvestBatchesCount >= state.maxHarvestsPerMonth) break;

        const openingBio = c.liveBiomassKg;
        const openingFish = c.aliveFishTotal;
        const avgWeightG =
          openingFish > 0
            ? (openingBio * 1000) / openingFish
            : state.desiredHarvestWeightG;

        let takeKg = openingBio;
        if (state.harvestStrategy === 'partial') {
          const hRate = Math.max(0.05, Math.min(1, state.harvestRatePct / 100));
          const rawCandidate =
            state.harvestMethod === 'live_biomass'
              ? openingBio * hRate
              : c.tankCount * tankCapacityBiomassKg * hRate;
          takeKg = Math.min(openingBio, rawCandidate);
          if (state.harvestTargetMode === 'fixed_monthly') {
            const remainingNeed = Math.max(0, plannedHarvestKg - allocatedStartHarvestKg);
            if (remainingNeed <= 0.01) break;
            takeKg = Math.min(takeKg, remainingNeed);
          }
          if (openingBio - takeKg <= c.tankCount * tankCapacityBiomassKg * 0.15) {
            takeKg = openingBio;
          }
        }

        if (takeKg <= 0.01) continue;

        const harvestedFish = Math.min(openingFish, (takeKg * 1000) / Math.max(1, avgWeightG));
        const rev = takeKg * state.fishPrice;
        allocatedStartHarvestKg += takeKg;
        harvestBatchesCount++;
        totalHarvestKg += takeKg;
        totalRevenue += rev;
        totalHarvestedFishCount += Math.round(harvestedFish);

        c.harvestHistory.push({
          month: m,
          harvestKg: takeKg,
          harvestedFish: Math.round(harvestedFish),
          avgWeightG,
          revenue: rev,
        });

        for (const tid of c.originTankIds) {
          harvestedTanksSet.add(tid);
          tankHarvestMap.set(
            tid,
            (tankHarvestMap.get(tid) || 0) + takeKg / Math.max(1, c.tankCount)
          );
          tankHarvestRevenueMap.set(
            tid,
            (tankHarvestRevenueMap.get(tid) || 0) + rev / Math.max(1, c.tankCount)
          );
          const tu = tankUnitsState.find((t) => t.tankId === tid);
          if (tu) {
            tu.hasHarvestedBefore = true;
            tu.lastHarvestMonth = m;
          }
          const hEvId = emitEvent({
            tankId: tid,
            batchCode: c.batchCode,
            cohortId: c.id,
            date: calendarLabel,
            month: m,
            type: 'HARVEST',
            quantity: takeKg / Math.max(1, c.tankCount),
            unit: 'kg',
            financialValueBRL: rev / Math.max(1, c.tankCount),
            parentEventId: null,
            description: `Despesca do ${c.batchCode} (${tid}) no início do Mês ${m}: ${(takeKg / Math.max(1, c.tankCount)).toFixed(1)} kg (${Math.round(harvestedFish / Math.max(1, c.tankCount)).toLocaleString('pt-BR')} peixes @ ${avgWeightG.toFixed(0)}g).`,
          });
          emitEvent({
            tankId: tid,
            batchCode: c.batchCode,
            cohortId: c.id,
            date: calendarLabel,
            month: m,
            type: 'REVENUE_RECORD',
            quantity: takeKg / Math.max(1, c.tankCount),
            unit: 'kg',
            financialValueBRL: rev / Math.max(1, c.tankCount),
            parentEventId: hEvId,
            description: `Receita bruta de despesca (${c.batchCode} / ${tid}).`,
          });
        }

        const remainingFish = Math.max(0, openingFish - harvestedFish);
        const remainingBio = Math.max(0, openingBio - takeKg);
        const isDepleted = remainingFish < 1 || remainingBio < 0.5;

        if (isDepleted) {
          totalInitialBiomassKg += openingBio;
          totalPreHarvestBiomassKg += openingBio;
          c.aliveFishTotal = 0;
          c.liveBiomassKg = 0;
          c.currentAvgWeightG = 0;
          c.status = 'closed';
          c.closedMonth = m;
          closedCohortsCount++;

          const closeEvIds: Record<string, string> = {};
          for (const tid of c.originTankIds) {
            closeEvIds[tid] = emitEvent({
              tankId: tid,
              batchCode: c.batchCode,
              cohortId: c.id,
              date: calendarLabel,
              month: m,
              type: 'BATCH_CLOSE',
              quantity: takeKg / Math.max(1, c.tankCount),
              unit: 'kg',
              financialValueBRL: 0,
              parentEventId: null,
              description: `Encerramento do ${c.batchCode} (${tid}) no Mês ${m} após ${c.cycleDurationMonths} meses de engorda.`,
            });
          }

          cohortSnapshots.push({
            id: c.id,
            batchCode: c.batchCode,
            originTankIds: [...c.originTankIds],
            originTankLabel: c.originTankLabel,
            stockingMonth: c.stockingMonth,
            stockingDate: c.stockingDate,
            cycleNumber: c.cycleNumber,
            parentCohortId: c.parentCohortId,
            isReplacementBatch: c.isReplacementBatch,
            age: c.cycleDurationMonths,
            tankCount: c.tankCount,
            initialFingerlings: c.initialFingerlings,
            initialFingerlingsPerTank: c.initialFingerlingsPerTank,
            initialWeightG: c.initialWeightG,
            initialFish: Math.round(openingFish),
            mortalityFish: 0,
            cumulativeMortalityFish: Math.round(c.cumulativeMortalityFish),
            harvestedFish: Math.round(harvestedFish),
            restockedFish: 0,
            aliveFishTotal: 0,
            cumulativeSurvivalPct: c.cumulativeSurvivalPct,
            avgWeightG,
            initialBiomassKg: openingBio,
            mortalityBiomassKg: 0,
            biomassGainKg: 0,
            restockedBiomassKg: 0,
            preHarvestBiomassKg: openingBio,
            biomassPerTankKg: 0,
            totalBiomassKg: 0,
            feedType: 'Ciclo encerrado na despesca',
            feedPriceUsed: 0,
            dailyRatePctUsed: 0,
            dailyFeedKg: 0,
            feedKg: 0,
            feedCost: 0,
            fcaUsed: state.fca,
            impliedFca: state.fca,
            estimatedCommercialMonth: c.estimatedCommercialMonth,
            estimatedCommercialDate: c.estimatedCommercialDate,
            eligibleForHarvest: true,
            harvestPct: 100,
            harvestKg: takeKg,
            harvestRevenue: rev,
            harvestHistory: [...c.harvestHistory],
            costHistory: { ...c.costHistory },
            attributableEnergyCost: 0,
            attributableTotalCost: 0,
            phaseLabel: 'Ciclo encerrado',
            status: 'closed',
          });

          if (state.continuousRestocking) {
            const neededPerTank = Math.round(
              desiredMarketFishPerTank / Math.max(0.4, effectiveCycleSurvival)
            );
            const neededFingerlings = c.tankCount * neededPerTank;
            neededRestockFingerlings += neededFingerlings;
            const prepDelay = Math.max(0, state.cycleSanitaryPrepMonths);

            if (prepDelay === 0) {
              // Next-day restocking (Day +1): starts growth IN THIS SAME MONTH m (e.g. Day 151 = start of M6)
              for (const tid of c.originTankIds) {
                spawnTankCohort({
                  tankIds: [tid],
                  stockingMonth: m,
                  growthStartMonth: m,
                  fingerlings: neededPerTank,
                  cycleNumber: c.cycleNumber + 1,
                  cycleDurationMonths: growoutMonths,
                  parentCohortId: c.id,
                  isReplacementBatch: true,
                  parentEventId: closeEvIds[tid],
                });
                restockedByTank.set(tid, (restockedByTank.get(tid) || 0) + neededPerTank);
                const tu = tankUnitsState.find((t) => t.tankId === tid);
                if (tu) {
                  tu.sanitaryPrepMonth = m;
                  tu.nextRestockMonth = m;
                }
                newReplacementCohortsCount++;
              }
              actualRestockedFingerlings += neededFingerlings;
              restockingFingerlings += neededFingerlings;
            } else {
              for (const tid of c.originTankIds) {
                const tu = tankUnitsState.find((t) => t.tankId === tid);
                if (tu) {
                  tu.sanitaryPrepRemaining = Math.max(tu.sanitaryPrepRemaining, prepDelay);
                  tu.sanitaryPrepMonth = m + 1;
                  tu.nextRestockMonth = m + 1 + prepDelay;
                }
              }
              queuedReplacements.push({
                stockMonth: m + 1 + prepDelay,
                tankIds: [...c.originTankIds],
                fingerlingsCount: neededFingerlings,
                cycleNumber: c.cycleNumber + 1,
                parentCohortId: c.id,
              });
            }
          }
        } else {
          // Partial harvest at start of month: remaining fish continue growing during month m
          startOfMonthPartialHarvestKg.set(c.id, takeKg);
          c.aliveFishTotal = remainingFish;
          c.liveBiomassKg = remainingBio;
          c.currentAvgWeightG =
            remainingFish > 0 ? (remainingBio * 1000) / remainingFish : avgWeightG;
        }
      }
    }

    // 2A. Execute queued replacements scheduled for Month m (when sanitary prep > 0)
    if (!state.legacySingleCohortMode && state.continuousRestocking) {
      const dueIndices: number[] = [];
      for (let idx = 0; idx < queuedReplacements.length; idx++) {
        if (queuedReplacements[idx].stockMonth <= m) {
          dueIndices.push(idx);
        }
      }

      for (let i = dueIndices.length - 1; i >= 0; i--) {
        const req = queuedReplacements.splice(dueIndices[i], 1)[0];
        const readyGroupTanks = req.tankIds.filter((tid) => {
          const tu = tankUnitsState.find((t) => t.tankId === tid);
          return tu && tu.readyMonth <= m && tu.sanitaryPrepRemaining === 0;
        });
        if (readyGroupTanks.length === 0) continue;

        let totalOccupiedFishSlots = 0;
        for (const tid of readyGroupTanks) {
          const tankCohorts = getActiveCohortsInTank(tid);
          const fishInTank = tankCohorts.reduce(
            (s, c) => s + c.aliveFishTotal / Math.max(1, c.tankCount),
            0
          );
          totalOccupiedFishSlots += fishInTank;
        }
        const maxGroupMarketSlots = readyGroupTanks.length * desiredMarketFishPerTank;
        const freeSlots = Math.max(0, maxGroupMarketSlots - totalOccupiedFishSlots);
        const maxAllowedFingerlings = Math.round(
          freeSlots / Math.max(0.4, effectiveCycleSurvival)
        );
        const stockedFingerlings = Math.min(req.fingerlingsCount, maxAllowedFingerlings);

        if (stockedFingerlings >= 50) {
          const perTank = Math.round(stockedFingerlings / readyGroupTanks.length);
          for (const tid of readyGroupTanks) {
            spawnTankCohort({
              tankIds: [tid],
              stockingMonth: m,
              growthStartMonth: m,
              fingerlings: perTank,
              cycleNumber: req.cycleNumber,
              cycleDurationMonths: growoutMonths,
              parentCohortId: req.parentCohortId,
              isReplacementBatch: true,
            });
            restockedByTank.set(tid, (restockedByTank.get(tid) || 0) + perTank);
            const tu = tankUnitsState.find((t) => t.tankId === tid);
            if (tu) tu.nextRestockMonth = null;
            newReplacementCohortsCount++;
          }
          actualRestockedFingerlings += stockedFingerlings;
          restockingFingerlings += stockedFingerlings;
        }
      }
    }

    // Tanks reserved for future sanitary-prep restocking are NOT treated as idle expansion tanks
    const reservedForRestockSet = new Set<string>();
    for (const qr of queuedReplacements) {
      for (const tid of qr.tankIds) reservedForRestockSet.add(tid);
    }

    const emptyReadyTanks = tankUnitsState.filter(
      (t) =>
        t.readyMonth <= m &&
        t.sanitaryPrepRemaining === 0 &&
        !reservedForRestockSet.has(t.tankId) &&
        getActiveCohortsInTank(t.tankId).length === 0
    );
    const availableBeforeStocking = emptyReadyTanks.length;

    // 2B. Stocking NEW empty tanks at start of month (M1-M11 schedule + delayed pipeline tanks ready in m)
    let newlyPopulatedTanks = 0;
    let initialStockingFingerlings = 0;
    let expansionStockingFingerlings = 0;
    const isInitialWindow = m <= state.initialStockingSchedule.length;

    if (isInitialWindow) {
      const scheduled = Math.max(0, Math.floor(state.initialStockingSchedule[m - 1] || 0));
      newlyPopulatedTanks = Math.min(scheduled, availableBeforeStocking);
    } else if (m >= state.expansionStockingStartMonth) {
      const batchSize = Math.max(1, state.expansionBatchSize);
      if (availableBeforeStocking >= batchSize) {
        newlyPopulatedTanks =
          Math.floor(availableBeforeStocking / batchSize) * batchSize;
      } else if (availableBeforeStocking > 0 && readyTanksTotal >= state.maxTanks) {
        newlyPopulatedTanks = availableBeforeStocking;
      }
    }

    const stockedNewTankIds: string[] = [];
    if (newlyPopulatedTanks > 0) {
      const chosenTanks = emptyReadyTanks.slice(0, newlyPopulatedTanks);
      const tankIds = chosenTanks.map((t) => t.tankId);
      stockedNewTankIds.push(...tankIds);

      if (state.legacySingleCohortMode) {
        const initialFish = newlyPopulatedTanks * state.initialFingerlingsPerTank;
        spawnTankCohort({
          tankIds,
          stockingMonth: m,
          growthStartMonth: m,
          fingerlings: initialFish,
          cycleNumber: 1,
          cycleDurationMonths: growoutMonths,
          parentCohortId: null,
          isReplacementBatch: false,
        });
        initialStockingFingerlings += initialFish;
      } else {
        // Initial 10 tanks stocked M1..M5 harvest based on firstCycleDays (e.g. 150d = 5m, 180d = 6m) or firstHarvestMonth
        const initialCycleDur = state.firstCycleDays
          ? Math.max(2, Math.ceil(state.firstCycleDays / 30))
          : Math.max(2, Math.round((state.firstHarvestMonth ?? 7) - 1));
        const cohortDuration = m <= 5 ? initialCycleDur : growoutMonths;
        for (const tid of tankIds) {
          spawnTankCohort({
            tankIds: [tid],
            stockingMonth: m,
            growthStartMonth: m,
            fingerlings: state.initialFingerlingsPerTank,
            cycleNumber: 1,
            cycleDurationMonths: cohortDuration,
            parentCohortId: null,
            isReplacementBatch: false,
          });
          if (isInitialWindow) {
            initialStockingFingerlings += state.initialFingerlingsPerTank;
          } else {
            expansionStockingFingerlings += state.initialFingerlingsPerTank;
          }
        }
      }
    }

    // 2C. Evaluate Expansion Tank Acquisition & Immediate Stocking BEFORE Step 3/4!
    const immediateBuildAndInstall =
      !state.legacySingleCohortMode &&
      state.constructionMonths === 0 &&
      state.prepMonths === 0;

    const totalOwnedTanksBeforePurchase = state.initialBuiltTanks + cumulativePurchasedTanks;
    const desiredExpansionCount =
      m >= 12 && cap > 0 && totalOwnedTanksBeforePurchase < state.maxTanks
        ? Math.min(cap, Math.max(0, state.maxTanks - totalOwnedTanksBeforePurchase))
        : 0;

    // Pre-compute non-expansion baseline cash flows to strictly enforce safety cushion on k=desired..0
    const salesDelay = Math.max(0, Math.round(state.salesReceiptDelayMonths));
    const feedDelay = Math.max(0, Math.round(state.feedPaymentDelayMonths));
    const suppDelay = Math.max(0, Math.round(state.suppliersPaymentDelayMonths));
    const tc = state.taxConfig;

    const extraCapexThisMonth = state.extraInvestments
      .filter((ex) => ex.enabled && ex.month === m && ex.amount > 0)
      .reduce((s, ex) => s + ex.amount, 0);
    const otherRevenuesThisMonth = state.legacySingleCohortMode
      ? 0
      : Math.max(0, state.otherRevenuesMonthly || 0);
    const aporte = m >= state.aporteStartMonth ? state.monthlyAporte : 0;

    // Helper to estimate step 1 feed + energy + variable opex delta for `k` immediate expansion tanks
    const computeImmediateTankStep1Metrics = () => {
      const f = state.initialFingerlingsPerTank;
      const surv1 = Math.pow(effectiveCycleSurvival, 1 / growoutMonths);
      const fishAfterMort1 = f * surv1;
      const curvePt1 =
        state.feedingCurve.find((pt) => pt.age === 1) || state.feedingCurve[0];
      const frac1 = getNormalizedCurveFraction(1 / growoutMonths);
      const targetW1 =
        state.initialWeightG +
        frac1 * Math.max(0, state.desiredHarvestWeightG - state.initialWeightG);
      const initBio1 = (f * state.initialWeightG) / 1000;
      const targetBio1 = Math.min(tankCapacityBiomassKg, (fishAfterMort1 * targetW1) / 1000);
      const fca1 = state.usePhaseFeedPrice ? curvePt1.phaseFca : state.fca;
      const feedKg1 =
        state.feedMethod === 'fca_growth'
          ? Math.max(0, targetBio1 - initBio1) * Math.max(0.5, fca1)
          : ((initBio1 * curvePt1.dailyRatePct * tempFactor) / 100) * days;
      const feedPrice1 = state.usePhaseFeedPrice ? curvePt1.phaseFeedPrice : state.feedCost;
      return {
        feedCostPerTank: feedKg1 * feedPrice1,
        fingerlingCostPerTank: f * effectiveFingerlingPrice,
      };
    };

    const basePopulatedIds = new Set<string>();
    for (const c of cohorts) {
      if (c.status === 'active') {
        for (const tid of c.originTankIds) basePopulatedIds.add(tid);
      }
    }
    const basePopulatedCount = basePopulatedIds.size;

    // Helper that simulates exact biological + financial totals if `kImmediate` tanks are added now
    // (Note: only used to test k = desired..0 when desiredExpansionCount > 0 and immediateBuildAndInstall)
    let purchasedExpansionTanks = 0;
    let blockedByCash = false;
    let expansionDelayReason: string | null = null;

    if (desiredExpansionCount > 0 && !state.legacySingleCohortMode) {
      const remainingToMax = Math.max(0, state.maxTanks - totalOwnedTanksBeforePurchase);
      const desired = Math.min(cap, remainingToMax);

      if (state.expansionScheduleMode === 'planned' && !state.legacySingleCohortMode) {
        purchasedExpansionTanks = desired;
      } else {
        // Cash-constrained check: test k from desired down to 0
        const baseEnergy = calculateEquipmentEnergy(
          state.equipment,
          m,
          basePopulatedCount,
          state.tanksPerSector,
          state.energyTariff,
          Boolean(state.scaleSharedEnergyWithOccupancy),
          state.initialBuiltTanks,
          undefined,
          false,
          state.tanksPerPlant ?? 25
        );
        const baseExp = evaluateExpenseItems(
          state.expenses,
          m,
          basePopulatedCount,
          builtTanks
        );

        // Estimate base active feed cost for month m (only needed accurately when cash is near reserve)
        let baseFeedCostEstimate = 0;
        for (const c of cohorts) {
          if (c.status !== 'active') continue;
          const age = m >= c.growthStartMonth ? m - c.growthStartMonth + 1 : 0;
          if (age <= 0) continue;
          const cCycleDur = c.cycleDurationMonths || growoutMonths;
          const cStepSurv = state.legacySingleCohortMode
            ? Math.pow(effectiveCycleSurvival, 1 / Math.max(1, growoutMonths - 1))
            : Math.pow(effectiveCycleSurvival, 1 / cCycleDur);
          const fishAfterMort = c.aliveFishTotal * cStepSurv;
          const cp =
            state.feedingCurve.find((pt) => pt.age === Math.min(7, Math.max(1, age))) ||
            state.feedingCurve[state.feedingCurve.length - 1];
          const fp = state.usePhaseFeedPrice ? cp.phaseFeedPrice : state.feedCost;
          const fcaU = state.usePhaseFeedPrice ? cp.phaseFca : state.fca;
          let fKg = 0;
          if (state.feedMethod === 'fca_growth' && age <= cCycleDur) {
            const frac = getNormalizedCurveFraction(age / cCycleDur);
            const tW =
              c.initialWeightG +
              frac * Math.max(0, state.desiredHarvestWeightG - c.initialWeightG);
            const tBio = Math.min(c.tankCount * tankCapacityBiomassKg, (fishAfterMort * tW) / 1000);
            fKg = Math.max(0, tBio - c.liveBiomassKg) * Math.max(0.5, fcaU);
          } else {
            const rPct = cp.dailyRatePct * tempFactor;
            fKg = ((c.liveBiomassKg * rPct) / 100) * days;
          }
          baseFeedCostEstimate += fKg * fp;
        }

        const step1TankEst = computeImmediateTankStep1Metrics();

        for (let k = desired; k >= 0; k--) {
          const addPop = immediateBuildAndInstall && m >= state.expansionStockingStartMonth ? k : 0;
          const addBuilt = immediateBuildAndInstall ? k : 0;
          const candEnergy =
            addPop > 0
              ? calculateEquipmentEnergy(
                  state.equipment,
                  m,
                  basePopulatedCount + addPop,
                  state.tanksPerSector,
                  state.energyTariff,
                  Boolean(state.scaleSharedEnergyWithOccupancy),
                  state.initialBuiltTanks,
                  undefined,
                  false,
                  state.tanksPerPlant ?? 25
                )
              : baseEnergy;
          const candExp =
            addPop > 0 || addBuilt > 0
              ? evaluateExpenseItems(
                  state.expenses,
                  m,
                  basePopulatedCount + addPop,
                  builtTanks + addBuilt
                )
              : baseExp;

          const candFeedCost = baseFeedCostEstimate + addPop * step1TankEst.feedCostPerTank;
          const candFingerlingCost =
            (initialStockingFingerlings + restockingFingerlings + expansionStockingFingerlings) *
              effectiveFingerlingPrice +
            addPop * step1TankEst.fingerlingCostPerTank;

          const candTotalOpex =
            candFeedCost +
            candEnergy.totalCost +
            candFingerlingCost +
            candExp.fixedExpenses +
            candExp.variableExpenses;

          // Estimate revenue for M7+ if start-of-month harvest already happened (totalRevenue)
          // Note: legacy mode may have end-of-month harvest revenue not yet known; in legacy mode keep prior pre-capex logic
          const estGrossRev = totalRevenue + otherRevenuesThisMonth;
          const estOpRes = estGrossRev - candTotalOpex;
          const estTaxes =
            tc.configured && tc.ratePct > 0
              ? tc.taxBase === 'gross_revenue'
                ? estGrossRev * (tc.ratePct / 100)
                : Math.max(0, estOpRes) * (tc.ratePct / 100)
              : 0;
          const estFin = tc.financialExpensesMonthly;

          const candReceipt =
            (scheduledReceipts.get(m) || 0) + (salesDelay === 0 ? estGrossRev : 0);
          const candFeedPay =
            (scheduledFeedPayments.get(m) || 0) + (feedDelay === 0 ? candFeedCost : 0);
          const candOtherOblig =
            candTotalOpex - candFeedCost + estTaxes + estFin;
          const candOtherPay =
            (scheduledOtherPayments.get(m) || 0) + (suppDelay === 0 ? candOtherOblig : 0);

          const candCapex = k * state.tankCost + extraCapexThisMonth;
          const rawPreFinCash =
            openingCashReserve +
            aporte +
            candReceipt -
            candFeedPay -
            candOtherPay -
            candCapex;
          const candReserve = Math.max(
            0,
            state.preserveCushion
              ? Math.max(
                  state.minWorkingCapitalFixed,
                  (candTotalOpex + estTaxes + estFin) * state.reserveMonths
                )
              : 0
          );

          if (!state.preserveCushion || !state.blockBelowMin) {
            purchasedExpansionTanks = k;
            break;
          }
          if (k === 0) {
            purchasedExpansionTanks = 0;
            break;
          }
          if (rawPreFinCash + 0.01 >= candReserve && rawPreFinCash >= 0) {
            purchasedExpansionTanks = k;
            break;
          }
        }

        if (purchasedExpansionTanks < desired) {
          blockedByCash = true;
          constrainedMonths++;
          expansionDelayReason =
            purchasedExpansionTanks === 0
              ? `Expansão de +${desired} tq adiada no Mês ${m}: caixa livre insuficiente mantendo reserva de segurança.`
              : `Expansão reduzida no Mês ${m} (+${purchasedExpansionTanks} de +${desired} tq planejados) para preservar capital de giro.`;
        }
      }
    }

    let deferredExpansionTanks = Math.max(0, plannedNewTanks - purchasedExpansionTanks);
    if (!state.legacySingleCohortMode) {
      cumulativeDeferredTanks += deferredExpansionTanks;
    }

    let tankInvestment = purchasedExpansionTanks * state.tankCost;
    let totalCapexThisMonth = tankInvestment + extraCapexThisMonth;
    const immediateStockedTankIds: string[] = [];

    if (purchasedExpansionTanks > 0) {
      const leadTime = Math.max(0, state.constructionMonths + state.prepMonths);
      const builtMonth = m + Math.max(0, state.constructionMonths);
      const readyMonth = m + leadTime;

      if (immediateBuildAndInstall) {
        for (let k = 0; k < purchasedExpansionTanks; k++) {
          const newTid = formatTankId(nextTankSeq++);
          tankUnitsState.push({
            tankId: newTid,
            acquisitionMonth: m,
            builtMonth: m,
            installedMonth: m,
            readyMonth: m,
            sanitaryPrepMonth: m,
            sanitaryPrepRemaining: 0,
            hasHarvestedBefore: false,
            lastHarvestMonth: null,
            nextRestockMonth: null,
            cumulativeFeedKg: 0,
          });
          const impEvId = emitEvent({
            tankId: newTid,
            batchCode: null,
            cohortId: null,
            date: calendarLabel,
            month: m,
            type: 'TANK_IMPLANTATION',
            quantity: state.tankVolumeM3,
            unit: 'm³',
            financialValueBRL: state.tankCost,
            parentEventId: null,
            description: `Implantação imediata do tanque de expansão ${newTid} (${state.tankVolumeM3} m³) no Mês ${m}.`,
          });

          if (m >= state.expansionStockingStartMonth) {
            spawnTankCohort({
              tankIds: [newTid],
              stockingMonth: m,
              growthStartMonth: m,
              fingerlings: state.initialFingerlingsPerTank,
              cycleNumber: 1,
              cycleDurationMonths: growoutMonths,
              parentCohortId: null,
              isReplacementBatch: false,
              parentEventId: impEvId,
            });
            immediateStockedTankIds.push(newTid);
            expansionStockingFingerlings += state.initialFingerlingsPerTank;
          }
        }
        builtTanks += purchasedExpansionTanks;
        installedTanks += purchasedExpansionTanks;
        readyTanksTotal += purchasedExpansionTanks;
        newlyPopulatedTanks += immediateStockedTankIds.length;
      } else {
        pipeline.push({
          purchaseMonth: m,
          count: purchasedExpansionTanks,
          builtMonth,
          readyMonth,
        });
      }

      cumulativePurchasedTanks += purchasedExpansionTanks;
      cumulativeInvestment += tankInvestment;
    }

    cumulativeExtraCapex += extraCapexThisMonth;
    cumulativeCapex += totalCapexThisMonth;

    // Active tanks & per-tank ages during month m
    const populatedTankIdsSet = new Set<string>();
    const tankAgeMap = new Map<string, number>();
    for (const c of cohorts) {
      if (c.status === 'active') {
        const cAge = m >= c.growthStartMonth ? m - c.growthStartMonth + 1 : 1;
        for (const tid of c.originTankIds) {
          populatedTankIdsSet.add(tid);
          tankAgeMap.set(tid, Math.max(tankAgeMap.get(tid) || 0, cAge));
        }
      }
    }
    const populatedDuringMonth = populatedTankIdsSet.size;
    const populatedTankAges = Array.from(tankAgeMap.values());

    // 3. Energy calculation (strictly follows active/populated tanks, batch ages & shared base)
    const energyBreakdown = calculateEquipmentEnergy(
      state.equipment,
      m,
      populatedDuringMonth,
      state.tanksPerSector,
      state.energyTariff,
      Boolean(state.scaleSharedEnergyWithOccupancy),
      state.initialBuiltTanks,
      populatedTankAges,
      Boolean(state.useAgeBasedTankEnergy),
      state.tanksPerPlant ?? 25
    );

    // 4. Biological progression, mortality, feeding & capacity check per active cohort
    const tankLiveBioMap = new Map<string, number>();
    for (const tid of populatedTankIdsSet) {
      tankLiveBioMap.set(tid, 0);
    }

    const activeCohorts = cohorts.filter((c) => c.status === 'active');

    interface PreHarvestCohortEval {
      cohort: Cohort;
      age: number;
      curvePoint: FeedingCurvePoint;
      initialFish: number;
      initialBiomassKg: number;
      carriedOpeningFromPrevMonth: boolean;
      mortalityFish: number;
      mortalityBiomassKg: number;
      fishAfterMort: number;
      preHarvestBiomassKg: number;
      preHarvestAvgWeightG: number;
      cohortFeedKg: number;
      cohortGainKg: number;
      effectiveRatePct: number;
      feedPriceUsed: number;
      feedCost: number;
      fcaUsed: number;
      impliedFca: number;
      eligibleForHarvest: boolean;
      candidateHarvestKg: number;
      hFactor: number;
    }

    const preHarvestEvals: PreHarvestCohortEval[] = [];

    // First pass: apply step mortality
    const mortData = activeCohorts.map((c) => {
      const completedGrowthMonths =
        m >= c.growthStartMonth ? m - c.growthStartMonth + 1 : 0;
      const initialFish = c.aliveFishTotal;
      const initialBiomassKg = c.liveBiomassKg;
      const prevWeightG =
        initialFish > 0 ? (initialBiomassKg * 1000) / initialFish : c.initialWeightG;

      const cCycleDur = c.cycleDurationMonths || growoutMonths;
      const cStepSurv = state.legacySingleCohortMode
        ? Math.max(0.5, Math.min(1, state.monthlySurvivalPct / 100))
        : Math.pow(effectiveCycleSurvival, 1 / Math.max(1, cCycleDur));

      const applyMortality = state.legacySingleCohortMode
        ? completedGrowthMonths > 1
        : completedGrowthMonths >= 1;

      const mortalityFish = applyMortality ? initialFish * (1 - cStepSurv) : 0;
      const mortalityBiomassKg = applyMortality
        ? (mortalityFish * prevWeightG) / 1000
        : 0;

      if (applyMortality) {
        c.cumulativeSurvivalPct *= cStepSurv;
        c.cumulativeMortalityFish += mortalityFish;
      }

      const fishAfterMort = Math.max(0, initialFish - mortalityFish);
      const bioAfterMort = Math.max(0, initialBiomassKg - mortalityBiomassKg);
      for (const tid of c.originTankIds) {
        const share = bioAfterMort / Math.max(1, c.tankCount);
        tankLiveBioMap.set(tid, (tankLiveBioMap.get(tid) || 0) + share);
      }

      const carriedOpeningFromPrevMonth = c.stockingMonth < m;
      return {
        cohort: c,
        age: completedGrowthMonths,
        cCycleDur,
        initialFish,
        initialBiomassKg,
        carriedOpeningFromPrevMonth,
        mortalityFish,
        mortalityBiomassKg,
        fishAfterMort,
        bioAfterMort,
      };
    });

    // Second pass: feed & grow each cohort
    for (const item of mortData) {
      const {
        cohort: c,
        age,
        cCycleDur,
        initialFish,
        initialBiomassKg,
        carriedOpeningFromPrevMonth,
        mortalityFish,
        mortalityBiomassKg,
        fishAfterMort,
        bioAfterMort,
      } = item;

      const curvePoint =
        state.feedingCurve.find((pt) => pt.age === Math.min(7, Math.max(1, age))) ||
        state.feedingCurve[state.feedingCurve.length - 1];

      const otherBioPerTank =
        c.originTankIds.reduce((sum, tid) => {
          const totalTankBio = tankLiveBioMap.get(tid) || 0;
          const ownShare = bioAfterMort / Math.max(1, c.tankCount);
          return sum + Math.max(0, totalTankBio - ownShare);
        }, 0) / Math.max(1, c.tankCount);

      const tankHeadroomTotalKg = Math.max(
        0,
        c.tankCount * Math.max(0, tankCapacityBiomassKg - otherBioPerTank)
      );
      const bioCapByFishWeightKg = state.legacySingleCohortMode
        ? c.tankCount * tankCapacityBiomassKg
        : (fishAfterMort * maxBiologicalFishWeightG) / 1000;

      const maxCohortBiomass = Math.min(
        c.tankCount * tankCapacityBiomassKg,
        tankHeadroomTotalKg,
        bioCapByFishWeightKg
      );

      let workingBiomass = Math.min(maxCohortBiomass, bioAfterMort);
      let cohortFeedKg = 0;
      let cohortGainKg = 0;
      const effectiveRatePct = curvePoint.dailyRatePct * tempFactor;
      const fcaToUse = state.legacySingleCohortMode
        ? curvePoint.phaseFca
        : state.usePhaseFeedPrice
          ? curvePoint.phaseFca
          : state.fca;

      if (age <= 0) {
        cohortFeedKg = 0;
        cohortGainKg = 0;
      } else if (state.feedMethod === 'feeding_rate') {
        for (let d = 0; d < days; d++) {
          const dailyFeed = (workingBiomass * effectiveRatePct) / 100;
          const dailyGain = dailyFeed / Math.max(0.5, fcaToUse);
          cohortFeedKg += dailyFeed;
          const nextBio = Math.min(maxCohortBiomass, workingBiomass + dailyGain);
          cohortGainKg += Math.max(0, nextBio - workingBiomass);
          workingBiomass = nextBio;
        }
      } else {
        if (curvePoint.expectedMonthlyGainPct <= 0 || curvePoint.dailyRatePct <= 0) {
          cohortGainKg = 0;
          cohortFeedKg = 0;
        } else if (age <= cCycleDur) {
          const frac = getNormalizedCurveFraction(age / cCycleDur);
          const targetWeightG =
            c.initialWeightG +
            frac * Math.max(0, state.desiredHarvestWeightG - c.initialWeightG);
          const targetBio = Math.min(
            maxCohortBiomass,
            (fishAfterMort * targetWeightG) / 1000
          );
          cohortGainKg = Math.max(0, targetBio - bioAfterMort);
          const netCycleStepGainKg = Math.max(0, targetBio - initialBiomassKg);
          cohortFeedKg = netCycleStepGainKg * Math.max(0.5, fcaToUse);
          workingBiomass = targetBio;
        } else {
          const targetGain = Math.min(
            Math.max(0, maxCohortBiomass - workingBiomass),
            (workingBiomass * curvePoint.expectedMonthlyGainPct * tempFactor) / 100
          );
          cohortGainKg = targetGain;
          cohortFeedKg = targetGain * Math.max(0.5, fcaToUse);
          workingBiomass = Math.min(maxCohortBiomass, workingBiomass + cohortGainKg);
        }
      }

      const deltaBioPerTank = (workingBiomass - bioAfterMort) / Math.max(1, c.tankCount);
      for (const tid of c.originTankIds) {
        tankLiveBioMap.set(tid, (tankLiveBioMap.get(tid) || 0) + deltaBioPerTank);
        const tu = tankUnitsState.find((t) => t.tankId === tid);
        if (tu) tu.cumulativeFeedKg += cohortFeedKg / Math.max(1, c.tankCount);
      }

      const preHarvestBiomassKg = workingBiomass;
      const preHarvestAvgWeightG =
        fishAfterMort > 0 ? (preHarvestBiomassKg * 1000) / fishAfterMort : 0;

      const feedPriceUsed = state.usePhaseFeedPrice
        ? curvePoint.phaseFeedPrice
        : state.feedCost;
      const feedCost = cohortFeedKg * feedPriceUsed;
      const impliedFca =
        cohortGainKg > 0 ? cohortFeedKg / cohortGainKg : fcaToUse;

      c.costHistory.totalFeedKg += cohortFeedKg;
      c.costHistory.totalFeedCost += feedCost;

      if (!state.legacySingleCohortMode && (cohortFeedKg > 0 || cohortGainKg > 0)) {
        for (const tid of c.originTankIds) {
          emitEvent({
            tankId: tid,
            batchCode: c.batchCode,
            cohortId: c.id,
            date: calendarLabel,
            month: m,
            type: 'FEED_CONSUMPTION',
            quantity: cohortFeedKg / Math.max(1, c.tankCount),
            unit: 'kg',
            financialValueBRL: feedCost / Math.max(1, c.tankCount),
            parentEventId: null,
            description: `Ração (${curvePoint.feedType}) para ${c.batchCode} (${tid}), idade ${age}/${cCycleDur}m.`,
          });
          emitEvent({
            tankId: tid,
            batchCode: c.batchCode,
            cohortId: c.id,
            date: calendarLabel,
            month: m,
            type: 'BATCH_GROWTH',
            quantity: cohortGainKg / Math.max(1, c.tankCount),
            unit: 'kg',
            financialValueBRL: 0,
            parentEventId: null,
            description: `Ganho de biomassa do ${c.batchCode} (${tid}): peso médio ${preHarvestAvgWeightG.toFixed(0)}g.`,
          });
        }
      }

      const hFactor = getHarvestFactor(age, cCycleDur);
      // In non-legacy mode, harvests happen strictly at START of plannedHarvestMonth (handled in 1B above)
      const eligibleForHarvest = state.legacySingleCohortMode ? hFactor > 0 : false;

      let candidateHarvestKg = 0;
      if (eligibleForHarvest && preHarvestBiomassKg > 0) {
        const harvestRate = Math.max(0, Math.min(1, state.harvestRatePct / 100));
        const rawCandidate =
          state.harvestMethod === 'live_biomass'
            ? preHarvestBiomassKg * harvestRate * hFactor
            : c.tankCount * tankCapacityBiomassKg * harvestRate * hFactor;
        candidateHarvestKg = Math.min(rawCandidate, preHarvestBiomassKg);
      }

      preHarvestEvals.push({
        cohort: c,
        age,
        curvePoint,
        initialFish,
        initialBiomassKg,
        carriedOpeningFromPrevMonth,
        mortalityFish,
        mortalityBiomassKg,
        fishAfterMort,
        preHarvestBiomassKg,
        preHarvestAvgWeightG,
        cohortFeedKg,
        cohortGainKg,
        effectiveRatePct,
        feedPriceUsed,
        feedCost,
        fcaUsed: fcaToUse,
        impliedFca,
        eligibleForHarvest,
        candidateHarvestKg,
        hFactor,
      });
    }

    // 4B. End-of-Month Harvest Planning & Allocation (Legacy mode ONLY; Non-Legacy harvested in 1B!)
    const commercialBiomassAvailableKg = state.legacySingleCohortMode
      ? preHarvestEvals
          .filter((e) => e.eligibleForHarvest)
          .reduce((s, e) => s + e.preHarvestBiomassKg, 0)
      : commercialBiomassAvailableAtStartKg;

    const harvestAllocationMap = new Map<number, number>();
    if (state.legacySingleCohortMode) {
      const eligibleOrdered = [...preHarvestEvals]
        .filter((e) => e.eligibleForHarvest && e.candidateHarvestKg > 0.01)
        .sort((a, b) =>
          a.cohort.stockingMonth !== b.cohort.stockingMonth
            ? a.cohort.stockingMonth - b.cohort.stockingMonth
            : a.cohort.id - b.cohort.id
        );

      for (const ev of eligibleOrdered) {
        const takeKg = ev.candidateHarvestKg;
        if (takeKg > 0.01) {
          harvestAllocationMap.set(ev.cohort.id, takeKg);
          harvestBatchesCount++;
        }
      }
    }

    // 4C. Finalize cohort end-of-month state & biomass accounting
    let growingCohortsCount = 0;
    let commercialCohortsCount = 0;

    for (const ev of preHarvestEvals) {
      const c = ev.cohort;
      if (ev.eligibleForHarvest) {
        for (const tid of c.originTankIds) readyTanksSet.add(tid);
      }

      const harvestKg = state.legacySingleCohortMode
        ? Math.min(harvestAllocationMap.get(c.id) || 0, Math.max(0, ev.preHarvestBiomassKg))
        : 0;

      const effectiveHarvestWeightG = Math.max(
        state.initialWeightG,
        ev.preHarvestAvgWeightG > 0
          ? ev.preHarvestAvgWeightG
          : state.targetHarvestWeightG
      );
      const harvestedFish =
        harvestKg > 0
          ? Math.min(ev.fishAfterMort, (harvestKg * 1000) / effectiveHarvestWeightG)
          : 0;

      let legacyRestockedFish = 0;
      let legacyRestockedBioKg = 0;
      if (
        state.legacySingleCohortMode &&
        state.continuousRestocking &&
        harvestKg > 0 &&
        ev.age >= 5
      ) {
        legacyRestockedFish = harvestedFish + ev.mortalityFish;
        legacyRestockedBioKg = (legacyRestockedFish * state.initialWeightG) / 1000;
        totalLegacyRestockedFishCount += legacyRestockedFish;
      }

      const finalFish = Math.max(
        0,
        ev.fishAfterMort - harvestedFish + legacyRestockedFish
      );
      const endBiomassKg = Math.max(
        0,
        ev.preHarvestBiomassKg - harvestKg + legacyRestockedBioKg
      );

      c.aliveFishTotal = finalFish;
      c.liveBiomassKg = endBiomassKg;
      c.currentAvgWeightG =
        finalFish > 0 ? (endBiomassKg * 1000) / finalFish : 0;

      const harvestRevenue = harvestKg * state.fishPrice;
      if (harvestKg > 0.01) {
        c.harvestHistory.push({
          month: m,
          harvestKg,
          harvestedFish: Math.round(harvestedFish),
          avgWeightG: effectiveHarvestWeightG,
          revenue: harvestRevenue,
        });
        totalHarvestedFishCount += Math.round(harvestedFish);
        for (const tid of c.originTankIds) {
          harvestedTanksSet.add(tid);
          tankHarvestMap.set(
            tid,
            (tankHarvestMap.get(tid) || 0) + harvestKg / Math.max(1, c.tankCount)
          );
          tankHarvestRevenueMap.set(
            tid,
            (tankHarvestRevenueMap.get(tid) || 0) +
              harvestRevenue / Math.max(1, c.tankCount)
          );
          const tu = tankUnitsState.find((t) => t.tankId === tid);
          if (tu) {
            tu.hasHarvestedBefore = true;
            tu.lastHarvestMonth = m;
          }
        }
      }

      const attributableEnergyCost =
        populatedDuringMonth > 0
          ? energyBreakdown.totalCost * (c.tankCount / populatedDuringMonth)
          : 0;
      c.costHistory.totalEnergyCost += attributableEnergyCost;

      if (ev.age < (c.cycleDurationMonths || growoutMonths)) {
        growingCohortsCount++;
      } else {
        commercialCohortsCount++;
      }

      // Mass balance accounting:
      // - Carried cohorts from m-1 contribute opening biomass to totalInitialBiomassKg
      //   (including any start-of-month partial harvest subtracted prior to step 4).
      // - Newly stocked cohorts in month m contribute opening fingerling biomass to totalRestockedBiomassKg.
      const startPartialKg = startOfMonthPartialHarvestKg.get(c.id) || 0;
      if (ev.carriedOpeningFromPrevMonth) {
        totalInitialBiomassKg += ev.initialBiomassKg + startPartialKg;
        totalPreHarvestBiomassKg += ev.preHarvestBiomassKg + startPartialKg;
      } else {
        totalRestockedBiomassKg += ev.initialBiomassKg;
        totalPreHarvestBiomassKg += ev.preHarvestBiomassKg - ev.initialBiomassKg;
      }

      totalMortalityBiomassKg += ev.mortalityBiomassKg;
      totalGrowthBiomassKg += ev.cohortGainKg;
      totalRestockedBiomassKg += legacyRestockedBioKg;
      totalLiveBiomassKg += c.liveBiomassKg;
      totalFeedKg += ev.cohortFeedKg;
      totalFeedCost += ev.feedCost;
      totalHarvestKg += harvestKg;
      totalRevenue += harvestRevenue;
      totalAliveFish += c.aliveFishTotal;
      totalMortalityFish += ev.mortalityFish;

      cohortSnapshots.push({
        id: c.id,
        batchCode: c.batchCode,
        originTankIds: [...c.originTankIds],
        originTankLabel: c.originTankLabel,
        stockingMonth: c.stockingMonth,
        stockingDate: c.stockingDate,
        cycleNumber: c.cycleNumber,
        parentCohortId: c.parentCohortId,
        isReplacementBatch: c.isReplacementBatch,
        age: ev.age,
        tankCount: c.tankCount,
        initialFingerlings: c.initialFingerlings,
        initialFingerlingsPerTank: c.initialFingerlingsPerTank,
        initialWeightG: c.initialWeightG,
        initialFish: Math.round(ev.initialFish),
        mortalityFish: Math.round(ev.mortalityFish),
        cumulativeMortalityFish: Math.round(c.cumulativeMortalityFish),
        harvestedFish: Math.round(harvestedFish),
        restockedFish: Math.round(legacyRestockedFish),
        aliveFishTotal: Math.round(c.aliveFishTotal),
        cumulativeSurvivalPct: c.cumulativeSurvivalPct,
        avgWeightG: c.currentAvgWeightG,
        initialBiomassKg: ev.initialBiomassKg,
        mortalityBiomassKg: ev.mortalityBiomassKg,
        biomassGainKg: ev.cohortGainKg,
        restockedBiomassKg: ev.carriedOpeningFromPrevMonth
          ? legacyRestockedBioKg
          : ev.initialBiomassKg,
        preHarvestBiomassKg: ev.preHarvestBiomassKg,
        biomassPerTankKg: c.liveBiomassKg / Math.max(1, c.tankCount),
        totalBiomassKg: c.liveBiomassKg,
        feedType: ev.curvePoint.feedType,
        feedPriceUsed: ev.feedPriceUsed,
        dailyRatePctUsed: ev.effectiveRatePct,
        dailyFeedKg: ev.cohortFeedKg / days,
        feedKg: ev.cohortFeedKg,
        feedCost: ev.feedCost,
        fcaUsed: ev.fcaUsed,
        impliedFca: ev.impliedFca,
        estimatedCommercialMonth: c.estimatedCommercialMonth,
        estimatedCommercialDate: c.estimatedCommercialDate,
        eligibleForHarvest: ev.eligibleForHarvest,
        harvestPct:
          ev.preHarvestBiomassKg > 0 && harvestKg > 0
            ? Math.round((harvestKg / ev.preHarvestBiomassKg) * 100)
            : Math.round(ev.hFactor * 100),
        harvestKg,
        harvestRevenue,
        harvestHistory: [...c.harvestHistory],
        costHistory: { ...c.costHistory },
        attributableEnergyCost,
        attributableTotalCost: ev.feedCost + attributableEnergyCost,
        phaseLabel:
          c.status === 'closed'
            ? 'Ciclo encerrado'
            : ev.age < (c.cycleDurationMonths || growoutMonths)
              ? 'Crescimento inicial'
              : 'Pronto p/ despesca',
        status: c.status,
      });
    }

    const readyForHarvestTanksCount = readyTanksSet.size;
    const harvestedTanksCount = harvestedTanksSet.size;

    // 5. Final OPEX via Central de Custos
    const expEval = evaluateExpenseItems(
      state.expenses,
      m,
      populatedDuringMonth,
      builtTanks
    );

    const feedOpex = totalFeedCost;
    const energyOpex = energyBreakdown.totalCost;
    const totalFingerlingsPurchased =
      initialStockingFingerlings +
      restockingFingerlings +
      expansionStockingFingerlings +
      totalLegacyRestockedFishCount;
    const fingerlingsOpex = totalFingerlingsPurchased * effectiveFingerlingPrice;

    const laborOpex = expEval.byCategory.labor;
    const maintenanceOpex = expEval.byCategory.maintenance;
    const treatmentOpex = expEval.byCategory.treatment;
    const medicineOpex = expEval.byCategory.medicine;
    const waterAnalysisOpex = expEval.byCategory.waterAnalysis;
    const waterReplacementOpex = expEval.byCategory.waterReplacement;
    const adminOpex = expEval.byCategory.admin;
    const otherOpex = expEval.byCategory.other;

    const fixedCosts =
      energyBreakdown.sharedCost +
      energyBreakdown.effectiveUnitCost +
      expEval.fixedExpenses;
    const variableCosts =
      feedOpex +
      energyBreakdown.sectorCost +
      energyBreakdown.tankCost +
      fingerlingsOpex +
      expEval.variableExpenses;
    const totalOpex = fixedCosts + variableCosts;
    const otherCosts = totalOpex - feedOpex - energyOpex;
    const pendingValidationOpex = expEval.pendingValidationExpenses;
    const confirmedOpex = Math.max(0, totalOpex - pendingValidationOpex);
    const estimatedPendingFingerlingCost =
      !state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0
        ? totalFingerlingsPurchased * Math.max(0, state.simulatedFingerlingPrice ?? 0.25)
        : 0;

    // 6. Revenues, Taxes, Cash Timing & Aporte
    const harvestRevenueTotal = totalRevenue;
    const grossRevenue = harvestRevenueTotal + otherRevenuesThisMonth;
    const opResult = grossRevenue - totalOpex;

    const taxes =
      tc.configured && tc.ratePct > 0
        ? tc.taxBase === 'gross_revenue'
          ? grossRevenue * (tc.ratePct / 100)
          : Math.max(0, opResult) * (tc.ratePct / 100)
        : 0;
    const financialExpenses = tc.financialExpensesMonthly;
    const netResult = opResult - taxes - financialExpenses;

    const receiptMonth = m + salesDelay;
    scheduledReceipts.set(
      receiptMonth,
      (scheduledReceipts.get(receiptMonth) || 0) + grossRevenue
    );

    const feedPayMonth = m + feedDelay;
    scheduledFeedPayments.set(
      feedPayMonth,
      (scheduledFeedPayments.get(feedPayMonth) || 0) + feedOpex
    );

    const otherCashObligations = otherCosts + energyOpex + taxes + financialExpenses;
    const otherPayMonth = m + suppDelay;
    scheduledOtherPayments.set(
      otherPayMonth,
      (scheduledOtherPayments.get(otherPayMonth) || 0) + otherCashObligations
    );

    const cashReceipts = scheduledReceipts.get(m) || 0;
    const cashFeedPayments = scheduledFeedPayments.get(m) || 0;
    const cashOtherPayments = scheduledOtherPayments.get(m) || 0;
    const cashOperatingOutflows = cashFeedPayments + cashOtherPayments;

    cumulativeAportes += aporte;

    const operatingCashFlowPreExp = cashReceipts - cashOperatingOutflows;

    let externalFinancing = 0;
    const rawPreExpCash = openingCashReserve + operatingCashFlowPreExp + aporte;
    const preHarvestRampEndMonth = state.legacySingleCohortMode ? 5 : 6;
    if (m <= preHarvestRampEndMonth && state.rampTreatment === 'clean' && rawPreExpCash < 0) {
      externalFinancing = Math.abs(rawPreExpCash);
      cumulativeExternalFinancing += externalFinancing;
    }

    const cashBeforeCapex = rawPreExpCash + externalFinancing;

    const workingCapitalRequired =
      (totalOpex + taxes + financialExpenses) * state.reserveMonths;
    const desiredSafetyReserve = state.preserveCushion
      ? Math.max(state.minWorkingCapitalFixed, workingCapitalRequired)
      : 0;
    const effectiveSafetyReserve = Math.min(
      Math.max(0, cashBeforeCapex),
      desiredSafetyReserve
    );
    const committedCash = effectiveSafetyReserve;
    const freeCashBeforeCapex =
      state.preserveCushion && state.blockBelowMin
        ? Math.max(0, cashBeforeCapex - desiredSafetyReserve)
        : Math.max(0, cashBeforeCapex);

    if (state.legacySingleCohortMode) {
      if (desiredExpansionCount > 0) {
        const remainingToMax = Math.max(0, state.maxTanks - totalOwnedTanksBeforePurchase);
        const desired = Math.min(cap, remainingToMax);
        const maxAffordable = Math.floor(
          freeCashBeforeCapex / Math.max(1, state.tankCost)
        );
        purchasedExpansionTanks =
          state.preserveCushion && state.blockBelowMin
            ? Math.min(desired, Math.max(0, maxAffordable))
            : desired;
        if (purchasedExpansionTanks < desired) {
          blockedByCash = true;
          constrainedMonths++;
        }
        if (purchasedExpansionTanks > 0) {
          const leadTime = Math.max(0, state.constructionMonths + state.prepMonths);
          const builtMonth = m + Math.max(0, state.constructionMonths);
          const readyMonth = m + leadTime;
          pipeline.push({
            purchaseMonth: m,
            count: purchasedExpansionTanks,
            builtMonth,
            readyMonth,
          });
          cumulativePurchasedTanks += purchasedExpansionTanks;
          tankInvestment = purchasedExpansionTanks * state.tankCost;
          totalCapexThisMonth = tankInvestment + extraCapexThisMonth;
          cumulativeInvestment += tankInvestment;
          cumulativeCapex += tankInvestment;
        }
      }
      deferredExpansionTanks = Math.max(0, plannedNewTanks - purchasedExpansionTanks);
      cumulativeDeferredTanks += deferredExpansionTanks;
    }

    cumulativeGrossRevenue += grossRevenue;
    cumulativeCashReceipts += cashReceipts;
    cumulativePayablesAccrued += feedOpex + otherCashObligations;
    cumulativePayablesPaid += cashOperatingOutflows;

    const accountsReceivable = Math.max(
      0,
      cumulativeGrossRevenue - cumulativeCashReceipts
    );
    const accountsPayable = Math.max(
      0,
      cumulativePayablesAccrued - cumulativePayablesPaid
    );

    const operatingCashFlow = cashReceipts - cashOperatingOutflows;
    cumulativeTotalOpex += totalOpex;
    cumulativeOpResult += opResult;
    cumulativeNetResult += netResult;

    if (firstPositiveMonthlyOpResultMonth === null && opResult > 0) {
      firstPositiveMonthlyOpResultMonth = m;
    }
    if (
      firstPositiveCumulativeOpResultMonth === null &&
      m >= 2 &&
      cumulativeOpResult >= 0
    ) {
      firstPositiveCumulativeOpResultMonth = m;
    }
    if (
      firstRevenueCoversOpexMonth === null &&
      m >= 2 &&
      cumulativeGrossRevenue >= cumulativeTotalOpex &&
      cumulativeGrossRevenue > 0
    ) {
      firstRevenueCoversOpexMonth = m;
    }

    if (breakEvenMonth === null && m >= 2 && cumulativeNetResult >= 0) {
      breakEvenMonth = m;
    }

    const opexBreakdown: OpexBreakdown = {
      feed: feedOpex,
      energy: energyOpex,
      fingerlings: fingerlingsOpex,
      labor: laborOpex,
      maintenance: maintenanceOpex,
      treatment: treatmentOpex,
      medicine: medicineOpex,
      waterAnalysis: waterAnalysisOpex,
      waterReplacement: waterReplacementOpex,
      admin: adminOpex,
      other: otherOpex,
      fixedTotal: fixedCosts,
      variableTotal: variableCosts,
      total: totalOpex,
    };

    const tanksInConstruction = pipeline
      .filter((b) => m >= b.purchaseMonth && m < b.builtMonth)
      .reduce((s, b) => s + b.count, 0);
    const cyclePrepTanks = tankUnitsState.filter(
      (t) => t.readyMonth <= m && t.sanitaryPrepRemaining > 0
    ).length;
    const tanksInSanitaryPrep =
      pipeline
        .filter((b) => m >= b.builtMonth && m < b.readyMonth)
        .reduce((s, b) => s + b.count, 0) + cyclePrepTanks;
    const tanksUnderConstruction = tanksInConstruction + tanksInSanitaryPrep;

    const monthlyCashFlow =
      aporte +
      externalFinancing +
      cashReceipts -
      cashOperatingOutflows -
      totalCapexThisMonth;
    cashReserve = openingCashReserve + monthlyCashFlow;
    const freeCashAfterCapex = Math.max(0, cashReserve - desiredSafetyReserve);

    if (firstPositiveMonthlyCashFlowMonth === null && monthlyCashFlow > 0) {
      firstPositiveMonthlyCashFlowMonth = m;
    }
    if (firstPositiveCashBalanceMonth === null && m >= 2 && cashReserve > 0) {
      firstPositiveCashBalanceMonth = m;
    }
    if (
      firstResultCoversOpexAndCapexMonth === null &&
      m >= 2 &&
      cumulativeNetResult >= cumulativeCapex &&
      cumulativeGrossRevenue > 0
    ) {
      firstResultCoversOpexAndCapexMonth = m;
    }

    const cumulativeCashWithoutAportes = cashReserve - cumulativeAportes;
    if (cumulativeCashWithoutAportes < 0) {
      cumulativeCapitalNeed = Math.max(
        cumulativeCapitalNeed,
        Math.abs(cumulativeCashWithoutAportes)
      );
    }

    if (!state.legacySingleCohortMode) {
      emitEvent({
        tankId: 'FARM',
        batchCode: null,
        cohortId: null,
        date: calendarLabel,
        month: m,
        type: 'COST_RECORD',
        quantity: populatedDuringMonth,
        unit: 'tanques',
        financialValueBRL: totalOpex,
        parentEventId: null,
        description: `OPEX total do Mês ${m}: R$ ${totalOpex.toFixed(2)} (${populatedDuringMonth} tanques povoados).`,
      });
      emitEvent({
        tankId: 'FARM',
        batchCode: null,
        cohortId: null,
        date: calendarLabel,
        month: m,
        type: 'OPERATING_RESULT',
        quantity: totalHarvestKg,
        unit: 'kg',
        financialValueBRL: opResult,
        parentEventId: null,
        description: `Resultado operacional do Mês ${m}: R$ ${opResult.toFixed(2)}.`,
      });
    }

    // Recompute tank-level states at end of month m
    const monthActivePopulatedSet = new Set<string>(populatedTankIdsSet);
    const growingTankSet = new Set<string>();
    const producingTankSet = new Set<string>();
    const fullRegimeTankSet = new Set<string>();

    for (const cs of cohortSnapshots) {
      if (cs.status === 'closed') continue;
      for (const tid of cs.originTankIds) {
        monthActivePopulatedSet.add(tid);
        const matchCohort = cohorts.find((cc) => cc.id === cs.id);
        const cDur = matchCohort?.cycleDurationMonths || growoutMonths;
        if (cs.age < cDur) growingTankSet.add(tid);
        else producingTankSet.add(tid);
        if (cs.age >= cDur + 1) fullRegimeTankSet.add(tid);
      }
    }
    const growingTanks = growingTankSet.size;
    const producingTanks = producingTankSet.size;
    const fullRegimeTanks = fullRegimeTankSet.size;

    const populatedNowSet = new Set<string>();
    for (const c of cohorts) {
      if (c.status === 'active') {
        for (const tid of c.originTankIds) populatedNowSet.add(tid);
      }
    }
    const availableAfterStocking = Math.max(
      0,
      readyTanksTotal - populatedNowSet.size - cyclePrepTanks
    );

    const tankUnitsSnapshot: TankUnitSnapshot[] = tankUnitsState.map((tu) => {
      const activeInTank = cohorts.filter(
        (c) => c.status === 'active' && c.originTankIds.includes(tu.tankId)
      );
      const closedThisMonth = cohortSnapshots.filter(
        (cs) => cs.originTankIds.includes(tu.tankId) && cs.status === 'closed'
      );
      const tankBio = activeInTank.reduce(
        (s, c) => s + c.liveBiomassKg / Math.max(1, c.tankCount),
        0
      );
      const tankAliveFish = activeInTank.reduce(
        (s, c) => s + c.aliveFishTotal / Math.max(1, c.tankCount),
        0
      );
      const primaryCohort = activeInTank[0] || null;
      const tHarvest = tankHarvestMap.get(tu.tankId) || 0;
      const tHarvestRev = tankHarvestRevenueMap.get(tu.tankId) || 0;
      const tRestocked = restockedByTank.get(tu.tankId) || 0;
      const isNewStock =
        stockedNewTankIds.includes(tu.tankId) ||
        immediateStockedTankIds.includes(tu.tankId);

      let cellStatus: TankCalendarCellState = 'V';
      if (tu.sanitaryPrepRemaining > 0 && activeInTank.length === 0) {
        cellStatus = 'L';
      } else if (tHarvest > 0.01) {
        cellStatus = 'D';
      } else if (isNewStock || tRestocked > 0) {
        cellStatus = 'P';
      } else if (activeInTank.length > 0) {
        cellStatus = 'C';
      }

      const ageNow = primaryCohort
        ? m >= primaryCohort.growthStartMonth
          ? m - primaryCohort.growthStartMonth + 1
          : 0
        : 0;
      const primaryDur = primaryCohort?.cycleDurationMonths || growoutMonths;

      let opStatus: TankOperationalStatus = 'Disponível para povoamento';
      if (tu.readyMonth > m) {
        opStatus =
          tu.builtMonth > m
            ? 'Em construção'
            : tu.installedMonth === m
              ? 'Instalado'
              : 'Construído';
      } else if (tu.sanitaryPrepRemaining > 0 && activeInTank.length === 0) {
        opStatus = 'Disponível para novo povoamento';
      } else if (tHarvest > 0.01 && activeInTank.length === 0) {
        opStatus = 'Disponível para novo povoamento';
      } else if (tHarvest > 0.01 && tRestocked > 0) {
        opStatus = 'Em crescimento';
      } else if (tHarvest > 0.01) {
        opStatus = 'Em despesca';
      } else if (primaryCohort) {
        opStatus =
          ageNow >= primaryDur ? 'Pronto para despesca' : 'Em crescimento';
      } else if (tu.hasHarvestedBefore) {
        opStatus = 'Disponível para novo povoamento';
      }

      const displayIds =
        activeInTank.length > 0
          ? activeInTank.map((c) => c.id)
          : closedThisMonth.map((c) => c.id);
      const displayCodes =
        activeInTank.length > 0
          ? activeInTank.map((c) => c.batchCode)
          : closedThisMonth.map((c) => c.batchCode);

      const estHarvM = primaryCohort ? primaryCohort.plannedHarvestMonth : null;

      const snap: TankUnitSnapshot = {
        tankId: tu.tankId,
        acquisitionMonth: tu.acquisitionMonth,
        acquisitionDate: formatMonthDateLabel(state.projectStartDate, tu.acquisitionMonth),
        builtMonth: tu.builtMonth,
        builtDate: formatMonthDateLabel(state.projectStartDate, tu.builtMonth),
        installedMonth: tu.installedMonth,
        installedDate: formatMonthDateLabel(state.projectStartDate, tu.installedMonth),
        readyMonth: tu.readyMonth,
        sanitaryPrepMonth: tu.sanitaryPrepMonth,
        sanitaryPrepDate: tu.sanitaryPrepMonth
          ? formatMonthDateLabel(state.projectStartDate, tu.sanitaryPrepMonth)
          : null,
        stockingMonth: primaryCohort ? primaryCohort.stockingMonth : null,
        stockingDate: primaryCohort ? primaryCohort.stockingDate : null,
        initialFingerlings: primaryCohort ? primaryCohort.initialFingerlings : 0,
        ageMonths: ageNow,
        aliveFish: Math.round(tankAliveFish),
        status: cellStatus,
        operationalStatus: opStatus,
        cohortIds: displayIds,
        batchCodes: displayCodes,
        liveBiomassKg: tankBio,
        cumulativeFeedKg: tu.cumulativeFeedKg,
        capacityKg: tankCapacityBiomassKg,
        utilizationPct: (tankBio / tankCapacityBiomassKg) * 100,
        estimatedHarvestMonth: estHarvM,
        estimatedHarvestDate: estHarvM
          ? formatMonthDateLabel(state.projectStartDate, estHarvM)
          : null,
        lastHarvestMonth: tu.lastHarvestMonth,
        lastHarvestDate: tu.lastHarvestMonth
          ? formatMonthDateLabel(state.projectStartDate, tu.lastHarvestMonth)
          : null,
        harvestKg: tHarvest,
        harvestRevenue: tHarvestRev,
        restockedFish: tRestocked,
        nextRestockMonth: tu.nextRestockMonth,
        nextRestockDate: tu.nextRestockMonth
          ? formatMonthDateLabel(state.projectStartDate, tu.nextRestockMonth)
          : null,
        sanitaryPrepRemaining: tu.sanitaryPrepRemaining,
      };

      if (tu.sanitaryPrepRemaining > 0) {
        tu.sanitaryPrepRemaining = Math.max(0, tu.sanitaryPrepRemaining - 1);
      }

      return snap;
    });

    const harvestDeficitKg = Math.max(0, plannedHarvestKg - totalHarvestKg);
    const restockingDeficitFingerlings = Math.max(
      0,
      neededRestockFingerlings - actualRestockedFingerlings
    );

    let harvestDeficitReason: string | null = null;
    if (harvestDeficitKg > 1) {
      if (commercialBiomassAvailableKg <= 0.1) {
        harvestDeficitReason =
          m < 7
            ? 'Lotes iniciais em engorda (1ª despesca programada para o Mês 7).'
            : `Sem lotes atingindo colheita neste mês no ciclo configurado (${growoutMonths} meses pós-repovoamento).`;
      } else {
        harvestDeficitReason = `Biomassa comercial disponível (${commercialBiomassAvailableKg.toFixed(0)} kg) abaixo da meta mensal de ${plannedHarvestKg.toFixed(0)} kg.`;
      }
    }

    const totalInstalledCapacityKg = readyTanksTotal * tankCapacityBiomassKg;
    const referenceCapacity10TanksKg = 10 * tankCapacityBiomassKg;
    const capacityUtilizationPct =
      totalInstalledCapacityKg > 0
        ? (totalLiveBiomassKg / totalInstalledCapacityKg) * 100
        : 0;
    const avgBiomassPerPopulatedTankKg =
      monthActivePopulatedSet.size > 0
        ? totalLiveBiomassKg / monthActivePopulatedSet.size
        : 0;
    const weightedAvgWeightG =
      totalAliveFish > 0 ? (totalLiveBiomassKg * 1000) / totalAliveFish : 0;

    const costPerKgProduced =
      totalHarvestKg > 0 ? totalOpex / totalHarvestKg : 0;
    const revenuePerKg =
      totalHarvestKg > 0 ? harvestRevenueTotal / totalHarvestKg : state.fishPrice;
    const costPerTank =
      monthActivePopulatedSet.size > 0
        ? totalOpex / monthActivePopulatedSet.size
        : 0;
    const revenuePerTank =
      monthActivePopulatedSet.size > 0
        ? grossRevenue / monthActivePopulatedSet.size
        : 0;
    const feedPerKgProduced =
      totalHarvestKg > 0 ? totalFeedKg / totalHarvestKg : 0;
    const investedBase = Math.max(
      cumulativeAportes + cumulativeExternalFinancing + cumulativeCapex,
      cumulativeCapitalNeed + cumulativeCapex
    );
    const roiPct =
      investedBase > 0 ? (cumulativeNetResult / investedBase) * 100 : null;
    const operatingMarginPct =
      grossRevenue > 0 ? (opResult / grossRevenue) * 100 : null;
    const netMarginPct =
      grossRevenue > 0 ? (netResult / grossRevenue) * 100 : null;

    // 8. Automatic Monthly Audit Alerts (Painel F)
    const auditAlerts: AuditAlert[] = [];
    if (!state.fingerlingPriceConfigured || state.opexConfig.fingerlingPrice <= 0) {
      auditAlerts.push({
        severity: 'pending',
        code: 'PENDING_FINGERLING_PRICE',
        title: 'Preço unitário de alevinos pendente de definição',
        detail:
          'Simulação com preço de alevino em R$ 0,00 (Pendente). Informe um valor positivo por unidade para incorporar o custo real de povoamento e reposição.',
        month: m,
      });
    }
    if (!state.legacySingleCohortMode && totalHarvestKg > totalInitialBiomassKg + totalGrowthBiomassKg + 0.5) {
      auditAlerts.push({
        severity: 'critical',
        code: 'HARVEST_EXCEEDS_BIOMASS',
        title: 'Despesca superior à biomassa disponível',
        detail: `Despesca (${totalHarvestKg.toFixed(1)} kg) superou o estoque disponível.`,
        month: m,
      });
    }
    if (totalGrowthBiomassKg > 0 && totalFeedKg <= 0) {
      auditAlerts.push({
        severity: 'critical',
        code: 'GROWTH_WITHOUT_FEED',
        title: 'Crescimento sem alimentação correspondente',
        detail: `Houve ganho de ${totalGrowthBiomassKg.toFixed(1)} kg sem consumo de ração registrado.`,
        month: m,
      });
    }
    const expectedEndBio =
      totalInitialBiomassKg -
      totalMortalityBiomassKg +
      totalGrowthBiomassKg +
      totalRestockedBiomassKg -
      totalHarvestKg;
    if (Math.abs(expectedEndBio - totalLiveBiomassKg) > 0.5) {
      auditAlerts.push({
        severity: 'critical',
        code: 'BIOMASS_CONSERVATION_DRIFT',
        title: 'Biomassa final incompatível com o balanço de massa',
        detail: `Esperado ${expectedEndBio.toFixed(2)} kg vs registrado ${totalLiveBiomassKg.toFixed(2)} kg.`,
        month: m,
      });
    }
    if (tankUnitsSnapshot.some((t) => t.liveBiomassKg > t.capacityKg + 0.5)) {
      auditAlerts.push({
        severity: 'critical',
        code: 'TANK_CAPACITY_EXCEEDED',
        title: 'Capacidade máxima do tanque ultrapassada',
        detail: 'Um ou mais tanques superaram o limite de biomassa configurado.',
        month: m,
      });
    }
    if (populatedDuringMonth > 0 && state.feedingCurve.length === 0) {
      auditAlerts.push({
        severity: 'critical',
        code: 'MISSING_FEED_CURVE',
        title: 'Ração sem configuração biológica',
        detail: 'Curva de arraçoamento vazia com tanques povoados.',
        month: m,
      });
    }
    if (
      populatedDuringMonth > 0 &&
      state.equipment.filter((e) => e.enabled).length === 0
    ) {
      auditAlerts.push({
        severity: 'warning',
        code: 'NO_ACTIVE_EQUIPMENT',
        title: 'Energia sem equipamentos ativos',
        detail: 'Nenhum equipamento elétrico ativo na planta para os tanques povoados.',
        month: m,
      });
    }
    if (expEval.pendingCount > 0) {
      auditAlerts.push({
        severity: 'pending',
        code: 'PENDING_EXPENSES',
        title: `${expEval.pendingCount} despesa(s) sem configuração definitiva`,
        detail: 'Existem itens na Central de Custos marcados como pendentes de configuração.',
        month: m,
      });
    }
    if (
      state.expansionScheduleMode === 'cash_constrained' &&
      state.preserveCushion &&
      state.blockBelowMin &&
      tankInvestment > 0 &&
      cashReserve + 0.01 < desiredSafetyReserve
    ) {
      auditAlerts.push({
        severity: 'critical',
        code: 'RESERVE_BREACHED',
        title: 'Compra de tanque invadiu a reserva de segurança',
        detail: `Caixa após compra (${cashReserve.toFixed(2)}) ficou abaixo da reserva (${desiredSafetyReserve.toFixed(2)}).`,
        month: m,
      });
    }
    if (cashReserve < 0) {
      auditAlerts.push({
        severity: 'warning',
        code: 'NEGATIVE_CASH',
        title: 'Caixa acumulado negativo',
        detail: `Saldo de caixa de R$ ${cashReserve.toFixed(2)} demanda cobertura de capital de giro.`,
        month: m,
      });
    }
    if (!state.taxConfig.configured) {
      auditAlerts.push({
        severity: 'pending',
        code: 'TAX_NOT_CONFIGURED',
        title: 'Impostos sem regime tributário configurado',
        detail: 'Defina o regime tributário e alíquota para apurar o resultado líquido real.',
        month: m,
      });
    }
    if (blockedByCash) {
      auditAlerts.push({
        severity: 'warning',
        code: 'EXPANSION_BLOCKED_RESERVE',
        title: 'Expansão limitada pela reserva de segurança',
        detail: expansionDelayReason || `Caixa livre (${freeCashBeforeCapex.toFixed(2)}) inferior ao teto desejado mantendo reserva de R$ ${desiredSafetyReserve.toFixed(2)}.`,
        month: m,
      });
    }
    if (harvestDeficitKg > 500 && m >= 7) {
      auditAlerts.push({
        severity: 'warning',
        code: 'HARVEST_DEFICIT',
        title: 'Déficit de produção em relação à meta mensal',
        detail: `Despesca realizada (${totalHarvestKg.toFixed(0)} kg) ficou ${harvestDeficitKg.toFixed(0)} kg abaixo da meta (${plannedHarvestKg.toFixed(0)} kg).`,
        month: m,
      });
    }

    rows.push({
      month: m,
      calendarLabel,
      cap,
      builtTanks,
      plannedNewTanks,
      plannedBuiltTanks,
      deferredExpansionTanks,
      cumulativeDeferredTanks,
      expansionDelayReason,
      installedTanks,
      availableTanks: availableAfterStocking,
      populatedTanks: monthActivePopulatedSet.size,
      growingTanks,
      producingTanks,
      readyForHarvestTanksCount,
      harvestedTanksCount,
      harvestedFishCount: totalHarvestedFishCount,
      harvestedTankIds: Array.from(harvestedTanksSet).sort(),
      activeBatchesCount: cohorts.filter((cc) => cc.status === 'active').length,
      fullRegimeTanks,
      newlyPopulatedTanks,
      purchasedExpansionTanks,
      tanksInConstruction,
      tanksInSanitaryPrep,
      tanksUnderConstruction,
      availableForStocking: availableAfterStocking,
      plannedHarvestKg,
      commercialBiomassAvailableKg,
      harvestDeficitKg,
      harvestBatchesCount,
      harvestDeficitReason,
      neededRestockFingerlings,
      actualRestockedFingerlings,
      restockingDeficitFingerlings,
      initialStockingFingerlings,
      restockingFingerlings,
      expansionStockingFingerlings,
      totalFingerlingsPurchased,
      fingerlingCostTotal: fingerlingsOpex,
      newReplacementCohortsCount,
      expectedCycleSurvivalPct: effectiveCycleSurvival * 100,
      totalAliveFish: Math.round(totalAliveFish),
      totalMortalityFish: Math.round(totalMortalityFish),
      weightedAvgWeightG,
      avgBiomassPerPopulatedTankKg,
      referenceCapacity10TanksKg,
      totalInstalledCapacityKg,
      capacityUtilizationPct,
      growingCohortsCount,
      commercialCohortsCount,
      closedCohortsCount,
      tankUnits: tankUnitsSnapshot,
      initialBiomassKg: totalInitialBiomassKg,
      mortalityBiomassKg: totalMortalityBiomassKg,
      biomassGrowthKg: totalGrowthBiomassKg,
      restockedBiomassKg: totalRestockedBiomassKg,
      preHarvestBiomassKg: totalPreHarvestBiomassKg,
      liveBiomassKg: totalLiveBiomassKg,
      harvestKg: totalHarvestKg,
      feedKg: totalFeedKg,
      feedCost: feedOpex,
      energyKwh: energyBreakdown.totalKwh,
      energyCost: energyOpex,
      energyBreakdown,
      opexBreakdown,
      expenseAudit: expEval.auditRows,
      pendingExpensesCount: expEval.pendingCount,
      pendingValidationCount: expEval.pendingValidationCount,
      confirmedOpex,
      pendingValidationOpex,
      estimatedPendingFingerlingCost,
      otherCosts,
      totalOpex,
      harvestRevenue: harvestRevenueTotal,
      otherRevenues: otherRevenuesThisMonth,
      grossRevenue,
      revenue: grossRevenue,
      cashReceipts,
      accountsReceivable,
      cashFeedPayments,
      cashOtherPayments,
      cashOperatingOutflows,
      accountsPayable,
      variableCosts,
      fixedCosts,
      opResult,
      taxes,
      financialExpenses,
      netResult,
      operatingCashFlow,
      monthlyCashFlow,
      openingCashReserve,
      aporte,
      cumulativeAportes,
      cumulativeGrossRevenue,
      cumulativeTotalOpex,
      cumulativeOpResult,
      externalFinancing,
      cumulativeExternalFinancing,
      tankInvestment,
      extraCapex: extraCapexThisMonth,
      totalCapex: totalCapexThisMonth,
      cumulativeInvestment,
      cumulativeCapex,
      cumulativePurchasedTanks,
      cashBeforeCapex,
      workingCapitalRequired,
      desiredSafetyReserve,
      effectiveSafetyReserve,
      reservedWorkingCapital: desiredSafetyReserve,
      committedCash,
      freeCashBeforeCapex,
      freeCashAfterCapex,
      availableForInvestment: freeCashBeforeCapex,
      cashReserve,
      blockedByCash,
      costPerKgProduced,
      revenuePerKg,
      costPerTank,
      revenuePerTank,
      feedPerKgProduced,
      capitalNeedCumulative: cumulativeCapitalNeed,
      roiPct,
      breakEvenReached: breakEvenMonth !== null,
      operatingMarginPct,
      netMarginPct,
      cohorts: cohortSnapshots,
      auditAlerts,
    });
  }

  // Build TankHistoryRecord[] per tank
  const tanksHistory: TankHistoryRecord[] = tankUnitsState.map((tu) => {
    const tankCohorts = cohorts
      .filter((c) => c.originTankIds.includes(tu.tankId))
      .sort((a, b) =>
        a.stockingMonth !== b.stockingMonth
          ? a.stockingMonth - b.stockingMonth
          : a.cycleNumber - b.cycleNumber
      );

    const cycles: TankCycleRecord[] = tankCohorts.map((c) => {
      const tankShare = 1 / Math.max(1, c.tankCount);
      const totalHarvestedKg =
        c.harvestHistory.reduce((s, h) => s + h.harvestKg, 0) * tankShare;
      const totalHarvestedFish =
        c.harvestHistory.reduce((s, h) => s + h.harvestedFish, 0) * tankShare;
      const totalRev =
        c.harvestHistory.reduce((s, h) => s + h.revenue, 0) * tankShare;
      const lastHarv =
        c.harvestHistory.length > 0
          ? c.harvestHistory[c.harvestHistory.length - 1]
          : null;
      const feedCost = c.costHistory.totalFeedCost * tankShare;
      const fingCost = c.costHistory.totalFingerlingCost * tankShare;
      const enCost = c.costHistory.totalEnergyCost * tankShare;

      return {
        cohortId: c.id,
        batchCode: c.batchCode,
        cycleNumber: c.cycleNumber,
        cycleDurationMonths: c.cycleDurationMonths,
        stockingMonth: c.stockingMonth,
        stockingDate: c.stockingDate,
        plannedHarvestMonth: c.plannedHarvestMonth,
        plannedHarvestDate: formatMonthDateLabel(
          state.projectStartDate,
          c.plannedHarvestMonth
        ),
        actualHarvestMonth: c.closedMonth ?? (lastHarv ? lastHarv.month : null),
        actualHarvestDate:
          c.closedMonth || lastHarv
            ? formatMonthDateLabel(
                state.projectStartDate,
                (c.closedMonth ?? lastHarv?.month) as number
              )
            : null,
        status: c.status,
        initialFingerlings: Math.round(c.initialFingerlings * tankShare),
        plannedHarvestedFish:
          totalHarvestedFish > 0
            ? Math.round(totalHarvestedFish)
            : Math.round(c.aliveFishTotal * tankShare),
        plannedAvgWeightG:
          lastHarv?.avgWeightG ??
          (c.currentAvgWeightG > 0 ? c.currentAvgWeightG : state.desiredHarvestWeightG),
        plannedHarvestKg: totalHarvestedKg,
        plannedRevenueBRL: totalRev,
        plannedFeedKg: c.costHistory.totalFeedKg * tankShare,
        totalFeedCostBRL: feedCost,
        totalFingerlingCostBRL: fingCost,
        totalEnergyCostBRL: enCost,
        totalBatchCostBRL: feedCost + fingCost + enCost,
        actualRecord: state.actualBatchRecords[c.batchCode],
      };
    });

    const activeC = tankCohorts.find((c) => c.status === 'active') || null;
    const lastRowSnap = rows[rows.length - 1]?.tankUnits.find(
      (t) => t.tankId === tu.tankId
    );

    return {
      tankId: tu.tankId,
      volumeM3: state.tankVolumeM3,
      acquisitionMonth: tu.acquisitionMonth,
      acquisitionDate: formatMonthDateLabel(state.projectStartDate, tu.acquisitionMonth),
      builtMonth: tu.builtMonth,
      builtDate: formatMonthDateLabel(state.projectStartDate, tu.builtMonth),
      installedMonth: tu.installedMonth,
      installedDate: formatMonthDateLabel(state.projectStartDate, tu.installedMonth),
      currentOperationalStatus:
        lastRowSnap?.operationalStatus || 'Disponível para povoamento',
      currentBatchCode: activeC ? activeC.batchCode : null,
      nextHarvestMonth: activeC ? activeC.plannedHarvestMonth : null,
      nextHarvestDate: activeC
        ? formatMonthDateLabel(state.projectStartDate, activeC.plannedHarvestMonth)
        : null,
      totalCyclesCount: cycles.length,
      completedCyclesCount: cycles.filter((cc) => cc.status === 'closed').length,
      totalHarvestedKg: cycles.reduce((s, cc) => s + cc.plannedHarvestKg, 0),
      totalRevenueBRL: cycles.reduce((s, cc) => s + cc.plannedRevenueBRL, 0),
      totalFeedKg: cycles.reduce((s, cc) => s + cc.plannedFeedKg, 0),
      totalDirectCostBRL: cycles.reduce((s, cc) => s + cc.totalBatchCostBRL, 0),
      cycles,
      events: events.filter((e) => e.tankId === tu.tankId),
    };
  });

  const lastRow = rows[rows.length - 1];
  const totalHarvestKgSum = rows.reduce((s, r) => s + r.harvestKg, 0);
  const totalOpexSum = rows.reduce((s, r) => s + r.totalOpex, 0);
  const totalGrossRevSum = rows.reduce((s, r) => s + r.grossRevenue, 0);
  const totalOpResSum = rows.reduce((s, r) => s + r.opResult, 0);
  const totalNetResSum = rows.reduce((s, r) => s + r.netResult, 0);

  const breakEvenByDef: Record<BreakEvenDefinition, number | null> = {
    monthly_op_result: firstPositiveMonthlyOpResultMonth,
    cumulative_op_result: firstPositiveCumulativeOpResultMonth,
    monthly_cash_flow: firstPositiveMonthlyCashFlowMonth,
    cumulative_cash_balance: firstPositiveCashBalanceMonth,
    revenue_covers_opex: firstRevenueCoversOpexMonth,
    result_covers_opex_and_capex: firstResultCoversOpexAndCapexMonth,
  };
  const resolvedBreakEvenMonth =
    breakEvenByDef[selectedBreakEvenDef] ?? breakEvenMonth;
  const breakEvenMetrics: BreakEvenMetrics = {
    firstPositiveMonthlyOpResultMonth,
    firstPositiveCumulativeOpResultMonth,
    firstPositiveMonthlyCashFlowMonth,
    firstPositiveCashBalanceMonth,
    firstRevenueCoversOpexMonth,
    firstResultCoversOpexAndCapexMonth,
    selectedDefinition: selectedBreakEvenDef,
    selectedMonth: resolvedBreakEvenMonth,
  };

  for (const rowItem of rows) {
    rowItem.breakEvenReached =
      resolvedBreakEvenMonth !== null && rowItem.month >= resolvedBreakEvenMonth;
  }

  const summary: SimulationSummary = {
    horizonMonths: state.horizon,
    growoutMonths,
    totalCyclesCompleted: cohorts.filter((c) => c.status === 'closed').length,
    totalHarvestKg: totalHarvestKgSum,
    totalHarvestedFish: rows.reduce((s, r) => s + r.harvestedFishCount, 0),
    totalGrossRevenue: totalGrossRevSum,
    totalOtherRevenues: rows.reduce((s, r) => s + r.otherRevenues, 0),
    totalOpex: totalOpexSum,
    totalTaxes: rows.reduce((s, r) => s + r.taxes, 0),
    totalOpResult: totalOpResSum,
    totalNetResult: totalNetResSum,
    totalTankCapex: cumulativeInvestment,
    totalExtraCapex: cumulativeExtraCapex,
    totalCapex: cumulativeCapex,
    totalAportes: cumulativeAportes,
    finalBuiltTanks: lastRow?.builtTanks ?? state.initialBuiltTanks,
    finalPlannedBuiltTanks: lastRow?.plannedBuiltTanks ?? state.initialBuiltTanks,
    finalPopulatedTanks: lastRow?.populatedTanks ?? 0,
    finalCashReserve: lastRow?.cashReserve ?? 0,
    avgCostPerKg: totalHarvestKgSum > 0 ? totalOpexSum / totalHarvestKgSum : 0,
    operatingMarginPct:
      totalGrossRevSum > 0 ? (totalOpResSum / totalGrossRevSum) * 100 : 0,
    roiPct: lastRow?.roiPct ?? null,
    breakEvenMonth: resolvedBreakEvenMonth,
    breakEvenMetrics,
    confirmedTotalOpex: rows.reduce((s, r) => s + r.confirmedOpex, 0),
    pendingValidationTotalOpex: rows.reduce((s, r) => s + r.pendingValidationOpex, 0),
    estimatedTotalPendingFingerlingCost: rows.reduce(
      (s, r) => s + r.estimatedPendingFingerlingCost,
      0
    ),
    zeroHarvestMonthsAfterM7: rows.filter((r) => r.month >= 7 && r.harvestKg <= 0.01)
      .length,
  };

  return {
    rows,
    cohorts,
    constrainedMonths,
    tanksHistory,
    events,
    breakEvenMonth: resolvedBreakEvenMonth,
    summary,
  };
}

/**
 * Snapshot de referência pré-auditoria (modelo original antes das correções de auditoria).
 * Usado para o comparativo Antes vs. Depois na aba Auditoria.
 */
export const PRE_AUDIT_PROJECTION_BASELINE: PreAuditProjectionSnapshot = {
  capturedAtLabel: 'Baseline pré-auditoria (M12→195 tq, 5m, sem ajuste de escala)',
  opResultM1: -41148.32,
  opexM1: 41148.32,
  energyM1: 17074.37,
  fixedCostsM1: 33529.38,
  opResultM12: 3928.61,
  opResultM24: 28481.61,
  opResultM36: 74384.88,
  opResultM45: 194022.41,
  opResultM60: 378028.11,
  opResultM72: 635941.15,
  breakEvenMonth: 34,
  cumulativeNetResultM72: 11015792.59,
};

export function captureProjectionSnapshot(
  rows: SimRow[],
  summary: SimulationSummary,
  label = 'Modelo atual auditado'
): PreAuditProjectionSnapshot {
  const at = (m: number) => rows.find((r) => r.month === m);
  const m1 = at(1);
  return {
    capturedAtLabel: label,
    opResultM1: m1?.opResult ?? 0,
    opexM1: m1?.totalOpex ?? 0,
    energyM1: m1?.energyCost ?? 0,
    fixedCostsM1: m1?.fixedCosts ?? 0,
    opResultM12: at(12)?.opResult ?? 0,
    opResultM24: at(24)?.opResult ?? 0,
    opResultM36: at(36)?.opResult ?? 0,
    opResultM45: at(45)?.opResult ?? 0,
    opResultM60: at(60)?.opResult ?? 0,
    opResultM72: at(72)?.opResult ?? 0,
    breakEvenMonth: summary.breakEvenMonth,
    cumulativeNetResultM72: summary.totalNetResult,
  };
}

/**
 * Stage 1 audit reference snapshot reproducing the pre-audit CSV baseline
 * for historical regression comparison.
 */
export function runPreAuditBaselineReference(horizon = 72): SimRow[] {
  return runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    horizon,
    maxTanks: 100,
    rampTreatment: 'clean',
    aporteStartMonth: 6,
    growoutMonths: 5,
    minCommercialWeightG: 500,
    desiredHarvestWeightG: 500,
    targetHarvestWeightG: 500,
    initialFingerlingsPerTank: 15000,
    fingerlingPriceConfigured: true,
    opexConfig: {
      ...DEFAULTS_EXPANSION.opexConfig,
      fingerlingPrice: 0.25,
    },
    expenses: DEFAULTS_EXPANSION.expenses.map((e) =>
      e.id === 'exp-analise-fixa' ? { ...e, amount: 0 } : e
    ),
    initialWeightG: 5,
    monthlySurvivalPct: 98.8,
    cycleSurvivalPct: 95.2857,
    feedMethod: 'feeding_rate',
    harvestMethod: 'programmed_capacity',
    harvestStrategy: 'partial',
    restockingMode: 'partial_compatible',
    harvestTargetMode: 'proportional_per_tank',
    monthlyHarvestTargetKg: 15000,
    harvestRatePct: 20,
    constructionMonths: 1,
    prepMonths: 1,
    expansionStockingStartMonth: 13,
    expansionBatchSize: 2,
    continuousRestocking: false,
    legacySingleCohortMode: true,
    scaleSharedEnergyWithOccupancy: false,
    useAgeBasedTankEnergy: false,
    tanksPerPlant: 9999,
    initialCashBalance: 0,
    equipment: DEFAULT_EQUIPMENT.map((eq) => ({
      ...eq,
      enabled: true,
      ...(eq.id === 'eq-aerators' ? { utilizationFactor: 0.7 } : {}),
    })),
    taxConfig: {
      regimeName: 'Sem tributação (pré-auditoria)',
      taxBase: 'gross_revenue',
      ratePct: 0,
      financialExpensesMonthly: 0,
      configured: true,
    },
  }).rows;
}

export function compareGrowoutCycles(
  baseState: ExpansionState
): CycleComparatorResult {
  const buildCycleScenario = (months: 5 | 6, label: string): CycleScenarioSummary => {
    const monthlySurv = Number(
      (
        Math.pow(Math.max(0.4, baseState.cycleSurvivalPct / 100), 1 / months) * 100
      ).toFixed(4)
    );
    const res = runExpansionSimulation({
      ...baseState,
      growoutMonths: months,
      monthlySurvivalPct: monthlySurv,
    });
    return {
      ...res.summary,
      label,
      rows: res.rows,
    };
  };

  const cycle5 = buildCycleScenario(5, 'Ciclo de 5 meses pós-repovoamento');
  const cycle6 = buildCycleScenario(6, 'Ciclo de 6 meses pós-repovoamento');

  return {
    cycle5,
    cycle6,
    deltas: {
      cyclesDiff: cycle5.totalCyclesCompleted - cycle6.totalCyclesCompleted,
      harvestKgDiff: cycle5.totalHarvestKg - cycle6.totalHarvestKg,
      revenueDiff: cycle5.totalGrossRevenue - cycle6.totalGrossRevenue,
      opResultDiff: cycle5.totalOpResult - cycle6.totalOpResult,
      netResultDiff: cycle5.totalNetResult - cycle6.totalNetResult,
      finalCashDiff: cycle5.finalCashReserve - cycle6.finalCashReserve,
      builtTanksDiff: cycle5.finalBuiltTanks - cycle6.finalBuiltTanks,
      capexDiff: cycle5.totalCapex - cycle6.totalCapex,
      costPerKgDiff: cycle5.avgCostPerKg - cycle6.avgCostPerKg,
    },
  };
}

// ============================================================================
// Stabilized Regime Simulator (§10)
// ============================================================================

export function simulateStabilizedRegime(
  inputs: StabilizedRegimeInputs
): StabilizedRegimeResult {
  const maxFarmBiomassKg =
    Math.max(1, inputs.tanksCount) *
    Math.max(1, inputs.tankVolumeM3) *
    Math.max(1, inputs.maxDensityKgM3);

  const harvestablePerTankKg =
    inputs.tanksCount > 0 ? inputs.monthlyHarvestTargetKg / inputs.tanksCount : 0;

  const requiredBiomassForTargetKg = Math.min(
    maxFarmBiomassKg * 1.5,
    inputs.monthlyHarvestTargetKg * Math.max(1, inputs.growoutMonths) * 0.52
  );
  const sustainable =
    inputs.monthlyHarvestTargetKg <= maxFarmBiomassKg &&
    requiredBiomassForTargetKg <= maxFarmBiomassKg;

  const capacityMarginPct =
    maxFarmBiomassKg > 0
      ? ((maxFarmBiomassKg - requiredBiomassForTargetKg) / maxFarmBiomassKg) * 100
      : 0;

  const marketFishPerMonth =
    (inputs.monthlyHarvestTargetKg * 1000) /
    Math.max(100, inputs.desiredHarvestWeightG);
  const survivalFactor = Math.max(0.5, Math.min(1, inputs.monthlySurvivalPct / 100));
  const expectedCycleSurvival = Math.pow(
    survivalFactor,
    Math.max(1, Math.round(inputs.growoutMonths))
  );
  const neededFingerlingsPerMonth = Math.round(
    marketFishPerMonth / Math.max(0.4, expectedCycleSurvival)
  );
  const fingerlingCostMonthly =
    neededFingerlingsPerMonth * Math.max(0, inputs.fingerlingPrice);

  const estimatedFeedKgMonthly =
    inputs.monthlyHarvestTargetKg * Math.max(0.5, inputs.fca);
  const feedCostMonthly = estimatedFeedKgMonthly * Math.max(0, inputs.feedPricePerKg);

  const totalOpexMonthly =
    feedCostMonthly +
    Math.max(0, inputs.energyMonthlyCost) +
    fingerlingCostMonthly +
    Math.max(0, inputs.otherCostsMonthly);

  const grossRevenueMonthly =
    inputs.monthlyHarvestTargetKg * Math.max(0, inputs.fishPricePerKg);
  const operatingResultMonthly = grossRevenueMonthly - totalOpexMonthly;
  const taxesMonthly = grossRevenueMonthly * (Math.max(0, inputs.taxRatePct) / 100);
  const netResultMonthly = operatingResultMonthly - taxesMonthly;
  const monthlyCashVariation =
    netResultMonthly + Math.max(0, inputs.monthlyAporte) - Math.max(0, inputs.monthlyCapex);

  const costPerKgProduced =
    inputs.monthlyHarvestTargetKg > 0
      ? totalOpexMonthly / inputs.monthlyHarvestTargetKg
      : 0;
  const operatingMarginPct =
    grossRevenueMonthly > 0
      ? (operatingResultMonthly / grossRevenueMonthly) * 100
      : 0;

  return {
    maxFarmBiomassKg,
    requiredBiomassForTargetKg,
    capacityMarginPct,
    harvestablePerTankKg,
    marketFishPerMonth: Math.round(marketFishPerMonth),
    expectedCycleSurvivalPct: expectedCycleSurvival * 100,
    neededFingerlingsPerMonth,
    fingerlingCostMonthly,
    estimatedFeedKgMonthly,
    feedCostMonthly,
    energyCostMonthly: inputs.energyMonthlyCost,
    otherCostsMonthly: inputs.otherCostsMonthly,
    totalOpexMonthly,
    grossRevenueMonthly,
    operatingResultMonthly,
    taxesMonthly,
    netResultMonthly,
    monthlyCashVariation,
    costPerKgProduced,
    operatingMarginPct,
    sustainable,
  };
}

// ============================================================================
// 72-Month Scenario Presets (Conservador / Base / Otimista — §12)
// ============================================================================

export function buildPresetScenarioState(
  baseState: ExpansionState,
  key: PresetScenarioKey
): ExpansionState {
  if (key === 'base') {
    return { ...baseState };
  }
  if (key === 'conservador') {
    const cycleSurv = Math.max(85, Number((baseState.cycleSurvivalPct - 3).toFixed(1)));
    return {
      ...baseState,
      fishPrice: Math.max(7.5, Number((baseState.fishPrice * 0.92).toFixed(2))),
      feedCost: Number((baseState.feedCost * 1.08).toFixed(2)),
      fca: Number((baseState.fca + 0.12).toFixed(2)),
      cycleSurvivalPct: cycleSurv,
      monthlySurvivalPct: Number(
        (Math.pow(cycleSurv / 100, 1 / Math.max(2, baseState.growoutMonths)) * 100).toFixed(4)
      ),
      tankCost: Math.round(baseState.tankCost * 1.15),
      reserveMonths: Math.max(2.0, baseState.reserveMonths),
    };
  }
  // otimista
  const cycleSurv = Math.min(98, Number((baseState.cycleSurvivalPct + 1.5).toFixed(1)));
  return {
    ...baseState,
    fishPrice: Number((baseState.fishPrice * 1.08).toFixed(2)),
    feedCost: Number((baseState.feedCost * 0.94).toFixed(2)),
    fca: Math.max(1.15, Number((baseState.fca - 0.1).toFixed(2))),
    cycleSurvivalPct: cycleSurv,
    monthlySurvivalPct: Number(
      (Math.pow(cycleSurv / 100, 1 / Math.max(2, baseState.growoutMonths)) * 100).toFixed(4)
    ),
    tankCost: Math.round(baseState.tankCost * 0.95),
  };
}

export interface PresetScenario72Summary {
  key: PresetScenarioKey;
  label: string;
  description: string;
  state: ExpansionState;
  rows: SimRow[];
  totalAportes: number;
  totalRevenue: number;
  totalOpex: number;
  totalOpResult: number;
  totalInvestments: number;
  totalHarvestKg: number;
  finalBuiltTanks: number;
  finalPopulatedTanks: number;
  finalCash: number;
}

export function runScenarioPresets72m(
  baseState: ExpansionState
): PresetScenario72Summary[] {
  const defs: Array<{ key: PresetScenarioKey; label: string; description: string }> = [
    {
      key: 'conservador',
      label: 'Conservador',
      description: 'Preço -8%, ração +8%, FCA +0,12, sobrevivência -3 p.p., tanque +15% e reserva ≥2m.',
    },
    {
      key: 'base',
      label: 'Base (Parâmetros Atuais)',
      description: 'Projeção integral com as premissas zootécnicas e financeiras ativas no projeto.',
    },
    {
      key: 'otimista',
      label: 'Otimista',
      description: 'Preço +8%, ração -6%, FCA -0,10, sobrevivência +1,5 p.p. e tanque -5%.',
    },
  ];

  return defs.map((d) => {
    const presetState = buildPresetScenarioState(baseState, d.key);
    const { rows } = runExpansionSimulation(presetState);
    const last = rows[rows.length - 1];
    return {
      key: d.key,
      label: d.label,
      description: d.description,
      state: presetState,
      rows,
      totalAportes: rows.reduce((s, r) => s + r.aporte, 0),
      totalRevenue: rows.reduce((s, r) => s + r.grossRevenue, 0),
      totalOpex: rows.reduce((s, r) => s + r.totalOpex, 0),
      totalOpResult: rows.reduce((s, r) => s + r.opResult, 0),
      totalInvestments: rows.reduce((s, r) => s + r.tankInvestment, 0),
      totalHarvestKg: rows.reduce((s, r) => s + r.harvestKg, 0),
      finalBuiltTanks: last?.builtTanks ?? presetState.initialBuiltTanks,
      finalPopulatedTanks: last?.populatedTanks ?? 0,
      finalCash: last?.cashReserve ?? 0,
    };
  });
}

// ============================================================================
// Scenario Comparison Simulation (harmonized with M12 + progressive stocking)
// ============================================================================

export type ScenarioType = 'base' | 'factory' | 'solar' | 'both';
export type PriorityOrder = 'factory-first' | 'solar-first';
export type AcqMode = 'sequential' | 'simultaneous';

export interface ComparisonInputs {
  horizon: number;
  selected: ScenarioType;
  minSafety: number;
  trigFactory: number;
  trigSolar: number;
  priority: PriorityOrder;
  acqMode: AcqMode;
  taxOpexPct: number;
  fCapex: number;
  fCapKg: number;
  fRaw: number;
  fInd: number;
  fLabor: number;
  fEnergyKwh: number;
  fMaint: number;
  sCapex: number;
  sKwp: number;
  sGen: number;
  sCons: number;
  sTariff: number;
  sComp: number;
  sMaint: number;
}

export const DEFAULTS_COMPARISON: ComparisonInputs = {
  horizon: 36,
  selected: 'both',
  minSafety: 350000,
  trigFactory: 1000000,
  trigSolar: 1150000,
  priority: 'factory-first',
  acqMode: 'sequential',
  taxOpexPct: 18,
  fCapex: 650000,
  fCapKg: 120000,
  fRaw: 2.35,
  fInd: 0.3,
  fLabor: 12000,
  fEnergyKwh: 8500,
  fMaint: 3500,
  sCapex: 780000,
  sKwp: 220,
  sGen: 28500,
  sCons: 32000,
  sTariff: 0.82,
  sComp: 85,
  sMaint: 1400,
};

export interface ScenarioResult {
  type: ScenarioType;
  capex: number;
  avgFeedPerKg: number;
  costPerKgFish: number;
  netMarginPct: number | null;
  totalRev: number;
  totalCashFlow: number;
  paybackMonths: number | null;
  finalCash: number;
  factoryMonth: number | null;
  solarMonth: number | null;
  avgMonthlySaving: number;
  series: Array<{ month: number; cash: number; tanks: number; newTanks: number }>;
}

export function simulateScenario(
  type: ScenarioType,
  inp: ComparisonInputs,
  baseExpansionState: ExpansionState = DEFAULTS_EXPANSION
): ScenarioResult {
  const baseSim = runExpansionSimulation({
    ...baseExpansionState,
    horizon: inp.horizon,
  });
  const baseRows = baseSim.rows;
  const commFeedCost = baseExpansionState.feedCost;
  const fEnergyCost = inp.fEnergyKwh * baseExpansionState.energyTariff;
  const factoryFixedMonthly = inp.fLabor + fEnergyCost + inp.fMaint;

  let cash = 0;
  let totalRev = 0;
  let totalCashFlow = 0;
  let totalNetResult = 0;
  let factoryMonth: number | null = null;
  let solarMonth: number | null = null;
  let totalFeedKgUsed = 0;
  let totalFishKgProd = 0;
  let totalFeedAndEnergyCost = 0;
  let totalFactorySaving = 0;
  let totalSolarSaving = 0;
  let factoryActiveMonths = 0;
  let solarActiveMonths = 0;
  const series: Array<{ month: number; cash: number; tanks: number; newTanks: number }> = [];

  for (const r of baseRows) {
    const m = r.month;
    const canBuyFactory = (type === 'factory' || type === 'both') && !factoryMonth;
    const canBuySolar = (type === 'solar' || type === 'both') && !solarMonth;

    let extraCapexNow = 0;
    if (
      type === 'factory' &&
      canBuyFactory &&
      cash >= inp.trigFactory &&
      cash - inp.fCapex >= inp.minSafety
    ) {
      extraCapexNow += inp.fCapex;
      factoryMonth = m;
    } else if (
      type === 'solar' &&
      canBuySolar &&
      cash >= inp.trigSolar &&
      cash - inp.sCapex >= inp.minSafety
    ) {
      extraCapexNow += inp.sCapex;
      solarMonth = m;
    } else if (type === 'both') {
      if (inp.acqMode === 'simultaneous') {
        if (
          canBuyFactory &&
          canBuySolar &&
          cash >= inp.fCapex + inp.sCapex + inp.minSafety
        ) {
          extraCapexNow += inp.fCapex + inp.sCapex;
          factoryMonth = m;
          solarMonth = m;
        }
      } else if (inp.priority === 'factory-first') {
        if (
          canBuyFactory &&
          cash >= inp.trigFactory &&
          cash - inp.fCapex >= inp.minSafety
        ) {
          extraCapexNow += inp.fCapex;
          factoryMonth = m;
        } else if (
          canBuySolar &&
          factoryMonth &&
          cash >= inp.trigSolar &&
          cash - inp.sCapex >= inp.minSafety
        ) {
          extraCapexNow += inp.sCapex;
          solarMonth = m;
        }
      } else {
        if (
          canBuySolar &&
          cash >= inp.trigSolar &&
          cash - inp.sCapex >= inp.minSafety
        ) {
          extraCapexNow += inp.sCapex;
          solarMonth = m;
        } else if (
          canBuyFactory &&
          solarMonth &&
          cash >= inp.trigFactory &&
          cash - inp.fCapex >= inp.minSafety
        ) {
          extraCapexNow += inp.fCapex;
          factoryMonth = m;
        }
      }
    }

    const ownFeedUnitCost =
      inp.fRaw + inp.fInd + factoryFixedMonthly / Math.max(1, r.feedKg);
    const feedUnitCost = factoryMonth
      ? Math.min(commFeedCost, ownFeedUnitCost)
      : commFeedCost;
    const feedCost = factoryMonth ? r.feedKg * feedUnitCost : r.feedCost;
    const feedSaving = Math.max(0, r.feedCost - feedCost);

    const solarSaving = solarMonth
      ? Math.max(
          0,
          Math.min(inp.sGen, r.energyKwh) *
            baseExpansionState.energyTariff *
            (inp.sComp / 100) -
            inp.sMaint
        )
      : 0;
    const energyCost = Math.max(0, r.energyCost - solarSaving);

    if (factoryMonth) {
      totalFactorySaving += feedSaving;
      factoryActiveMonths++;
    }
    if (solarMonth) {
      totalSolarSaving += solarSaving;
      solarActiveMonths++;
    }

    const monthCashFlow =
      r.monthlyCashFlow + feedSaving + solarSaving - extraCapexNow;
    cash += monthCashFlow;

    totalRev += r.grossRevenue;
    totalCashFlow += monthCashFlow;
    totalNetResult += r.netResult + feedSaving + solarSaving;
    totalFeedKgUsed += r.feedKg;
    totalFishKgProd += r.harvestKg;
    totalFeedAndEnergyCost += feedCost + energyCost;

    series.push({
      month: m,
      cash,
      tanks: r.builtTanks,
      newTanks: r.purchasedExpansionTanks,
    });
  }

  const capex =
    (factoryMonth ? inp.fCapex : 0) + (solarMonth ? inp.sCapex : 0);
  const avgFeedPerKg =
    totalFeedKgUsed > 0
      ? factoryMonth
        ? Math.min(
            commFeedCost,
            inp.fRaw + inp.fInd + factoryFixedMonthly / (totalFeedKgUsed / inp.horizon)
          )
        : commFeedCost
      : commFeedCost;
  const costPerKgFish =
    totalFishKgProd > 0 ? totalFeedAndEnergyCost / totalFishKgProd : 0;

  const avgMonthlySaving =
    (factoryActiveMonths > 0 ? totalFactorySaving / factoryActiveMonths : 0) +
    (solarActiveMonths > 0 ? totalSolarSaving / solarActiveMonths : 0);
  const paybackMonths =
    capex > 0 && avgMonthlySaving > 0 ? Math.ceil(capex / avgMonthlySaving) : null;
  const netMarginPct = totalRev > 0 ? (totalNetResult / totalRev) * 100 : null;

  return {
    type,
    capex,
    avgFeedPerKg,
    costPerKgFish,
    netMarginPct,
    totalRev,
    totalCashFlow,
    paybackMonths,
    finalCash: cash,
    factoryMonth,
    solarMonth,
    avgMonthlySaving,
    series,
  };
}

// ============================================================================
// Biological Ramp Helpers
// ============================================================================

export type CohortStatus = 'maturation' | 'partial' | 'full' | 'risk';

export interface BiologicalState {
  refMonth: number;
  projHorizon: number;
  covDays: number;
  stockKg: number;
  feedPrice: number;
  fca: number;
  filterStatus: 'all' | CohortStatus;
  filterAge: 'all' | '1-4' | '5-6' | '7+';
}

export const DEFAULTS_BIOLOGICAL: BiologicalState = {
  refMonth: 12,
  projHorizon: 36,
  covDays: 30,
  stockKg: 35000,
  feedPrice: 4.0,
  fca: 1.4,
  filterStatus: 'all',
  filterAge: 'all',
};

export function harvestPct(age: number): number {
  return Math.round(getHarvestFactor(age) * 100);
}

export function feedPct(age: number): number {
  return Math.round(getFeedFactor(age) * 100);
}

export function biomassPct(age: number): number {
  return Math.min(100, Math.round((age / 7) * 100));
}

export function getSnapshotsAtMonth(
  refMonth: number,
  expansionState: ExpansionState = DEFAULTS_EXPANSION
): { row: SimRow; rows: SimRow[] } {
  const horizon = Math.max(1, refMonth);
  const { rows } = runExpansionSimulation({
    ...expansionState,
    horizon,
  });
  return { row: rows[rows.length - 1], rows };
}
