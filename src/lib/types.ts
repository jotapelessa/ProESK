export type RampTreatment = 'clean' | 'deduct';
export type ChartZoom = 'all' | '1-36' | '37-72';
export type FeedProjectionMethod = 'feeding_rate' | 'fca_growth';
export type HarvestMethod = 'live_biomass' | 'programmed_capacity';
export type HarvestStrategy = 'partial' | 'integral';
export type RestockingMode =
  | 'integral_tank_prep'
  | 'partial_compatible'
  | 'staggered_compartments';
export type HarvestTargetMode = 'proportional_per_tank' | 'fixed_monthly';
export type TankCalendarCellState = 'P' | 'C' | 'D' | 'L' | 'V';
export type TankOperationalStatus =
  | 'Planejado'
  | 'Adquirido'
  | 'Em construção'
  | 'Construído'
  | 'Instalado'
  | 'Disponível para povoamento'
  | 'Em crescimento'
  | 'Pronto para despesca'
  | 'Em despesca'
  | 'Disponível para novo povoamento';
export type PresetScenarioKey = 'conservador' | 'base' | 'otimista';
export type EquipmentScope = 'shared' | 'per_sector' | 'per_tank' | 'per_active_unit';
export type EquipmentOperationType = 'Contínuo 24h' | 'Cíclico' | 'Sob demanda';

export type ExpensePeriodicity =
  | 'monthly'
  | 'annual'
  | 'one_time'
  | 'per_populated_tank'
  | 'per_built_tank';
export type ExpenseClassification = 'fixed' | 'variable';
export type ExpenseOrigin = 'manual' | 'parametro_ras' | 'pendente';
export type ExpenseValidationStatus = 'validado' | 'pendente_validacao';

export type BreakEvenDefinition =
  | 'monthly_op_result'
  | 'cumulative_op_result'
  | 'monthly_cash_flow'
  | 'cumulative_cash_balance'
  | 'revenue_covers_opex'
  | 'result_covers_opex_and_capex';

export interface BreakEvenMetrics {
  firstPositiveMonthlyOpResultMonth: number | null;
  firstPositiveCumulativeOpResultMonth: number | null;
  firstPositiveMonthlyCashFlowMonth: number | null;
  firstPositiveCashBalanceMonth: number | null;
  firstRevenueCoversOpexMonth: number | null;
  firstResultCoversOpexAndCapexMonth: number | null;
  selectedDefinition: BreakEvenDefinition;
  selectedMonth: number | null;
}

export type AuditSeverity = 'critical' | 'warning' | 'pending';

export interface FeedingCurvePoint {
  age: number; // 1..7+
  label: string;
  minWeightG?: number;
  maxWeightG?: number;
  feedType: string;
  pelletSizeMm?: string;
  mealsPerDay?: number;
  phaseFeedPrice: number; // R$/kg
  dailyRatePct: number; // % of live biomass per day
  phaseFca: number; // FCA for this phase
  expectedMonthlyGainPct: number; // illustrative growth reference
}

export type ExtraInvestmentCategory =
  | 'Equipamentos'
  | 'Infraestrutura'
  | 'Reforma'
  | 'Energia Solar'
  | 'Fábrica de Ração'
  | 'Outros';

export interface ExtraInvestmentItem {
  id: string;
  name: string;
  category: ExtraInvestmentCategory;
  month: number;
  amount: number;
  enabled: boolean;
}

export interface BatchActualRecord {
  batchCode: string;
  actualHarvestKg?: number;
  actualAvgWeightG?: number;
  actualSurvivalPct?: number;
  actualFeedKg?: number;
  notes?: string;
}

export type ExpansionScheduleMode = 'cash_constrained' | 'planned';

export type ProductionEventType =
  | 'TANK_IMPLANTATION'
  | 'INITIAL_STOCKING'
  | 'BATCH_START'
  | 'BATCH_GROWTH'
  | 'FEED_CONSUMPTION'
  | 'HARVEST'
  | 'BATCH_CLOSE'
  | 'RESTOCKING'
  | 'NEXT_HARVEST_FORECAST'
  | 'COST_RECORD'
  | 'REVENUE_RECORD'
  | 'OPERATING_RESULT';

export interface ProductionEvent {
  id: string;
  tankId: string;
  batchCode: string | null;
  cohortId: number | null;
  date: string;
  month: number;
  type: ProductionEventType;
  quantity: number;
  unit: string;
  financialValueBRL: number;
  parentEventId: string | null;
  description: string;
}

export interface EquipmentItem {
  id: string;
  name: string;
  powerKw: number;
  quantity: number; // quantidade instalada
  activeQuantity?: number; // quantidade efetivamente ligada (default = quantity)
  hoursPerDay: number;
  daysPerMonth: number;
  utilizationFactor: number; // 0..1
  scope: EquipmentScope;
  operationType: EquipmentOperationType;
  sector: string;
  activationMonth: number;
  enabled: boolean;
  runWhenEmpty: boolean;
}

export interface ExpenseItem {
  id: string;
  name: string;
  category: string;
  amount: number;
  periodicity: ExpensePeriodicity;
  startMonth: number;
  endMonth: number; // 0 = sem fim
  incidenceRule: string;
  sizingCriteria?: string;
  validationStatus?: ExpenseValidationStatus;
  costCenter: string;
  classification: ExpenseClassification;
  competenceOffset: number;
  paymentDelayMonths: number;
  origin: ExpenseOrigin;
  configured: boolean;
  enabled: boolean;
}

export interface TaxConfig {
  regimeName: string;
  taxBase: 'gross_revenue' | 'operating_profit';
  ratePct: number; // %
  financialExpensesMonthly: number; // R$/mês
  configured: boolean;
}

export interface OpexConfig {
  fingerlingPrice: number; // R$/alevino
  laborMonthly: number;
  maintenanceFixed: number;
  maintenancePerTank: number;
  treatmentPerTank: number;
  medicinePerTank: number;
  waterAnalysisFixed: number;
  waterAnalysisPerTank: number;
  waterReplacementPerTank: number;
  adminMonthly: number;
  otherFixedMonthly: number;
}

export interface ExpansionState {
  horizon: number;
  projectStartDate: string; // YYYY-MM
  rampTreatment: RampTreatment;
  initialBuiltTanks: number;
  initialStockingSchedule: number[]; // M1..M11
  maxTanks: number;
  tankCost: number;
  monthlyAporte: number;
  aporteStartMonth: number;
  accelInterval: number;
  initialCap: number;
  fishPrice: number;
  feedCost: number;
  usePhaseFeedPrice: boolean;
  otherRevenuesMonthly: number;
  extraInvestments: ExtraInvestmentItem[];
  actualBatchRecords: Record<string, BatchActualRecord>;
  expansionScheduleMode: ExpansionScheduleMode;
  // Tank & Capacity parameters (§5)
  tankVolumeM3: number;
  maxOperationalDensityKgM3: number;
  effectiveDensityKgM3: number;
  // Harvest, Cycle & Restocking parameters (§1-§4)
  growoutMonths: number;
  cycleSanitaryPrepMonths: number;
  minCommercialWeightG: number;
  desiredHarvestWeightG: number;
  harvestMethod: HarvestMethod;
  harvestStrategy: HarvestStrategy;
  restockingMode: RestockingMode;
  harvestTargetMode: HarvestTargetMode;
  monthlyHarvestTargetKg: number;
  maxHarvestsPerMonth: number;
  harvestRatePct: number; // % (default 20% for partial, 100% for integral)
  continuousRestocking: boolean; // replace harvested/lost slots via new independent cohorts
  feedMethod: FeedProjectionMethod;
  fca: number;
  initialFingerlingsPerTank: number;
  fingerlingPriceConfigured: boolean;
  simulatedFingerlingPrice?: number;
  initialWeightG: number;
  targetHarvestWeightG: number;
  cycleSurvivalPct: number;
  monthlySurvivalPct: number;
  feedingDaysPerMonth: number;
  temperatureC: number;
  useTemperatureFactor: boolean;
  feedingCurve: FeedingCurvePoint[];
  // Energy parameters
  energyTariff: number; // R$/kWh
  tanksPerSector: number;
  equipment: EquipmentItem[];
  // Cost Center & Taxes
  expenses: ExpenseItem[];
  opexConfig: OpexConfig; // kept synchronized for compatibility
  taxConfig: TaxConfig;
  // Cash timing terms (§8)
  salesReceiptDelayMonths: number; // 0 = à vista, 1 = 30d, 2 = 60d
  feedPaymentDelayMonths: number; // 0 = à vista, 1 = 30d, 2 = 60d
  suppliersPaymentDelayMonths: number; // 0 = à vista, 1 = 30d, 2 = 60d
  // Pipeline post-M12
  constructionMonths: number;
  prepMonths: number;
  expansionStockingStartMonth: number;
  expansionBatchSize: number;
  // Working capital safety reserve
  preserveCushion: boolean;
  reserveMonths: number;
  minWorkingCapitalFixed: number;
  blockBelowMin: boolean;
  // Break-even definition selector
  breakEvenDefinition?: BreakEvenDefinition;
  // Initial cash balance at start of Month 1 & shared energy scaling
  initialCashBalance?: number;
  scaleSharedEnergyWithOccupancy?: boolean;
  useAgeBasedTankEnergy?: boolean;
  tanksPerPlant?: number;
  energyLoadMode?: 'lean' | 'full';
  firstHarvestMonth?: number;
  firstCycleDays?: number;
  growoutDays?: number;
  dayExactScheduling?: boolean;
  // Staff / HR parameters (synchronized with exp-salarios, exp-encargos, exp-alim-func)
  staffCount?: number;
  salaryPerEmployee?: number;
  payrollTaxPct?: number;
  mealAllowancePerEmployee?: number;
  // Internal baseline compatibility flag (used strictly by Stage 1 reproduction)
  legacySingleCohortMode?: boolean;
  // UI state
  selectedMonth: number;
  zoom: ChartZoom;
}

export interface CohortHarvestEvent {
  month: number;
  harvestKg: number;
  harvestedFish: number;
  avgWeightG: number;
  revenue: number;
}

export interface CohortCostHistory {
  totalFeedKg: number;
  totalFeedCost: number;
  totalFingerlingCost: number;
  totalEnergyCost: number;
}

export interface Cohort {
  id: number;
  batchCode: string;
  originTankIds: string[];
  originTankLabel: string;
  stockingMonth: number;
  growthStartMonth: number;
  stockingDate: string;
  cycleNumber: number;
  cycleDurationMonths: number;
  plannedHarvestMonth: number;
  parentCohortId: number | null;
  isReplacementBatch: boolean;
  tankCount: number;
  initialFingerlings: number;
  initialFingerlingsPerTank: number;
  initialWeightG: number;
  aliveFishTotal: number;
  cumulativeSurvivalPct: number;
  cumulativeMortalityFish: number;
  currentAvgWeightG: number;
  liveBiomassKg: number;
  estimatedCommercialMonth: number;
  estimatedCommercialDate: string;
  harvestHistory: CohortHarvestEvent[];
  costHistory: CohortCostHistory;
  status: 'active' | 'closed';
  closedMonth: number | null;
}

export interface CohortSnapshot {
  id: number;
  batchCode: string;
  originTankIds: string[];
  originTankLabel: string;
  stockingMonth: number;
  stockingDate: string;
  cycleNumber: number;
  parentCohortId: number | null;
  isReplacementBatch: boolean;
  age: number;
  tankCount: number;
  initialFingerlings: number;
  initialFingerlingsPerTank: number;
  initialWeightG: number;
  // Fish conservation
  initialFish: number;
  mortalityFish: number;
  cumulativeMortalityFish: number;
  harvestedFish: number;
  restockedFish: number;
  aliveFishTotal: number; // final fish
  cumulativeSurvivalPct: number;
  avgWeightG: number;
  // Biomass conservation
  initialBiomassKg: number;
  mortalityBiomassKg: number;
  biomassGainKg: number;
  restockedBiomassKg: number;
  preHarvestBiomassKg: number;
  biomassPerTankKg: number;
  totalBiomassKg: number; // final biomass
  // Feed
  feedType: string;
  feedPriceUsed: number;
  dailyRatePctUsed: number;
  dailyFeedKg: number;
  feedKg: number;
  feedCost: number;
  fcaUsed: number;
  impliedFca: number;
  // Harvest & Commercial readiness
  estimatedCommercialMonth: number;
  estimatedCommercialDate: string;
  eligibleForHarvest: boolean;
  harvestPct: number;
  harvestKg: number;
  harvestRevenue: number;
  harvestHistory: CohortHarvestEvent[];
  costHistory: CohortCostHistory;
  attributableEnergyCost: number;
  attributableTotalCost: number;
  phaseLabel: string;
  status: 'active' | 'closed';
}

export interface TankUnitSnapshot {
  tankId: string;
  acquisitionMonth: number;
  acquisitionDate: string;
  builtMonth: number;
  builtDate: string;
  installedMonth: number;
  installedDate: string;
  readyMonth: number;
  sanitaryPrepMonth: number | null;
  sanitaryPrepDate: string | null;
  stockingMonth: number | null;
  stockingDate: string | null;
  initialFingerlings: number;
  ageMonths: number;
  aliveFish: number;
  status: TankCalendarCellState;
  operationalStatus: TankOperationalStatus;
  cohortIds: number[];
  batchCodes: string[];
  liveBiomassKg: number;
  cumulativeFeedKg: number;
  capacityKg: number;
  utilizationPct: number;
  estimatedHarvestMonth: number | null;
  estimatedHarvestDate: string | null;
  lastHarvestMonth: number | null;
  lastHarvestDate: string | null;
  harvestKg: number;
  harvestRevenue: number;
  restockedFish: number;
  nextRestockMonth: number | null;
  nextRestockDate: string | null;
  sanitaryPrepRemaining: number;
}

export interface EquipmentAuditRow {
  id: string;
  name: string;
  sector: string;
  operationType: EquipmentOperationType;
  scope: EquipmentScope;
  powerKw: number;
  installedQuantity: number;
  baseQuantity: number;
  activeQuantity: number;
  hoursPerDay: number;
  daysPerMonth: number;
  utilizationFactor: number;
  kwh: number;
  tariff: number;
  cost: number;
  active: boolean;
}

export interface ExpenseAuditRow {
  id: string;
  name: string;
  category: string;
  costCenter: string;
  classification: ExpenseClassification;
  periodicity: ExpensePeriodicity;
  incidenceRule: string;
  sizingCriteria: string;
  validationStatus: ExpenseValidationStatus;
  competenceMonth: number;
  paymentMonth: number;
  origin: ExpenseOrigin;
  configured: boolean;
  enabled: boolean;
  amount: number;
}

export interface OpexBreakdown {
  feed: number;
  energy: number;
  fingerlings: number;
  labor: number; // Salários + Encargos + Alimentação
  maintenance: number;
  treatment: number; // Produtos químicos / tratamento
  medicine: number;
  waterAnalysis: number;
  waterReplacement: number;
  admin: number; // Admin + Internet + Contador + Seguros + Licenças
  other: number; // Combustível + Transporte + Outras despesas
  fixedTotal: number;
  variableTotal: number;
  total: number;
}

export interface EnergyBreakdown {
  sharedKwh: number;
  sectorKwh: number;
  tankKwh: number;
  effectiveUnitKwh: number;
  totalKwh: number;
  sharedCost: number;
  sectorCost: number;
  tankCost: number;
  effectiveUnitCost: number;
  totalCost: number;
  items: EquipmentAuditRow[];
}

export interface AuditAlert {
  severity: AuditSeverity;
  code: string;
  title: string;
  detail: string;
  month: number;
}

export interface PipelineBatch {
  purchaseMonth: number;
  count: number;
  builtMonth: number;
  readyMonth: number;
}

export interface SimRow {
  month: number;
  calendarLabel: string;
  cap: number;
  // Tank lifecycle states
  builtTanks: number;
  plannedNewTanks: number;
  plannedBuiltTanks: number;
  deferredExpansionTanks: number;
  cumulativeDeferredTanks: number;
  expansionDelayReason: string | null;
  installedTanks: number;
  availableTanks: number;
  populatedTanks: number;
  growingTanks: number;
  producingTanks: number;
  readyForHarvestTanksCount: number;
  harvestedTanksCount: number;
  harvestedFishCount: number;
  harvestedTankIds: string[];
  activeBatchesCount: number;
  fullRegimeTanks: number;
  newlyPopulatedTanks: number;
  purchasedExpansionTanks: number;
  tanksInConstruction: number;
  tanksInSanitaryPrep: number;
  tanksUnderConstruction: number; // construction + sanitary prep
  availableForStocking: number;
  // Continuous production & restocking (§2, §3, §5, §7, §9)
  plannedHarvestKg: number;
  commercialBiomassAvailableKg: number;
  harvestDeficitKg: number;
  harvestBatchesCount: number;
  harvestDeficitReason: string | null;
  neededRestockFingerlings: number;
  actualRestockedFingerlings: number;
  restockingDeficitFingerlings: number;
  initialStockingFingerlings: number;
  restockingFingerlings: number;
  expansionStockingFingerlings: number;
  totalFingerlingsPurchased: number;
  fingerlingCostTotal: number;
  newReplacementCohortsCount: number;
  expectedCycleSurvivalPct: number;
  totalAliveFish: number;
  totalMortalityFish: number;
  weightedAvgWeightG: number;
  avgBiomassPerPopulatedTankKg: number;
  referenceCapacity10TanksKg: number;
  totalInstalledCapacityKg: number;
  capacityUtilizationPct: number;
  growingCohortsCount: number;
  commercialCohortsCount: number;
  closedCohortsCount: number;
  tankUnits: TankUnitSnapshot[];
  // Biological & production
  initialBiomassKg: number;
  mortalityBiomassKg: number;
  biomassGrowthKg: number;
  restockedBiomassKg: number;
  preHarvestBiomassKg: number;
  liveBiomassKg: number; // final biomass
  harvestKg: number;
  feedKg: number;
  feedCost: number;
  // Energy
  energyKwh: number;
  energyCost: number;
  energyBreakdown: EnergyBreakdown;
  // OPEX & Cost Center
  opexBreakdown: OpexBreakdown;
  expenseAudit: ExpenseAuditRow[];
  pendingExpensesCount: number;
  pendingValidationCount: number;
  confirmedOpex: number;
  pendingValidationOpex: number;
  estimatedPendingFingerlingCost: number;
  otherCosts: number;
  totalOpex: number;
  // Financial & Taxes (§3 & §4 & §5) + Cash Timing (§8)
  harvestRevenue: number;
  otherRevenues: number;
  grossRevenue: number;
  revenue: number;
  cashReceipts: number;
  accountsReceivable: number;
  cashFeedPayments: number;
  cashOtherPayments: number;
  cashOperatingOutflows: number;
  accountsPayable: number;
  variableCosts: number;
  fixedCosts: number;
  opResult: number;
  taxes: number;
  financialExpenses: number;
  netResult: number;
  operatingCashFlow: number;
  monthlyCashFlow: number;
  openingCashReserve: number;
  aporte: number;
  cumulativeAportes: number;
  cumulativeGrossRevenue: number;
  cumulativeTotalOpex: number;
  cumulativeOpResult: number;
  externalFinancing: number;
  cumulativeExternalFinancing: number;
  tankInvestment: number;
  extraCapex: number;
  totalCapex: number;
  cumulativeInvestment: number;
  cumulativeCapex: number;
  cumulativePurchasedTanks: number;
  cashBeforeCapex: number;
  workingCapitalRequired: number;
  desiredSafetyReserve: number;
  effectiveSafetyReserve: number;
  reservedWorkingCapital: number; // alias of desiredSafetyReserve
  committedCash: number;
  freeCashBeforeCapex: number;
  freeCashAfterCapex: number;
  availableForInvestment: number;
  cashReserve: number;
  blockedByCash: boolean;
  // Unit economics & KPIs
  costPerKgProduced: number;
  revenuePerKg: number;
  costPerTank: number;
  revenuePerTank: number;
  feedPerKgProduced: number;
  capitalNeedCumulative: number;
  roiPct: number | null;
  breakEvenReached: boolean;
  operatingMarginPct: number | null;
  netMarginPct: number | null;
  // Audit
  cohorts: CohortSnapshot[];
  auditAlerts: AuditAlert[];
}

export interface TankCycleRecord {
  cohortId: number;
  batchCode: string;
  cycleNumber: number;
  cycleDurationMonths: number;
  stockingMonth: number;
  stockingDate: string;
  plannedHarvestMonth: number;
  plannedHarvestDate: string;
  actualHarvestMonth: number | null;
  actualHarvestDate: string | null;
  status: 'active' | 'closed';
  initialFingerlings: number;
  plannedHarvestedFish: number;
  plannedAvgWeightG: number;
  plannedHarvestKg: number;
  plannedRevenueBRL: number;
  plannedFeedKg: number;
  totalFeedCostBRL: number;
  totalFingerlingCostBRL: number;
  totalEnergyCostBRL: number;
  totalBatchCostBRL: number;
  actualRecord?: BatchActualRecord;
}

export interface TankHistoryRecord {
  tankId: string;
  volumeM3: number;
  acquisitionMonth: number;
  acquisitionDate: string;
  builtMonth: number;
  builtDate: string;
  installedMonth: number;
  installedDate: string;
  currentOperationalStatus: TankOperationalStatus;
  currentBatchCode: string | null;
  nextHarvestMonth: number | null;
  nextHarvestDate: string | null;
  totalCyclesCount: number;
  completedCyclesCount: number;
  totalHarvestedKg: number;
  totalRevenueBRL: number;
  totalFeedKg: number;
  totalDirectCostBRL: number;
  cycles: TankCycleRecord[];
  events: ProductionEvent[];
}

export interface SimulationSummary {
  horizonMonths: number;
  growoutMonths: number;
  totalCyclesCompleted: number;
  totalHarvestKg: number;
  totalHarvestedFish: number;
  totalGrossRevenue: number;
  totalOtherRevenues: number;
  totalOpex: number;
  totalTaxes: number;
  totalOpResult: number;
  totalNetResult: number;
  totalTankCapex: number;
  totalExtraCapex: number;
  totalCapex: number;
  totalAportes: number;
  finalBuiltTanks: number;
  finalPlannedBuiltTanks: number;
  finalPopulatedTanks: number;
  finalCashReserve: number;
  avgCostPerKg: number;
  operatingMarginPct: number;
  roiPct: number | null;
  breakEvenMonth: number | null;
  breakEvenMetrics: BreakEvenMetrics;
  confirmedTotalOpex: number;
  pendingValidationTotalOpex: number;
  estimatedTotalPendingFingerlingCost: number;
  zeroHarvestMonthsAfterM7: number;
}

export interface PreAuditProjectionSnapshot {
  capturedAtLabel: string;
  opResultM1: number;
  opexM1: number;
  energyM1: number;
  fixedCostsM1: number;
  opResultM12: number;
  opResultM24: number;
  opResultM36: number;
  opResultM45: number;
  opResultM60: number;
  opResultM72: number;
  breakEvenMonth: number | null;
  cumulativeNetResultM72: number;
}

export interface CycleScenarioSummary extends SimulationSummary {
  label: string;
  rows: SimRow[];
}

export interface CycleComparatorResult {
  cycle5: CycleScenarioSummary;
  cycle6: CycleScenarioSummary;
  deltas: {
    cyclesDiff: number;
    harvestKgDiff: number;
    revenueDiff: number;
    opResultDiff: number;
    netResultDiff: number;
    finalCashDiff: number;
    builtTanksDiff: number;
    capexDiff: number;
    costPerKgDiff: number;
  };
}

export interface StabilizedRegimeInputs {
  tanksCount: number;
  tankVolumeM3: number;
  maxDensityKgM3: number;
  monthlyHarvestTargetKg: number;
  fishPricePerKg: number;
  desiredHarvestWeightG: number;
  growoutMonths: number;
  monthlySurvivalPct: number;
  feedPricePerKg: number;
  fca: number;
  fingerlingPrice: number;
  energyMonthlyCost: number;
  otherCostsMonthly: number;
  taxRatePct: number;
  monthlyAporte: number;
  monthlyCapex: number;
}

export interface StabilizedRegimeResult {
  maxFarmBiomassKg: number;
  requiredBiomassForTargetKg: number;
  capacityMarginPct: number;
  harvestablePerTankKg: number;
  marketFishPerMonth: number;
  expectedCycleSurvivalPct: number;
  neededFingerlingsPerMonth: number;
  fingerlingCostMonthly: number;
  estimatedFeedKgMonthly: number;
  feedCostMonthly: number;
  energyCostMonthly: number;
  otherCostsMonthly: number;
  totalOpexMonthly: number;
  grossRevenueMonthly: number;
  operatingResultMonthly: number;
  taxesMonthly: number;
  netResultMonthly: number;
  monthlyCashVariation: number;
  costPerKgProduced: number;
  operatingMarginPct: number;
  sustainable: boolean;
}
