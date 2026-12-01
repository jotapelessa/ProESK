import {
  ExpansionState,
  ProductionEvent,
  SimRow,
  SimulationSummary,
  TankHistoryRecord,
} from './types';

function escapeXml(value: unknown): string {
  const str = String(value ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildSimulationCsv(rows: SimRow[]): string {
  const header =
    'Mes;Calendario;Teto_Mes;Construidos;Disponiveis;Povoados;Em_Crescimento;Regime_Pleno;Novos_Lotes;Repos_Lotes;Adquiridos_Mes;Em_Construcao;Em_Obra;Em_Preparo_Sanitario;Peixes_Vivos;Peso_Medio_g;Biomassa_Viva_kg;Biomassa_Comercial_kg;Despesca_Planejada_kg;Despesca_kg;Deficit_Despesca_kg;Alevinos_Necessarios;Alevinos_Repovoados;Racao_kg;Custo_Racao_BRL;Energia_kWh;Custo_Energia_BRL;Outros_Custos_BRL;OPEX_Total_BRL;Receita_BRL;Recebimentos_Caixa_BRL;Contas_Receber_BRL;Pagamentos_Caixa_BRL;Contas_Pagar_BRL;Resultado_Op_BRL;Impostos_BRL;Desp_Financeiras_BRL;Resultado_Liq_BRL;Aporte_BRL;Financ_Externo_M1_5_BRL;Invest_Tanques_BRL;Reserva_Seguranca_BRL;Reserva_Desejada_BRL;Reserva_Efetiva_BRL;Caixa_Livre_Pre_CAPEX_BRL;Caixa_Livre_Pos_CAPEX_BRL;Fluxo_Caixa_Mes_BRL;Caixa_Disponivel_BRL;Alertas_Auditoria;Alevinos_Inicial_un;Alevinos_Reposicao_un;Alevinos_Expansao_un;Alevinos_Total_un;Custo_Alevinos_BRL;Tanques_Prontos_Despesca;Tanques_Despescados;Caixa_Inicial_Mes_BRL;Aportes_Acum_BRL;Receita_Acum_BRL;OPEX_Acum_BRL;Result_Op_Acum_BRL;Tanques_Planejados_Mes;Construidos_Planejados;Tanques_Adiados_Caixa;Motivo_Adiamento_Caixa;Tanques_Despescados_IDs;Peixes_Despescados_un;Outras_Receitas_BRL;CAPEX_Extra_BRL;CAPEX_Total_BRL;Custo_Por_Tanque_BRL;Receita_Por_Tanque_BRL;Racao_Por_Kg_Despescado;ROI_Pct;BreakEven_Atingido';
  const lines = rows.map((r) =>
    [
      r.month,
      r.calendarLabel,
      r.cap,
      r.builtTanks,
      r.availableTanks,
      r.populatedTanks,
      r.growingTanks,
      r.fullRegimeTanks,
      r.newlyPopulatedTanks,
      r.newReplacementCohortsCount,
      r.purchasedExpansionTanks,
      r.tanksUnderConstruction,
      r.tanksInConstruction,
      r.tanksInSanitaryPrep,
      r.totalAliveFish,
      r.weightedAvgWeightG.toFixed(1),
      r.liveBiomassKg.toFixed(1),
      r.commercialBiomassAvailableKg.toFixed(1),
      r.plannedHarvestKg.toFixed(1),
      r.harvestKg.toFixed(1),
      r.harvestDeficitKg.toFixed(1),
      r.neededRestockFingerlings,
      r.actualRestockedFingerlings,
      r.feedKg.toFixed(1),
      r.feedCost.toFixed(2),
      r.energyKwh.toFixed(1),
      r.energyCost.toFixed(2),
      r.otherCosts.toFixed(2),
      r.totalOpex.toFixed(2),
      r.revenue.toFixed(2),
      r.cashReceipts.toFixed(2),
      r.accountsReceivable.toFixed(2),
      r.cashOperatingOutflows.toFixed(2),
      r.accountsPayable.toFixed(2),
      r.opResult.toFixed(2),
      r.taxes.toFixed(2),
      r.financialExpenses.toFixed(2),
      r.netResult.toFixed(2),
      r.aporte.toFixed(2),
      r.externalFinancing.toFixed(2),
      r.tankInvestment.toFixed(2),
      r.reservedWorkingCapital.toFixed(2),
      r.desiredSafetyReserve.toFixed(2),
      r.effectiveSafetyReserve.toFixed(2),
      r.freeCashBeforeCapex.toFixed(2),
      r.freeCashAfterCapex.toFixed(2),
      r.monthlyCashFlow.toFixed(2),
      r.cashReserve.toFixed(2),
      r.auditAlerts.length,
      r.initialStockingFingerlings,
      r.restockingFingerlings,
      r.expansionStockingFingerlings,
      r.totalFingerlingsPurchased,
      r.fingerlingCostTotal.toFixed(2),
      r.readyForHarvestTanksCount,
      r.harvestedTanksCount,
      r.openingCashReserve.toFixed(2),
      r.cumulativeAportes.toFixed(2),
      r.cumulativeGrossRevenue.toFixed(2),
      r.cumulativeTotalOpex.toFixed(2),
      r.cumulativeOpResult.toFixed(2),
      r.plannedNewTanks,
      r.plannedBuiltTanks,
      r.deferredExpansionTanks,
      (r.expansionDelayReason || '').replace(/;/g, ','),
      r.harvestedTankIds.join(','),
      r.harvestedFishCount,
      r.otherRevenues.toFixed(2),
      r.extraCapex.toFixed(2),
      r.totalCapex.toFixed(2),
      r.costPerTank.toFixed(2),
      r.revenuePerTank.toFixed(2),
      r.feedPerKgProduced.toFixed(3),
      r.roiPct !== null ? r.roiPct.toFixed(2) : '',
      r.breakEvenReached ? 'SIM' : 'NAO',
    ].join(';')
  );
  return [header, ...lines].join('\n');
}

export function buildSimulationJson(
  state: ExpansionState,
  rows: SimRow[],
  constrainedMonths: number,
  extra?: {
    summary?: SimulationSummary;
    tanksHistory?: TankHistoryRecord[];
    events?: ProductionEvent[];
  }
): string {
  const last = rows[rows.length - 1];
  const payload = {
    metadata: {
      system: 'AquaScale RAS Simulator',
      exportedAt: new Date().toISOString(),
      horizonMonths: state.horizon,
      projectStartDate: state.projectStartDate,
      growoutMonths: state.growoutMonths,
      expansionScheduleMode: state.expansionScheduleMode,
      rampTreatment: state.rampTreatment,
      harvestStrategy: state.harvestStrategy,
      restockingMode: state.restockingMode,
      harvestMethod: state.harvestMethod,
      harvestRatePct: state.harvestRatePct,
      continuousRestocking: state.continuousRestocking,
      constrainedMonthsM12Plus: constrainedMonths,
      cumulativeExternalFinancingM1to5BRL: round2(
        last?.cumulativeExternalFinancing ?? 0
      ),
      finalBuiltTanks: last?.builtTanks ?? state.initialBuiltTanks,
      finalPlannedBuiltTanks: last?.plannedBuiltTanks ?? state.initialBuiltTanks,
      finalPopulatedTanks: last?.populatedTanks ?? 0,
      finalCashReserveBRL: round2(last?.cashReserve ?? 0),
      cumulativeAportesBRL: round2(last?.cumulativeAportes ?? 0),
      cumulativeGrossRevenueBRL: round2(last?.cumulativeGrossRevenue ?? 0),
      cumulativeTotalOpexBRL: round2(last?.cumulativeTotalOpex ?? 0),
      cumulativeOpResultBRL: round2(last?.cumulativeOpResult ?? 0),
      cumulativeCapexBRL: round2(last?.cumulativeCapex ?? 0),
      breakEvenMonth: extra?.summary?.breakEvenMonth ?? null,
    },
    ...(extra?.summary ? { summary: extra.summary } : {}),
    parameters: {
      initialBuiltTanks: state.initialBuiltTanks,
      initialStockingSchedule: state.initialStockingSchedule,
      maxTanks: state.maxTanks,
      tankVolumeM3: state.tankVolumeM3,
      maxOperationalDensityKgM3: state.maxOperationalDensityKgM3,
      effectiveDensityKgM3: state.effectiveDensityKgM3,
      growoutMonths: state.growoutMonths,
      cycleSanitaryPrepMonths: state.cycleSanitaryPrepMonths,
      minCommercialWeightG: state.minCommercialWeightG,
      desiredHarvestWeightG: state.desiredHarvestWeightG,
      harvestStrategy: state.harvestStrategy,
      restockingMode: state.restockingMode,
      harvestTargetMode: state.harvestTargetMode,
      monthlyHarvestTargetKg: state.monthlyHarvestTargetKg,
      maxHarvestsPerMonth: state.maxHarvestsPerMonth,
      tankCostBRL: state.tankCost,
      monthlyAporteBRL: state.monthlyAporte,
      aporteStartMonth: state.aporteStartMonth,
      monthlyAporteM6PlusBRL: state.monthlyAporte,
      otherRevenuesMonthlyBRL: state.otherRevenuesMonthly,
      extraInvestments: state.extraInvestments,
      expansionScheduleMode: state.expansionScheduleMode,
      initialCapM12ToM23: state.initialCap,
      accelIntervalMonths: state.accelInterval,
      fishPriceBRLPerKg: state.fishPrice,
      feedCostBRLPerKg: state.feedCost,
      fca: state.fca,
      usePhaseFeedPrice: state.usePhaseFeedPrice,
      harvestMethod: state.harvestMethod,
      harvestRatePct: state.harvestRatePct,
      continuousRestocking: state.continuousRestocking,
      feedMethod: state.feedMethod,
      initialFingerlingsPerTank: state.initialFingerlingsPerTank,
      initialWeightG: state.initialWeightG,
      targetHarvestWeightG: state.targetHarvestWeightG,
      monthlySurvivalPct: state.monthlySurvivalPct,
      cycleSurvivalPct: state.cycleSurvivalPct,
      fingerlingPriceConfigured: state.fingerlingPriceConfigured,
      feedingDaysPerMonth: state.feedingDaysPerMonth,
      temperatureC: state.temperatureC,
      useTemperatureFactor: state.useTemperatureFactor,
      feedingCurve: state.feedingCurve,
      energyTariffBRLPerKwh: state.energyTariff,
      tanksPerSector: state.tanksPerSector,
      equipment: state.equipment,
      expenses: state.expenses,
      opexConfig: state.opexConfig,
      taxConfig: state.taxConfig,
      cashTimingTerms: {
        salesReceiptDelayMonths: state.salesReceiptDelayMonths,
        feedPaymentDelayMonths: state.feedPaymentDelayMonths,
        suppliersPaymentDelayMonths: state.suppliersPaymentDelayMonths,
      },
      pipeline: {
        constructionMonths: state.constructionMonths,
        prepMonths: state.prepMonths,
        expansionStockingStartMonth: state.expansionStockingStartMonth,
        expansionBatchSize: state.expansionBatchSize,
      },
      workingCapitalSafetyReserve: {
        preserveCushion: state.preserveCushion,
        reserveMonths: state.reserveMonths,
        minWorkingCapitalFixedBRL: state.minWorkingCapitalFixed,
        blockBelowMin: state.blockBelowMin,
      },
    },
    monthlyTable: rows.map((r) => ({
      month: r.month,
      calendarLabel: r.calendarLabel,
      purchaseCap: r.cap,
      tanks: {
        built: r.builtTanks,
        plannedNew: r.plannedNewTanks,
        plannedBuilt: r.plannedBuiltTanks,
        deferredByCash: r.deferredExpansionTanks,
        cumulativeDeferred: r.cumulativeDeferredTanks,
        expansionDelayReason: r.expansionDelayReason,
        installed: r.installedTanks,
        available: r.availableTanks,
        populated: r.populatedTanks,
        growingM1to4: r.growingTanks,
        producingM5Plus: r.producingTanks,
        fullRegimeM7Plus: r.fullRegimeTanks,
        readyForHarvest: r.readyForHarvestTanksCount,
        harvested: r.harvestedTanksCount,
        harvestedTankIds: r.harvestedTankIds,
        activeBatchesCount: r.activeBatchesCount,
        newlyPopulated: r.newlyPopulatedTanks,
        newReplacementCohorts: r.newReplacementCohortsCount,
        purchasedExpansion: r.purchasedExpansionTanks,
        inConstruction: r.tanksInConstruction,
        inSanitaryPrep: r.tanksInSanitaryPrep,
        underConstructionOrPrep: r.tanksUnderConstruction,
        availableForStocking: r.availableForStocking,
        cumulativePurchased: r.cumulativePurchasedTanks,
      },
      biology: {
        totalAliveFish: r.totalAliveFish,
        harvestedFishCount: r.harvestedFishCount,
        totalMortalityFish: r.totalMortalityFish,
        weightedAvgWeightG: round2(r.weightedAvgWeightG),
        avgBiomassPerPopulatedTankKg: round2(r.avgBiomassPerPopulatedTankKg),
        totalInstalledCapacityKg: round2(r.totalInstalledCapacityKg),
        capacityUtilizationPct: round2(r.capacityUtilizationPct),
        initialBiomassKg: round2(r.initialBiomassKg),
        mortalityBiomassKg: round2(r.mortalityBiomassKg),
        biomassGrowthKg: round2(r.biomassGrowthKg),
        restockedBiomassKg: round2(r.restockedBiomassKg),
        preHarvestBiomassKg: round2(r.preHarvestBiomassKg),
        liveBiomassKg: round2(r.liveBiomassKg),
        commercialBiomassAvailableKg: round2(r.commercialBiomassAvailableKg),
        plannedHarvestKg: round2(r.plannedHarvestKg),
        harvestKg: round2(r.harvestKg),
        harvestDeficitKg: round2(r.harvestDeficitKg),
        harvestDeficitReason: r.harvestDeficitReason,
        initialStockingFingerlings: r.initialStockingFingerlings,
        restockingFingerlings: r.restockingFingerlings,
        expansionStockingFingerlings: r.expansionStockingFingerlings,
        totalFingerlingsPurchased: r.totalFingerlingsPurchased,
        fingerlingCostTotalBRL: round2(r.fingerlingCostTotal),
        neededRestockFingerlings: r.neededRestockFingerlings,
        actualRestockedFingerlings: r.actualRestockedFingerlings,
        restockingDeficitFingerlings: r.restockingDeficitFingerlings,
        expectedCycleSurvivalPct: round2(r.expectedCycleSurvivalPct),
        feedKg: round2(r.feedKg),
        feedCostBRL: round2(r.feedCost),
        feedPerKgProduced: round2(r.feedPerKgProduced),
      },
      energy: {
        sharedKwh: round2(r.energyBreakdown.sharedKwh),
        sectorKwh: round2(r.energyBreakdown.sectorKwh),
        tankKwh: round2(r.energyBreakdown.tankKwh),
        totalKwh: round2(r.energyKwh),
        totalCostBRL: round2(r.energyCost),
        items: r.energyBreakdown.items.map((eq) => ({
          id: eq.id,
          name: eq.name,
          sector: eq.sector,
          operationType: eq.operationType,
          scope: eq.scope,
          powerKw: eq.powerKw,
          activeQuantity: eq.activeQuantity,
          hoursPerDay: eq.hoursPerDay,
          daysPerMonth: eq.daysPerMonth,
          utilizationFactor: eq.utilizationFactor,
          kwh: round2(eq.kwh),
          costBRL: round2(eq.cost),
          active: eq.active,
        })),
      },
      opex: {
        feedBRL: round2(r.opexBreakdown.feed),
        energyBRL: round2(r.opexBreakdown.energy),
        fingerlingsBRL: round2(r.opexBreakdown.fingerlings),
        laborBRL: round2(r.opexBreakdown.labor),
        maintenanceBRL: round2(r.opexBreakdown.maintenance),
        treatmentBRL: round2(r.opexBreakdown.treatment),
        medicineBRL: round2(r.opexBreakdown.medicine),
        waterAnalysisBRL: round2(r.opexBreakdown.waterAnalysis),
        waterReplacementBRL: round2(r.opexBreakdown.waterReplacement),
        adminBRL: round2(r.opexBreakdown.admin),
        otherBRL: round2(r.opexBreakdown.other),
        fixedTotalBRL: round2(r.opexBreakdown.fixedTotal),
        variableTotalBRL: round2(r.opexBreakdown.variableTotal),
        otherCostsExFeedEnergyBRL: round2(r.otherCosts),
        totalOpexBRL: round2(r.totalOpex),
        pendingExpensesCount: r.pendingExpensesCount,
        expenseItems: r.expenseAudit.map((e) => ({
          id: e.id,
          name: e.name,
          category: e.category,
          costCenter: e.costCenter,
          classification: e.classification,
          periodicity: e.periodicity,
          origin: e.origin,
          configured: e.configured,
          enabled: e.enabled,
          amountBRL: round2(e.amount),
        })),
      },
      financial: {
        openingCashReserveBRL: round2(r.openingCashReserve),
        harvestRevenueBRL: round2(r.harvestRevenue),
        otherRevenuesBRL: round2(r.otherRevenues),
        grossRevenueBRL: round2(r.grossRevenue),
        revenueBRL: round2(r.revenue),
        cashReceiptsBRL: round2(r.cashReceipts),
        accountsReceivableBRL: round2(r.accountsReceivable),
        cashFeedPaymentsBRL: round2(r.cashFeedPayments),
        cashOtherPaymentsBRL: round2(r.cashOtherPayments),
        cashOperatingOutflowsBRL: round2(r.cashOperatingOutflows),
        accountsPayableBRL: round2(r.accountsPayable),
        operatingResultBRL: round2(r.opResult),
        taxesBRL: round2(r.taxes),
        financialExpensesBRL: round2(r.financialExpenses),
        netResultBRL: round2(r.netResult),
        operatingCashFlowBRL: round2(r.operatingCashFlow),
        monthlyCashFlowBRL: round2(r.monthlyCashFlow),
        aporteBRL: round2(r.aporte),
        cumulativeAportesBRL: round2(r.cumulativeAportes),
        cumulativeGrossRevenueBRL: round2(r.cumulativeGrossRevenue),
        cumulativeTotalOpexBRL: round2(r.cumulativeTotalOpex),
        cumulativeOpResultBRL: round2(r.cumulativeOpResult),
        externalFinancingBRL: round2(r.externalFinancing),
        cumulativeExternalFinancingBRL: round2(r.cumulativeExternalFinancing),
        tankInvestmentBRL: round2(r.tankInvestment),
        extraCapexBRL: round2(r.extraCapex),
        totalCapexBRL: round2(r.totalCapex),
        cumulativeInvestmentBRL: round2(r.cumulativeInvestment),
        cumulativeCapexBRL: round2(r.cumulativeCapex),
        cashBeforeCapexBRL: round2(r.cashBeforeCapex),
        workingCapitalRequiredBRL: round2(r.workingCapitalRequired),
        desiredSafetyReserveBRL: round2(r.desiredSafetyReserve),
        effectiveSafetyReserveBRL: round2(r.effectiveSafetyReserve),
        reservedWorkingCapitalBRL: round2(r.reservedWorkingCapital),
        committedCashBRL: round2(r.committedCash),
        freeCashBeforeCapexBRL: round2(r.freeCashBeforeCapex),
        freeCashAfterCapexBRL: round2(r.freeCashAfterCapex),
        availableForInvestmentBRL: round2(r.availableForInvestment),
        finalCashReserveBRL: round2(r.cashReserve),
        blockedByWorkingCapital: r.blockedByCash,
        costPerKgProducedBRL: round2(r.costPerKgProduced),
        revenuePerKgBRL: round2(r.revenuePerKg),
        costPerTankBRL: round2(r.costPerTank),
        revenuePerTankBRL: round2(r.revenuePerTank),
        roiPct: r.roiPct !== null ? round2(r.roiPct) : null,
        breakEvenReached: r.breakEvenReached,
        operatingMarginPct: r.operatingMarginPct !== null ? round2(r.operatingMarginPct) : null,
        netMarginPct: r.netMarginPct !== null ? round2(r.netMarginPct) : null,
      },
      tankUnits: r.tankUnits.map((t) => ({
        tankId: t.tankId,
        status: t.status,
        operationalStatus: t.operationalStatus,
        acquisitionDate: t.acquisitionDate,
        builtDate: t.builtDate,
        installedDate: t.installedDate,
        stockingDate: t.stockingDate,
        initialFingerlings: t.initialFingerlings,
        ageMonths: t.ageMonths,
        aliveFish: t.aliveFish,
        liveBiomassKg: round2(t.liveBiomassKg),
        cumulativeFeedKg: round2(t.cumulativeFeedKg),
        estimatedHarvestDate: t.estimatedHarvestDate,
        lastHarvestDate: t.lastHarvestDate,
        harvestKg: round2(t.harvestKg),
        harvestRevenueBRL: round2(t.harvestRevenue),
        nextRestockDate: t.nextRestockDate,
      })),
      cohorts: r.cohorts.map((c) => ({
        id: c.id,
        batchCode: c.batchCode,
        originTankLabel: c.originTankLabel,
        stockingMonth: c.stockingMonth,
        stockingDate: c.stockingDate,
        cycleNumber: c.cycleNumber,
        parentCohortId: c.parentCohortId,
        isReplacementBatch: c.isReplacementBatch,
        ageMonths: c.age,
        tankCount: c.tankCount,
        initialFish: c.initialFish,
        mortalityFish: c.mortalityFish,
        cumulativeMortalityFish: c.cumulativeMortalityFish,
        harvestedFish: c.harvestedFish,
        restockedFish: c.restockedFish,
        aliveFishTotal: c.aliveFishTotal,
        cumulativeSurvivalPct: round2(c.cumulativeSurvivalPct),
        avgWeightG: round2(c.avgWeightG),
        initialBiomassKg: round2(c.initialBiomassKg),
        mortalityBiomassKg: round2(c.mortalityBiomassKg),
        biomassGainKg: round2(c.biomassGainKg),
        restockedBiomassKg: round2(c.restockedBiomassKg),
        preHarvestBiomassKg: round2(c.preHarvestBiomassKg),
        biomassPerTankKg: round2(c.biomassPerTankKg),
        totalBiomassKg: round2(c.totalBiomassKg),
        feedType: c.feedType,
        feedPriceUsedBRL: round2(c.feedPriceUsed),
        dailyRatePctUsed: round2(c.dailyRatePctUsed),
        dailyFeedKg: round2(c.dailyFeedKg),
        feedKg: round2(c.feedKg),
        feedCostBRL: round2(c.feedCost),
        fcaUsed: round2(c.fcaUsed),
        impliedFca: round2(c.impliedFca),
        estimatedCommercialMonth: c.estimatedCommercialMonth,
        estimatedCommercialDate: c.estimatedCommercialDate,
        eligibleForHarvest: c.eligibleForHarvest,
        harvestPct: c.harvestPct,
        harvestKg: round2(c.harvestKg),
        harvestRevenueBRL: round2(c.harvestRevenue),
        attributableEnergyCostBRL: round2(c.attributableEnergyCost),
        phaseLabel: c.phaseLabel,
        status: c.status,
      })),
      auditAlerts: r.auditAlerts,
    })),
    ...(extra?.tanksHistory
      ? {
          tanksHistory: extra.tanksHistory.map((t) => ({
            tankId: t.tankId,
            volumeM3: t.volumeM3,
            acquisitionDate: t.acquisitionDate,
            builtDate: t.builtDate,
            currentOperationalStatus: t.currentOperationalStatus,
            currentBatchCode: t.currentBatchCode,
            nextHarvestDate: t.nextHarvestDate,
            totalCyclesCount: t.totalCyclesCount,
            completedCyclesCount: t.completedCyclesCount,
            totalHarvestedKg: round2(t.totalHarvestedKg),
            totalRevenueBRL: round2(t.totalRevenueBRL),
            totalFeedKg: round2(t.totalFeedKg),
            totalDirectCostBRL: round2(t.totalDirectCostBRL),
            cycles: t.cycles,
          })),
        }
      : {}),
    ...(extra?.events ? { events: extra.events } : {}),
  };

  return JSON.stringify(payload, null, 2);
}

export function buildSimulationXml(
  state: ExpansionState,
  rows: SimRow[],
  constrainedMonths: number,
  extra?: {
    summary?: SimulationSummary;
    tanksHistory?: TankHistoryRecord[];
    events?: ProductionEvent[];
  }
): string {
  const last = rows[rows.length - 1];
  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    `<aquascaleSimulation horizonMonths="${state.horizon}" growoutMonths="${state.growoutMonths}" expansionScheduleMode="${escapeXml(state.expansionScheduleMode)}" rampTreatment="${escapeXml(state.rampTreatment)}" harvestStrategy="${escapeXml(state.harvestStrategy)}" restockingMode="${escapeXml(state.restockingMode)}" harvestMethod="${escapeXml(state.harvestMethod)}" constrainedMonths="${constrainedMonths}">`
  );
  lines.push('  <metadata>');
  lines.push(`    <exportedAt>${escapeXml(new Date().toISOString())}</exportedAt>`);
  lines.push(`    <finalBuiltTanks>${last?.builtTanks ?? state.initialBuiltTanks}</finalBuiltTanks>`);
  lines.push(`    <finalPlannedBuiltTanks>${last?.plannedBuiltTanks ?? state.initialBuiltTanks}</finalPlannedBuiltTanks>`);
  lines.push(`    <finalPopulatedTanks>${last?.populatedTanks ?? 0}</finalPopulatedTanks>`);
  lines.push(`    <finalCashReserveBRL>${round2(last?.cashReserve ?? 0)}</finalCashReserveBRL>`);
  lines.push(`    <cumulativeCapexBRL>${round2(last?.cumulativeCapex ?? 0)}</cumulativeCapexBRL>`);
  lines.push(
    `    <cumulativeExternalFinancingM1to5BRL>${round2(last?.cumulativeExternalFinancing ?? 0)}</cumulativeExternalFinancingM1to5BRL>`
  );
  if (extra?.summary) {
    lines.push(`    <breakEvenMonth>${extra.summary.breakEvenMonth ?? ''}</breakEvenMonth>`);
    lines.push(`    <totalHarvestKg>${round2(extra.summary.totalHarvestKg)}</totalHarvestKg>`);
  }
  lines.push('  </metadata>');
  lines.push('  <parameters>');
  lines.push(`    <initialBuiltTanks>${state.initialBuiltTanks}</initialBuiltTanks>`);
  lines.push(
    `    <initialStockingSchedule>${escapeXml(state.initialStockingSchedule.join(','))}</initialStockingSchedule>`
  );
  lines.push(`    <maxTanks>${state.maxTanks}</maxTanks>`);
  lines.push(`    <tankVolumeM3>${state.tankVolumeM3}</tankVolumeM3>`);
  lines.push(`    <maxOperationalDensityKgM3>${state.maxOperationalDensityKgM3}</maxOperationalDensityKgM3>`);
  lines.push(`    <effectiveDensityKgM3>${state.effectiveDensityKgM3}</effectiveDensityKgM3>`);
  lines.push(`    <growoutMonths>${state.growoutMonths}</growoutMonths>`);
  lines.push(`    <expansionScheduleMode>${escapeXml(state.expansionScheduleMode)}</expansionScheduleMode>`);
  lines.push(`    <minCommercialWeightG>${state.minCommercialWeightG}</minCommercialWeightG>`);
  lines.push(`    <harvestStrategy>${escapeXml(state.harvestStrategy)}</harvestStrategy>`);
  lines.push(`    <restockingMode>${escapeXml(state.restockingMode)}</restockingMode>`);
  lines.push(`    <monthlyHarvestTargetKg>${state.monthlyHarvestTargetKg}</monthlyHarvestTargetKg>`);
  lines.push(`    <tankCostBRL>${state.tankCost}</tankCostBRL>`);
  lines.push(`    <monthlyAporteBRL>${state.monthlyAporte}</monthlyAporteBRL>`);
  lines.push(`    <aporteStartMonth>${state.aporteStartMonth}</aporteStartMonth>`);
  lines.push(`    <otherRevenuesMonthlyBRL>${state.otherRevenuesMonthly}</otherRevenuesMonthlyBRL>`);
  lines.push(`    <fishPriceBRLPerKg>${state.fishPrice}</fishPriceBRLPerKg>`);
  lines.push(`    <feedCostBRLPerKg>${state.feedCost}</feedCostBRLPerKg>`);
  lines.push(`    <fca>${state.fca}</fca>`);
  lines.push(`    <cycleSurvivalPct>${state.cycleSurvivalPct}</cycleSurvivalPct>`);
  lines.push(`    <fingerlingPriceConfigured>${state.fingerlingPriceConfigured}</fingerlingPriceConfigured>`);
  lines.push(`    <usePhaseFeedPrice>${state.usePhaseFeedPrice}</usePhaseFeedPrice>`);
  lines.push(`    <harvestMethod>${escapeXml(state.harvestMethod)}</harvestMethod>`);
  lines.push(`    <harvestRatePct>${state.harvestRatePct}</harvestRatePct>`);
  lines.push(`    <continuousRestocking>${state.continuousRestocking}</continuousRestocking>`);
  lines.push(`    <feedMethod>${escapeXml(state.feedMethod)}</feedMethod>`);
  lines.push(`    <energyTariffBRLPerKwh>${state.energyTariff}</energyTariffBRLPerKwh>`);
  lines.push(`    <tanksPerSector>${state.tanksPerSector}</tanksPerSector>`);
  lines.push(`    <taxRegime>${escapeXml(state.taxConfig.regimeName)}</taxRegime>`);
  lines.push(`    <taxRatePct>${state.taxConfig.ratePct}</taxRatePct>`);
  lines.push(`    <salesReceiptDelayMonths>${state.salesReceiptDelayMonths}</salesReceiptDelayMonths>`);
  lines.push(`    <feedPaymentDelayMonths>${state.feedPaymentDelayMonths}</feedPaymentDelayMonths>`);
  lines.push(`    <suppliersPaymentDelayMonths>${state.suppliersPaymentDelayMonths}</suppliersPaymentDelayMonths>`);
  lines.push(`    <preserveCushion>${state.preserveCushion}</preserveCushion>`);
  lines.push(`    <reserveMonths>${state.reserveMonths}</reserveMonths>`);
  lines.push(`    <minWorkingCapitalFixedBRL>${state.minWorkingCapitalFixed}</minWorkingCapitalFixedBRL>`);
  lines.push(`    <blockBelowMin>${state.blockBelowMin}</blockBelowMin>`);
  lines.push('  </parameters>');
  lines.push('  <monthlyTable>');

  for (const r of rows) {
    lines.push(`    <row month="${r.month}" calendar="${escapeXml(r.calendarLabel)}" purchaseCap="${r.cap}" blockedByCash="${r.blockedByCash}">`);
    lines.push('      <tanks>');
    lines.push(`        <built>${r.builtTanks}</built>`);
    lines.push(`        <plannedNew>${r.plannedNewTanks}</plannedNew>`);
    lines.push(`        <plannedBuilt>${r.plannedBuiltTanks}</plannedBuilt>`);
    lines.push(`        <deferredExpansion>${r.deferredExpansionTanks}</deferredExpansion>`);
    lines.push(`        <expansionDelayReason>${escapeXml(r.expansionDelayReason ?? '')}</expansionDelayReason>`);
    lines.push(`        <installed>${r.installedTanks}</installed>`);
    lines.push(`        <available>${r.availableTanks}</available>`);
    lines.push(`        <populated>${r.populatedTanks}</populated>`);
    lines.push(`        <growingM1to4>${r.growingTanks}</growingM1to4>`);
    lines.push(`        <producingM5Plus>${r.producingTanks}</producingM5Plus>`);
    lines.push(`        <fullRegimeM7Plus>${r.fullRegimeTanks}</fullRegimeM7Plus>`);
    lines.push(`        <readyForHarvest>${r.readyForHarvestTanksCount}</readyForHarvest>`);
    lines.push(`        <harvested>${r.harvestedTanksCount}</harvested>`);
    lines.push(`        <harvestedTankIds>${escapeXml(r.harvestedTankIds.join(','))}</harvestedTankIds>`);
    lines.push(`        <newlyPopulated>${r.newlyPopulatedTanks}</newlyPopulated>`);
    lines.push(`        <newReplacementCohorts>${r.newReplacementCohortsCount}</newReplacementCohorts>`);
    lines.push(`        <purchasedExpansion>${r.purchasedExpansionTanks}</purchasedExpansion>`);
    lines.push(`        <inConstruction>${r.tanksInConstruction}</inConstruction>`);
    lines.push(`        <inSanitaryPrep>${r.tanksInSanitaryPrep}</inSanitaryPrep>`);
    lines.push(`        <underConstruction>${r.tanksUnderConstruction}</underConstruction>`);
    lines.push('      </tanks>');
    lines.push('      <biology>');
    lines.push(`        <totalAliveFish>${r.totalAliveFish}</totalAliveFish>`);
    lines.push(`        <harvestedFishCount>${r.harvestedFishCount}</harvestedFishCount>`);
    lines.push(`        <weightedAvgWeightG>${round2(r.weightedAvgWeightG)}</weightedAvgWeightG>`);
    lines.push(`        <initialBiomassKg>${round2(r.initialBiomassKg)}</initialBiomassKg>`);
    lines.push(`        <mortalityBiomassKg>${round2(r.mortalityBiomassKg)}</mortalityBiomassKg>`);
    lines.push(`        <biomassGrowthKg>${round2(r.biomassGrowthKg)}</biomassGrowthKg>`);
    lines.push(`        <restockedBiomassKg>${round2(r.restockedBiomassKg)}</restockedBiomassKg>`);
    lines.push(`        <preHarvestBiomassKg>${round2(r.preHarvestBiomassKg)}</preHarvestBiomassKg>`);
    lines.push(`        <liveBiomassKg>${round2(r.liveBiomassKg)}</liveBiomassKg>`);
    lines.push(`        <commercialBiomassAvailableKg>${round2(r.commercialBiomassAvailableKg)}</commercialBiomassAvailableKg>`);
    lines.push(`        <plannedHarvestKg>${round2(r.plannedHarvestKg)}</plannedHarvestKg>`);
    lines.push(`        <harvestKg>${round2(r.harvestKg)}</harvestKg>`);
    lines.push(`        <harvestDeficitKg>${round2(r.harvestDeficitKg)}</harvestDeficitKg>`);
    lines.push(`        <initialStockingFingerlings>${r.initialStockingFingerlings}</initialStockingFingerlings>`);
    lines.push(`        <restockingFingerlings>${r.restockingFingerlings}</restockingFingerlings>`);
    lines.push(`        <expansionStockingFingerlings>${r.expansionStockingFingerlings}</expansionStockingFingerlings>`);
    lines.push(`        <totalFingerlingsPurchased>${r.totalFingerlingsPurchased}</totalFingerlingsPurchased>`);
    lines.push(`        <fingerlingCostTotalBRL>${round2(r.fingerlingCostTotal)}</fingerlingCostTotalBRL>`);
    lines.push(`        <neededRestockFingerlings>${r.neededRestockFingerlings}</neededRestockFingerlings>`);
    lines.push(`        <actualRestockedFingerlings>${r.actualRestockedFingerlings}</actualRestockedFingerlings>`);
    lines.push(`        <feedKg>${round2(r.feedKg)}</feedKg>`);
    lines.push(`        <feedCostBRL>${round2(r.feedCost)}</feedCostBRL>`);
    lines.push(`        <feedPerKgProduced>${round2(r.feedPerKgProduced)}</feedPerKgProduced>`);
    lines.push('      </biology>');
    lines.push('      <energy>');
    lines.push(`        <sharedKwh>${round2(r.energyBreakdown.sharedKwh)}</sharedKwh>`);
    lines.push(`        <sectorKwh>${round2(r.energyBreakdown.sectorKwh)}</sectorKwh>`);
    lines.push(`        <tankKwh>${round2(r.energyBreakdown.tankKwh)}</tankKwh>`);
    lines.push(`        <totalKwh>${round2(r.energyKwh)}</totalKwh>`);
    lines.push(`        <totalCostBRL>${round2(r.energyCost)}</totalCostBRL>`);
    lines.push('      </energy>');
    lines.push('      <opex>');
    lines.push(`        <feedBRL>${round2(r.opexBreakdown.feed)}</feedBRL>`);
    lines.push(`        <energyBRL>${round2(r.opexBreakdown.energy)}</energyBRL>`);
    lines.push(`        <fingerlingsBRL>${round2(r.opexBreakdown.fingerlings)}</fingerlingsBRL>`);
    lines.push(`        <laborBRL>${round2(r.opexBreakdown.labor)}</laborBRL>`);
    lines.push(`        <maintenanceBRL>${round2(r.opexBreakdown.maintenance)}</maintenanceBRL>`);
    lines.push(`        <treatmentBRL>${round2(r.opexBreakdown.treatment)}</treatmentBRL>`);
    lines.push(`        <medicineBRL>${round2(r.opexBreakdown.medicine)}</medicineBRL>`);
    lines.push(`        <waterAnalysisBRL>${round2(r.opexBreakdown.waterAnalysis)}</waterAnalysisBRL>`);
    lines.push(`        <waterReplacementBRL>${round2(r.opexBreakdown.waterReplacement)}</waterReplacementBRL>`);
    lines.push(`        <adminBRL>${round2(r.opexBreakdown.admin)}</adminBRL>`);
    lines.push(`        <otherBRL>${round2(r.opexBreakdown.other)}</otherBRL>`);
    lines.push(`        <fixedTotalBRL>${round2(r.opexBreakdown.fixedTotal)}</fixedTotalBRL>`);
    lines.push(`        <variableTotalBRL>${round2(r.opexBreakdown.variableTotal)}</variableTotalBRL>`);
    lines.push(`        <otherCostsExFeedEnergyBRL>${round2(r.otherCosts)}</otherCostsExFeedEnergyBRL>`);
    lines.push(`        <totalOpexBRL>${round2(r.totalOpex)}</totalOpexBRL>`);
    lines.push('      </opex>');
    lines.push('      <financial>');
    lines.push(`        <openingCashReserveBRL>${round2(r.openingCashReserve)}</openingCashReserveBRL>`);
    lines.push(`        <harvestRevenueBRL>${round2(r.harvestRevenue)}</harvestRevenueBRL>`);
    lines.push(`        <otherRevenuesBRL>${round2(r.otherRevenues)}</otherRevenuesBRL>`);
    lines.push(`        <grossRevenueBRL>${round2(r.grossRevenue)}</grossRevenueBRL>`);
    lines.push(`        <revenueBRL>${round2(r.revenue)}</revenueBRL>`);
    lines.push(`        <cashReceiptsBRL>${round2(r.cashReceipts)}</cashReceiptsBRL>`);
    lines.push(`        <accountsReceivableBRL>${round2(r.accountsReceivable)}</accountsReceivableBRL>`);
    lines.push(`        <cashOperatingOutflowsBRL>${round2(r.cashOperatingOutflows)}</cashOperatingOutflowsBRL>`);
    lines.push(`        <accountsPayableBRL>${round2(r.accountsPayable)}</accountsPayableBRL>`);
    lines.push(`        <operatingResultBRL>${round2(r.opResult)}</operatingResultBRL>`);
    lines.push(`        <taxesBRL>${round2(r.taxes)}</taxesBRL>`);
    lines.push(`        <financialExpensesBRL>${round2(r.financialExpenses)}</financialExpensesBRL>`);
    lines.push(`        <netResultBRL>${round2(r.netResult)}</netResultBRL>`);
    lines.push(`        <monthlyCashFlowBRL>${round2(r.monthlyCashFlow)}</monthlyCashFlowBRL>`);
    lines.push(`        <aporteBRL>${round2(r.aporte)}</aporteBRL>`);
    lines.push(`        <cumulativeAportesBRL>${round2(r.cumulativeAportes)}</cumulativeAportesBRL>`);
    lines.push(`        <cumulativeGrossRevenueBRL>${round2(r.cumulativeGrossRevenue)}</cumulativeGrossRevenueBRL>`);
    lines.push(`        <cumulativeTotalOpexBRL>${round2(r.cumulativeTotalOpex)}</cumulativeTotalOpexBRL>`);
    lines.push(`        <cumulativeOpResultBRL>${round2(r.cumulativeOpResult)}</cumulativeOpResultBRL>`);
    lines.push(`        <externalFinancingBRL>${round2(r.externalFinancing)}</externalFinancingBRL>`);
    lines.push(`        <tankInvestmentBRL>${round2(r.tankInvestment)}</tankInvestmentBRL>`);
    lines.push(`        <extraCapexBRL>${round2(r.extraCapex)}</extraCapexBRL>`);
    lines.push(`        <totalCapexBRL>${round2(r.totalCapex)}</totalCapexBRL>`);
    lines.push(`        <cumulativeInvestmentBRL>${round2(r.cumulativeInvestment)}</cumulativeInvestmentBRL>`);
    lines.push(`        <cumulativeCapexBRL>${round2(r.cumulativeCapex)}</cumulativeCapexBRL>`);
    lines.push(`        <cashBeforeCapexBRL>${round2(r.cashBeforeCapex)}</cashBeforeCapexBRL>`);
    lines.push(`        <desiredSafetyReserveBRL>${round2(r.desiredSafetyReserve)}</desiredSafetyReserveBRL>`);
    lines.push(`        <effectiveSafetyReserveBRL>${round2(r.effectiveSafetyReserve)}</effectiveSafetyReserveBRL>`);
    lines.push(`        <reservedWorkingCapitalBRL>${round2(r.reservedWorkingCapital)}</reservedWorkingCapitalBRL>`);
    lines.push(`        <freeCashBeforeCapexBRL>${round2(r.freeCashBeforeCapex)}</freeCashBeforeCapexBRL>`);
    lines.push(`        <freeCashAfterCapexBRL>${round2(r.freeCashAfterCapex)}</freeCashAfterCapexBRL>`);
    lines.push(`        <availableForInvestmentBRL>${round2(r.availableForInvestment)}</availableForInvestmentBRL>`);
    lines.push(`        <finalCashReserveBRL>${round2(r.cashReserve)}</finalCashReserveBRL>`);
    lines.push(`        <costPerTankBRL>${round2(r.costPerTank)}</costPerTankBRL>`);
    lines.push(`        <revenuePerTankBRL>${round2(r.revenuePerTank)}</revenuePerTankBRL>`);
    lines.push(`        <roiPct>${r.roiPct !== null ? round2(r.roiPct) : ''}</roiPct>`);
    lines.push(`        <breakEvenReached>${r.breakEvenReached}</breakEvenReached>`);
    lines.push('      </financial>');
    lines.push('      <cohorts>');
    for (const c of r.cohorts) {
      lines.push(
        `        <cohort id="${c.id}" code="${escapeXml(c.batchCode)}" tanksLabel="${escapeXml(c.originTankLabel)}" stockingMonth="${c.stockingMonth}" cycle="${c.cycleNumber}" age="${c.age}" tanks="${c.tankCount}" status="${escapeXml(c.status)}" phase="${escapeXml(c.phaseLabel)}" feedType="${escapeXml(c.feedType)}">`
      );
      lines.push(`          <aliveFish>${c.aliveFishTotal}</aliveFish>`);
      lines.push(`          <avgWeightG>${round2(c.avgWeightG)}</avgWeightG>`);
      lines.push(`          <initialBiomassKg>${round2(c.initialBiomassKg)}</initialBiomassKg>`);
      lines.push(`          <biomassGainKg>${round2(c.biomassGainKg)}</biomassGainKg>`);
      lines.push(`          <totalBiomassKg>${round2(c.totalBiomassKg)}</totalBiomassKg>`);
      lines.push(`          <feedKg>${round2(c.feedKg)}</feedKg>`);
      lines.push(`          <fcaUsed>${round2(c.fcaUsed)}</fcaUsed>`);
      lines.push(`          <impliedFca>${round2(c.impliedFca)}</impliedFca>`);
      lines.push(`          <harvestPct>${c.harvestPct}</harvestPct>`);
      lines.push(`          <harvestKg>${round2(c.harvestKg)}</harvestKg>`);
      lines.push(`          <harvestRevenueBRL>${round2(c.harvestRevenue)}</harvestRevenueBRL>`);
      lines.push('        </cohort>');
    }
    lines.push('      </cohorts>');
    lines.push('      <auditAlerts>');
    for (const a of r.auditAlerts) {
      lines.push(
        `        <alert severity="${escapeXml(a.severity)}" code="${escapeXml(a.code)}">${escapeXml(a.title)} — ${escapeXml(a.detail)}</alert>`
      );
    }
    lines.push('      </auditAlerts>');
    lines.push('    </row>');
  }

  lines.push('  </monthlyTable>');
  lines.push('</aquascaleSimulation>');
  return lines.join('\n');
}
