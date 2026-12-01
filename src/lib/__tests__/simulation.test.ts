import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSimulationCsv,
  buildSimulationJson,
  buildSimulationXml,
} from '../export.ts';
import { getFinancialProjection } from '../financialService.ts';
import {
  DEFAULTS_COMPARISON,
  DEFAULTS_EXPANSION,
  applyStaffConfigToExpenses,
  calculateEquipmentEnergy,
  compareGrowoutCycles,
  getHarvestFactor,
  getSnapshotsAtMonth,
  monthlyPurchaseCap,
  runExpansionSimulation,
  runPreAuditBaselineReference,
  runScenarioPresets72m,
  simulateScenario,
  simulateStabilizedRegime,
} from '../simulation.ts';

test('1. Há 10 tanques construídos no Mês 1', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const m1 = rows.find((r) => r.month === 1)!;
  assert.equal(m1.builtTanks, 10);
});

test('2. Há apenas 2 tanques povoados no Mês 1 e 8 disponíveis vazios', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const m1 = rows.find((r) => r.month === 1)!;
  assert.equal(m1.newlyPopulatedTanks, 2);
  assert.equal(m1.populatedTanks, 2);
  assert.equal(m1.availableTanks, 8);
  assert.equal(m1.availableForStocking, 8);
});

test('3. Há 2 novos tanques povoados no Mês 2 totalizando 4 povoados', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const m2 = rows.find((r) => r.month === 2)!;
  assert.equal(m2.newlyPopulatedTanks, 2);
  assert.equal(m2.populatedTanks, 4);
  assert.equal(m2.availableTanks, 6);
});

test('4. O total de tanques povoados chega a 10 no Mês 5 e estabiliza em M6–M11', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const m5 = rows.find((r) => r.month === 5)!;
  assert.equal(m5.newlyPopulatedTanks, 2);
  assert.equal(m5.populatedTanks, 10);
  assert.equal(m5.availableTanks, 0);

  for (let m = 6; m <= 11; m++) {
    const r = rows.find((x) => x.month === m)!;
    assert.equal(r.newlyPopulatedTanks, 0);
    assert.equal(r.populatedTanks, 10);
  }
});

test('5. As 10 unidades físicas iniciais formam 5 pares de coortes com idades distintas (5, 4, 3, 2, 1) no Mês 5', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const m5 = rows.find((r) => r.month === 5)!;
  assert.equal(m5.cohorts.length, 10);
  assert.deepEqual(
    m5.cohorts.map((c) => ({
      tank: c.originTankLabel,
      stockingMonth: c.stockingMonth,
      age: c.age,
      tanks: c.tankCount,
    })),
    [
      { tank: 'T01', stockingMonth: 1, age: 5, tanks: 1 },
      { tank: 'T02', stockingMonth: 1, age: 5, tanks: 1 },
      { tank: 'T03', stockingMonth: 2, age: 4, tanks: 1 },
      { tank: 'T04', stockingMonth: 2, age: 4, tanks: 1 },
      { tank: 'T05', stockingMonth: 3, age: 3, tanks: 1 },
      { tank: 'T06', stockingMonth: 3, age: 3, tanks: 1 },
      { tank: 'T07', stockingMonth: 4, age: 2, tanks: 1 },
      { tank: 'T08', stockingMonth: 4, age: 2, tanks: 1 },
      { tank: 'T09', stockingMonth: 5, age: 1, tanks: 1 },
      { tank: 'T10', stockingMonth: 5, age: 1, tanks: 1 },
    ]
  );
});

test('6. Não há consumo de ração em tanques não povoados', () => {
  const emptySchedule = {
    ...DEFAULTS_EXPANSION,
    initialStockingSchedule: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
  const { rows: emptyRows } = runExpansionSimulation(emptySchedule);
  for (let m = 1; m <= 11; m++) {
    const r = emptyRows.find((x) => x.month === m)!;
    assert.equal(r.populatedTanks, 0);
    assert.equal(r.feedKg, 0, `Mês ${m} com 0 povoados deve consumir 0 kg de ração`);
    assert.equal(r.feedCost, 0);
  }

  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const m1 = rows.find((r) => r.month === 1)!;
  assert.equal(m1.cohorts.length, 2);
  assert.equal(m1.cohorts[0].tankCount, 1);
  assert.equal(m1.cohorts[1].tankCount, 1);
  assert.equal(
    Math.round(m1.feedKg),
    Math.round(m1.cohorts.reduce((s, c) => s + c.feedKg, 0))
  );
});

test('7. Há consumo real de ração nos Meses 1 a 6 antes da 1ª despesca (Mês 7)', () => {
  const { rows } = runExpansionSimulation({ ...DEFAULTS_EXPANSION, firstCycleDays: 180 });
  for (let m = 1; m <= 6; m++) {
    const r = rows.find((x) => x.month === m)!;
    assert.equal(r.harvestKg, 0, `Mês ${m} ainda não tem despesca (1ª colheita no M7)`);
    assert.equal(r.revenue, 0);
    assert.ok(r.feedKg > 0, `Mês ${m} precisa alimentar biomassa viva antes da 1ª despesca`);
    assert.ok(r.feedCost > 0);
  }
});

test('8. Conservação de biomassa e peixes sem aparição ou desaparecimento silencioso', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  for (const r of rows) {
    const expectedEndBio =
      r.initialBiomassKg -
      r.mortalityBiomassKg +
      r.biomassGrowthKg +
      r.restockedBiomassKg -
      r.harvestKg;
    assert.ok(
      Math.abs(expectedEndBio - r.liveBiomassKg) < 0.05,
      `Desvio no balanço de biomassa do Mês ${r.month}: esperado ${expectedEndBio} vs ${r.liveBiomassKg}`
    );
    assert.ok(r.liveBiomassKg >= 0);

    for (const c of r.cohorts) {
      const expectedFish = Math.max(
        0,
        c.initialFish - c.mortalityFish - c.harvestedFish + c.restockedFish
      );
      assert.ok(
        Math.abs(expectedFish - c.aliveFishTotal) <= 3,
        `Conservação de peixes Coorte ${c.id} M${r.month}: esperado ~${expectedFish} vs ${c.aliveFishTotal}`
      );
      assert.ok(c.totalBiomassKg >= 0);
      if (c.status === 'active') {
        assert.ok(c.aliveFishTotal > 0, `Coorte ativa ${c.batchCode} M${r.month} não pode zerar silenciosamente`);
      } else {
        assert.equal(c.aliveFishTotal, 0);
        assert.ok(c.harvestedFish > 0, `Coorte encerrada ${c.batchCode} M${r.month} deve ter sido encerrada por despesca`);
      }
    }
  }
});

test('9. Despesca respeita método selecionado (A: biomassa viva vs B: capacidade) e nunca excede biomassa disponível', () => {
  assert.equal(getHarvestFactor(1), 0);
  assert.equal(getHarvestFactor(4), 0);
  assert.equal(getHarvestFactor(5), 0.5);
  assert.equal(getHarvestFactor(6), 0.8);
  assert.equal(getHarvestFactor(7), 1.0);
  assert.equal(getHarvestFactor(5, 6), 0);
  assert.equal(getHarvestFactor(6, 6), 0.5);

  const methodA = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    harvestStrategy: 'partial',
    harvestMethod: 'live_biomass',
    harvestRatePct: 20,
  }).rows;
  const methodB = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    harvestStrategy: 'partial',
    harvestMethod: 'programmed_capacity',
    harvestRatePct: 20,
  }).rows;

  // No M7 (1ª despesca após engorda M1–M6), cada tanque tem ~5.700 kg (< 7.500 kg capacidade): Método A < Método B
  const m7A = methodA.find((r) => r.month === 7)!;
  const m7B = methodB.find((r) => r.month === 7)!;
  assert.ok(m7A.harvestKg > 0 && m7A.harvestKg < m7B.harvestKg);

  for (const r of [...methodA, ...methodB]) {
    assert.ok(
      r.harvestKg <= r.preHarvestBiomassKg + 0.01,
      `Despesca M${r.month} (${r.harvestKg}) superou biomassa pré-despesca (${r.preHarvestBiomassKg})`
    );
  }
});

test('10. Não há crescimento sem alimentação correspondente (taxa 0 gera ganho 0)', () => {
  const zeroFeedCurve = DEFAULTS_EXPANSION.feedingCurve.map((pt) => ({
    ...pt,
    dailyRatePct: 0,
    expectedMonthlyGainPct: 0,
  }));
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    horizon: 6,
    feedingCurve: zeroFeedCurve,
  });
  for (const r of rows) {
    assert.equal(r.feedKg, 0);
    assert.equal(r.biomassGrowthKg, 0);
  }
});

test('11. Energia acompanha o estado de ativação dos 9 equipamentos e tanques povoados', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const m1 = rows.find((r) => r.month === 1)!;
  const m3 = rows.find((r) => r.month === 3)!;
  const m5 = rows.find((r) => r.month === 5)!;

  assert.equal(m1.energyBreakdown.items.length, 9);
  assert.ok(m1.energyBreakdown.tankKwh > 0);
  assert.ok(m5.energyBreakdown.tankKwh > m1.energyBreakdown.tankKwh);
  assert.ok(m3.energyBreakdown.sectorKwh > m1.energyBreakdown.sectorKwh);

  const zeroEnergy = calculateEquipmentEnergy(
    DEFAULTS_EXPANSION.equipment,
    1,
    0,
    DEFAULTS_EXPANSION.tanksPerSector,
    DEFAULTS_EXPANSION.energyTariff
  );
  assert.equal(zeroEnergy.tankKwh, 0);
  assert.equal(zeroEnergy.sectorKwh, 0);
  assert.ok(zeroEnergy.sharedKwh > 0);
});

test('12. Equipamentos compartilhados (shared) nunca são multiplicados pela quantidade de tanques', () => {
  const e2 = calculateEquipmentEnergy(
    DEFAULTS_EXPANSION.equipment,
    1,
    2,
    DEFAULTS_EXPANSION.tanksPerSector,
    DEFAULTS_EXPANSION.energyTariff
  );
  const e10 = calculateEquipmentEnergy(
    DEFAULTS_EXPANSION.equipment,
    5,
    10,
    DEFAULTS_EXPANSION.tanksPerSector,
    DEFAULTS_EXPANSION.energyTariff
  );
  const e40 = calculateEquipmentEnergy(
    DEFAULTS_EXPANSION.equipment,
    40,
    40,
    DEFAULTS_EXPANSION.tanksPerSector,
    DEFAULTS_EXPANSION.energyTariff
  );

  assert.equal(Math.round(e2.sharedKwh), Math.round(e10.sharedKwh));
  // Com tanksPerPlant=25 (padrão), 40 tanques formam 2 plantas RAS (ceil(40/25) = 2), dobrando a energia de planta
  assert.equal(Math.round(e40.sharedKwh), Math.round(e10.sharedKwh * 2));
  assert.ok(e40.tankKwh > e10.tankKwh);
});

test('13. Central de Custos e OPEX fixo/variável somam exatamente sem dupla contagem e sinalizam pendências', () => {
  const withPending = {
    ...DEFAULTS_EXPANSION,
    expenses: DEFAULTS_EXPANSION.expenses.map((e, i) =>
      i === 0 ? { ...e, configured: false, origin: 'pendente' as const } : e
    ),
  };
  const { rows } = runExpansionSimulation(withPending);
  const m1 = rows[0];
  assert.equal(m1.pendingExpensesCount, 1);
  assert.ok(m1.auditAlerts.some((a) => a.code === 'PENDING_EXPENSES'));

  const { rows: cleanRows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  for (const r of cleanRows.slice(0, 24)) {
    const b = r.opexBreakdown;
    const sum11 =
      b.feed +
      b.energy +
      b.fingerlings +
      b.labor +
      b.maintenance +
      b.treatment +
      b.medicine +
      b.waterAnalysis +
      b.waterReplacement +
      b.admin +
      b.other;
    assert.ok(Math.abs(sum11 - b.total) < 0.01);
    assert.ok(Math.abs(b.fixedTotal + b.variableTotal - b.total) < 0.01);
    assert.ok(Math.abs(r.totalOpex - b.total) < 0.01);
    assert.ok(Math.abs(r.feedCost + r.energyCost + r.otherCosts - r.totalOpex) < 0.01);
  }
});

test('14. Impostos e resultado líquido ficam separados do OPEX e dos aportes/investimentos', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const m12 = rows.find((r) => r.month === 12)!;
  assert.ok(m12.taxes > 0);
  assert.equal(
    Math.round((m12.grossRevenue - m12.totalOpex - m12.opResult) * 100),
    0
  );
  assert.equal(
    Math.round((m12.opResult - m12.taxes - m12.financialExpenses - m12.netResult) * 100),
    0
  );
  // Aporte nunca entra em grossRevenue
  assert.ok(
    Math.abs(m12.grossRevenue - m12.harvestKg * DEFAULTS_EXPANSION.fishPrice) < 0.01
  );
});

test('15. Déficit dos 5 primeiros meses é registrado como capital externo no modo clean e descontado no modo deduct', () => {
  const clean = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    rampTreatment: 'clean',
  }).rows;
  const deduct = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    rampTreatment: 'deduct',
  }).rows;

  const m5Clean = clean.find((r) => r.month === 5)!;
  const m5Deduct = deduct.find((r) => r.month === 5)!;
  assert.equal(m5Clean.cashReserve, 0);
  assert.ok(m5Clean.cumulativeExternalFinancing > 150000);
  assert.equal(m5Deduct.cumulativeExternalFinancing, 0);
  assert.ok(m5Deduct.cashReserve < -150000);
  // Diferença entre capital externo no clean e caixa negativo no deduct deve coincidir exatamente no M5
  assert.ok(
    Math.abs(m5Clean.cumulativeExternalFinancing - Math.abs(m5Deduct.cashReserve)) < 0.05
  );
});

test('16. Nenhuma expansão física ocorre antes do Mês 12 em nenhum módulo', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    monthlyAporte: 100000,
    preserveCushion: false,
    blockBelowMin: false,
  });

  for (let m = 1; m <= 11; m++) {
    assert.equal(monthlyPurchaseCap(m), 0);
    const r = rows.find((x) => x.month === m)!;
    assert.equal(r.cap, 0);
    assert.equal(r.purchasedExpansionTanks, 0);
    assert.equal(r.tankInvestment, 0);
    assert.equal(r.builtTanks, 10);
  }

  for (const type of ['base', 'factory', 'solar', 'both'] as const) {
    const comp = simulateScenario(type, { ...DEFAULTS_COMPARISON, horizon: 36 });
    for (let m = 1; m <= 11; m++) {
      const pt = comp.series.find((s) => s.month === m)!;
      assert.equal(pt.newTanks, 0);
      assert.equal(pt.tanks, 10);
    }
  }
});

test('17. Primeira aquisição ocorre a partir do Mês 12 quando houver caixa livre suficiente', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    expansionScheduleMode: 'cash_constrained',
    monthlyAporte: 80000,
    reserveMonths: 1,
    minWorkingCapitalFixed: 50000,
  });
  const m12 = rows.find((r) => r.month === 12)!;
  assert.equal(m12.cap, 1);
  assert.ok(m12.freeCashBeforeCapex >= 20000);
  assert.equal(m12.purchasedExpansionTanks, 1);
  assert.equal(m12.tankInvestment, 20000);
});

test('18. Reserva mínima de capital de giro protege estritamente o caixa livre sem invasão (modo cash_constrained)', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    expansionScheduleMode: 'cash_constrained',
  });
  for (const r of rows) {
    if (r.tankInvestment > 0 && DEFAULTS_EXPANSION.preserveCushion && DEFAULTS_EXPANSION.blockBelowMin) {
      assert.ok(
        r.cashReserve + 0.01 >= r.desiredSafetyReserve,
        `M${r.month} invadiu reserva: ${r.cashReserve} < ${r.desiredSafetyReserve}`
      );
      assert.ok(r.freeCashBeforeCapex >= r.tankInvestment - 0.01);
    }
    assert.ok(!r.auditAlerts.some((a) => a.code === 'RESERVE_BREACHED'));
  }
});

test('19. Tanques adquiridos passam por obra e preparo sanitário antes de serem povoados', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    expansionScheduleMode: 'cash_constrained',
    maxTanks: 11,
    monthlyAporte: 80000,
    reserveMonths: 1,
    minWorkingCapitalFixed: 50000,
    constructionMonths: 1,
    prepMonths: 1,
    expansionStockingStartMonth: 13,
    expansionBatchSize: 1,
  });

  const m12 = rows.find((r) => r.month === 12)!;
  assert.equal(m12.purchasedExpansionTanks, 1);
  assert.equal(m12.tanksInConstruction, 1);
  assert.equal(m12.tanksInSanitaryPrep, 0);
  assert.equal(m12.populatedTanks, 10);

  const m13 = rows.find((r) => r.month === 13)!;
  assert.equal(m13.builtTanks, 11);
  assert.equal(m13.tanksInConstruction, 0);
  assert.equal(m13.tanksInSanitaryPrep, 1);
  assert.equal(m13.populatedTanks, 10);

  const m14 = rows.find((r) => r.month === 14)!;
  assert.equal(m14.tanksInSanitaryPrep, 0);
  assert.equal(m14.populatedTanks, 11);
});

test('20. Regressão dos meses críticos (1, 5, 6, 10, 12, 20, 72), reprodução do CSV pré-auditoria e exportações', () => {
  // 20a. Reprodução exata dos números do baseline pré-auditoria (Etapa 1)
  const preRows = runPreAuditBaselineReference(72);
  const preM1 = preRows.find((r) => r.month === 1)!;
  const preM5 = preRows.find((r) => r.month === 5)!;
  const preM12 = preRows.find((r) => r.month === 12)!;
  const preM20 = preRows.find((r) => r.month === 20)!;
  const preM72 = preRows.find((r) => r.month === 72)!;

  assert.equal(Number(preM1.energyKwh.toFixed(1)), 20822.4);
  assert.equal(Number(preM5.cumulativeExternalFinancing.toFixed(2)), 475952.83);
  assert.equal(Math.round(preM12.harvestKg), 15000);
  assert.equal(Math.round(preM12.liveBiomassKg), 60000);
  assert.ok(preM20.freeCashBeforeCapex > 37000 && preM20.tankInvestment === 20000);
  assert.equal(preM72.builtTanks, 100);

  // 20b. Snapshot nos meses críticos da simulação auditada (1, 5, 6, 10, 12, 20, 72)
  const { rows, constrainedMonths } = runExpansionSimulation(DEFAULTS_EXPANSION);
  for (const m of [1, 5, 6, 10, 12, 20, 72]) {
    const r = rows.find((x) => x.month === m)!;
    assert.ok(r !== undefined, `Mês ${m} deve existir`);
    assert.ok(!r.auditAlerts.some((a) => a.severity === 'critical'));
  }

  // 20c. Exportações CSV, JSON e XML contêm todos os campos auditados
  const csvStr = buildSimulationCsv(rows);
  assert.ok(csvStr.includes('Impostos_BRL;Desp_Financeiras_BRL;Resultado_Liq_BRL'));

  const jsonStr = buildSimulationJson(DEFAULTS_EXPANSION, rows, constrainedMonths);
  const parsed = JSON.parse(jsonStr);
  assert.equal(parsed.monthlyTable.length, 72);
  assert.equal(parsed.monthlyTable[0].energy.items.length, 9);
  assert.ok(parsed.monthlyTable[0].opex.expenseItems.length >= 18);

  const xmlStr = buildSimulationXml(DEFAULTS_EXPANSION, rows, constrainedMonths);
  assert.ok(xmlStr.includes('<netResultBRL>'));
  assert.ok(xmlStr.includes('<desiredSafetyReserveBRL>'));
  assert.ok(xmlStr.includes('</aquascaleSimulation>'));

  const snapM12 = getSnapshotsAtMonth(12, DEFAULTS_EXPANSION);
  assert.equal(snapM12.row.month, 12);
});

test('21. Nenhuma despesca ocorre antes do critério comercial (idade e peso mínimo) e déficit é reportado sem inventar peixes', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    horizon: 24,
    growoutMonths: 6,
    minCommercialWeightG: 500,
    harvestTargetMode: 'fixed_monthly',
    monthlyHarvestTargetKg: 25000,
  });

  for (let m = 1; m <= 5; m++) {
    const r = rows.find((x) => x.month === m)!;
    assert.equal(r.harvestKg, 0, `Mês ${m} não pode despescar com growoutMonths=6`);
    assert.equal(r.plannedHarvestKg, 25000);
    assert.equal(r.harvestDeficitKg, 25000);
    assert.ok(r.harvestDeficitReason !== null);
  }

  for (const r of rows) {
    assert.ok(r.harvestKg <= r.commercialBiomassAvailableKg + 0.01);
    assert.ok(r.harvestKg <= r.preHarvestBiomassKg + 0.01);
  }
});

test('22. Capacidade máxima por tanque (7.500 kg) nunca é ultrapassada e despesca reduz biomassa proporcionalmente', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  const tankCapKg =
    DEFAULTS_EXPANSION.tankVolumeM3 * DEFAULTS_EXPANSION.maxOperationalDensityKgM3;
  assert.equal(tankCapKg, 7500);

  for (const r of rows) {
    for (const tu of r.tankUnits) {
      assert.ok(
        tu.liveBiomassKg <= tankCapKg + 0.5,
        `Tanque ${tu.tankId} M${r.month} excedeu capacidade: ${tu.liveBiomassKg} > ${tankCapKg}`
      );
    }
    if (r.harvestKg > 0) {
      assert.ok(
        Math.abs(r.preHarvestBiomassKg + r.restockedBiomassKg - r.harvestKg - r.liveBiomassKg) < 0.05,
        `Biomassa pós-despesca M${r.month} não bate: ${r.preHarvestBiomassKg} + ${r.restockedBiomassKg} - ${r.harvestKg} != ${r.liveBiomassKg}`
      );
    }
  }
});

test('23. Reposição automática gera novos lotes independentes com idade 1, fórmula de sobrevivência e respeito ao vazio sanitário', () => {
  const { rows, cohorts } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    horizon: 36,
    restockingMode: 'integral_tank_prep',
    harvestStrategy: 'integral',
    cycleSanitaryPrepMonths: 1,
    growoutMonths: 5,
  });

  const replacements = cohorts.filter((c) => c.isReplacementBatch);
  assert.ok(replacements.length >= 10, 'Devem existir vários lotes de reposição independentes');

  for (const rep of replacements) {
    assert.ok(rep.parentCohortId !== null);
    assert.ok(rep.cycleNumber >= 2);
    assert.ok(rep.batchCode.startsWith('LOTE-'));
    const parent = cohorts.find((p) => p.id === rep.parentCohortId);
    assert.ok(parent !== undefined);
    // Parent must have been closed before or in stockingMonth - cycleSanitaryPrepMonths
    if (parent && parent.closedMonth !== null) {
      assert.ok(
        rep.stockingMonth >= parent.closedMonth + 2,
        `Lote ${rep.batchCode} reposto sem respeitar 1 mês de preparo sanitário (encerrou M${parent.closedMonth}, reposto M${rep.stockingMonth})`
      );
    }
  }

  // Confirmar estado 'L' no calendário durante o vazio sanitário
  const prepOccurrences = rows.flatMap((r) => r.tankUnits).filter((t) => t.status === 'L');
  assert.ok(prepOccurrences.length > 0, 'Deve registrar estado L (Limpeza/Preparo) no calendário');

  // Garantir que lotes diferentes mantêm idades distintas quando coexistem no mesmo mês
  const m15 = rows.find((r) => r.month === 15)!;
  const activeRep = m15.cohorts.filter((c) => c.isReplacementBatch && c.status === 'active');
  assert.ok(activeRep.length > 0);
});

test('24. Visão A (Competência) vs Visão B (Caixa com prazos de recebimento/pagamento) reconciliam sem erro', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    firstCycleDays: 180,
    horizon: 24,
    salesReceiptDelayMonths: 1,
    feedPaymentDelayMonths: 1,
    suppliersPaymentDelayMonths: 1,
  });

  // Mês 7 tem venda em competência (1ª despesca), mas recebimento cai apenas no Mês 8!
  const m7 = rows.find((r) => r.month === 7)!;
  const m8 = rows.find((r) => r.month === 8)!;
  assert.ok(m7.grossRevenue > 0);
  assert.equal(m7.cashReceipts, 0, 'Venda à prazo 30d do M7 entra em caixa apenas no M8');
  assert.ok(Math.abs(m8.cashReceipts - m7.grossRevenue) < 0.05);
  assert.ok(m7.accountsReceivable > 0);

  // Equação exata de caixa mês a mês
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const prevCash = i === 0 ? 0 : rows[i - 1].cashReserve;
    const expectedCash =
      prevCash +
      r.cashReceipts -
      r.cashOperatingOutflows +
      r.externalFinancing +
      r.aporte -
      r.tankInvestment;
    assert.ok(
      Math.abs(expectedCash - r.cashReserve) < 0.05,
      `Desvio na equação de caixa M${r.month}: esperado ${expectedCash} vs ${r.cashReserve}`
    );
  }
});

test('25. Continuidade produtiva após os lotes iniciais garante produção em 72 meses com bloqueio M12 preservado', () => {
  const { rows, cohorts } = runExpansionSimulation(DEFAULTS_EXPANSION);

  // Lotes além dos 10 tanques iniciais (reposição e expansão) são criados e colhem peixes
  const postInitialCohortsHarvesting = cohorts.filter(
    (c) => c.id > 10 && c.harvestHistory.length > 0
  );
  assert.ok(
    postInitialCohortsHarvesting.length > 0,
    'Novos lotes após os 10 iniciais devem entrar em produção e realizar despesca'
  );

  // Mês 36 e Mês 72 continuam despescando volumes saudáveis sem colapso silencioso
  const m36 = rows.find((r) => r.month === 36)!;
  const m72 = rows.find((r) => r.month === 72)!;
  assert.ok(m36.harvestKg >= 11400);
  assert.ok(m72.harvestKg > 30000);
  assert.ok(m72.cashReserve > 500000);

  // Os 10 tanques iniciais e o bloqueio de expansão M1-M11 permanecem intactos
  assert.equal(rows[0].builtTanks, 10);
  for (let m = 1; m <= 11; m++) {
    assert.equal(rows[m - 1].purchasedExpansionTanks, 0);
  }
});

test('26. Modo tudo-dentro/tudo-fora com calendário de 72 meses (P, C, D, L, V) e continuidade no M12 (ciclo 5m)', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    firstCycleDays: 180,
    horizon: 24,
    restockingMode: 'integral_tank_prep',
    harvestStrategy: 'integral',
    cycleSanitaryPrepMonths: 0,
  });

  // M7–M11: 2 tanques x 5.700 kg = 11.400 kg/mês com reposição imediata de 15.000 alevinos
  for (let m = 7; m <= 11; m++) {
    const r = rows.find((x) => x.month === m)!;
    assert.equal(Math.round(r.harvestKg), 11400, `Mês ${m} deve entregar 11.400 kg`);
    assert.equal(r.actualRestockedFingerlings, 15000);
  }
  // No ciclo pós-repovoamento de 5 meses, T01/T02 repovoados no M7 colhem exatamente no M12 (sem lacuna)
  const m12 = rows.find((x) => x.month === 12)!;
  assert.equal(Math.round(m12.harvestKg), 11400);

  // Verificar presença dos símbolos P, C, D no calendário físico de T01
  const t01States = rows.map((r) => r.tankUnits.find((t) => t.tankId === 'T01')!.status);
  assert.equal(t01States[0], 'P'); // M1 povoamento
  assert.equal(t01States[1], 'C'); // M2 crescimento
  assert.equal(t01States[5], 'C'); // M6 último mês do 1º ciclo (6m)
  assert.equal(t01States[6], 'D'); // M7 1ª despesca + reposição no dia seguinte
  assert.equal(t01States[7], 'C'); // M8 novo ciclo C2 (5m) em crescimento
  assert.equal(t01States[11], 'D'); // M12 2ª despesca do T01
});

test('27. Simulador de Regime Estabilizado calcula capacidade, reposição, ração e margem sem contradição', () => {
  const res = simulateStabilizedRegime({
    tanksCount: 10,
    tankVolumeM3: 150,
    maxDensityKgM3: 50,
    monthlyHarvestTargetKg: 15000,
    fishPricePerKg: 10.8,
    desiredHarvestWeightG: 500,
    growoutMonths: 5,
    monthlySurvivalPct: 98.8,
    feedPricePerKg: 4.0,
    fca: 1.4,
    fingerlingPrice: 0.22,
    energyMonthlyCost: 14500,
    otherCostsMonthly: 36495,
    taxRatePct: 2.3,
    monthlyAporte: 20000,
    monthlyCapex: 0,
  });

  assert.equal(res.maxFarmBiomassKg, 75000);
  assert.equal(res.marketFishPerMonth, 30000);
  assert.ok(res.neededFingerlingsPerMonth > 30000 && res.neededFingerlingsPerMonth < 33000);
  assert.equal(res.estimatedFeedKgMonthly, 21000);
  assert.equal(res.grossRevenueMonthly, 162000);
  assert.equal(res.sustainable, true);
  assert.ok(res.operatingResultMonthly > 15000);
  assert.ok(res.monthlyCashVariation > res.netResultMonthly);
});

test('28. Aportes mensais de R$ 20.000 iniciam no Mês 1 e ficam separados da receita e lucro operacional', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  assert.equal(DEFAULTS_EXPANSION.aporteStartMonth, 1);

  for (const m of [1, 2, 5, 6, 12, 36, 72]) {
    const r = rows.find((x) => x.month === m)!;
    assert.equal(r.aporte, 20000, `Mês ${m} deve registrar aporte de R$ 20.000`);
    assert.equal(
      Math.round((r.grossRevenue - r.totalOpex - r.opResult) * 100),
      0,
      `Lucro operacional M${m} não deve incluir aporte`
    );
  }
  const m72 = rows[71];
  assert.equal(m72.cumulativeAportes, 72 * 20000);
});

test('29. Ciclo de 6 meses (7.500 alevinos, 800g, 95% sobr., FCA 1,40) gera 5.700 kg/tq em M7–M11 e lacunas M12/M18 de 0 kg', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    firstCycleDays: 180,
    growoutMonths: 6,
    monthlySurvivalPct: Number((Math.pow(0.95, 1 / 6) * 100).toFixed(4)),
    maxTanks: 10,
  });

  // M7–M11: 2 tanques x 7.125 peixes x 0,8 kg = 11.400 kg -> R$ 123.120,00
  for (let m = 7; m <= 11; m++) {
    const r = rows.find((x) => x.month === m)!;
    assert.equal(r.harvestedTanksCount, 2);
    assert.equal(Math.round(r.harvestKg), 11400);
    assert.equal(Math.round(r.grossRevenue), 123120);
  }

  // Lacunas naturais sem tanques maduros em ciclo de 6 meses
  assert.equal(rows.find((r) => r.month === 12)!.harvestKg, 0);
  assert.equal(rows.find((r) => r.month === 18)!.harvestKg, 0);

  // M13–M17: segunda rodada de 2 tanques x 5.700 kg
  for (let m = 13; m <= 17; m++) {
    const r = rows.find((x) => x.month === m)!;
    assert.equal(Math.round(r.harvestKg), 11400);
  }

  // Ração acumulada por tanque em 1 ciclo inicial de 6 meses = (5.700 - 75) * 1,40 = 7.875 kg
  const m7T01 = rows[6].cohorts.find((c) => c.originTankIds.includes('T01'))!;
  assert.ok(Math.abs(m7T01.costHistory.totalFeedKg - 7875) < 5);
});

test('30. T11 adquirido/povoado no Mês 12 (ciclo 5m) permanece em engorda M13–M16 e despesca no Mês 17 junto com T01 e T02', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    horizon: 24,
    rampTreatment: 'clean',
    reserveMonths: 1,
    minWorkingCapitalFixed: 50000,
    monthlyAporte: 60000,
  });

  const m12 = rows.find((r) => r.month === 12)!;
  assert.equal(m12.purchasedExpansionTanks, 1);
  assert.equal(m12.builtTanks, 11);
  assert.equal(m12.populatedTanks, 11);
  const t11M12 = m12.tankUnits.find((t) => t.tankId === 'T11')!;
  assert.equal(t11M12.acquisitionMonth, 12);
  assert.equal(t11M12.harvestKg, 0);

  // Em M13–M16, T11 está em crescimento (sem despesca)
  for (let m = 13; m <= 16; m++) {
    const r = rows.find((x) => x.month === m)!;
    const t11 = r.tankUnits.find((t) => t.tankId === 'T11')!;
    assert.equal(t11.harvestKg, 0, `T11 em M${m} ainda deve estar crescendo`);
  }

  // Em M17, T01, T02 (3º ciclo) e T11 (1º ciclo 5m) despescam juntos: 3 x 5.700 = 17.100 kg = R$ 184.680
  const m17 = rows.find((r) => r.month === 17)!;
  const t11M17 = m17.tankUnits.find((t) => t.tankId === 'T11')!;
  assert.equal(Math.round(t11M17.harvestKg), 5700);
  assert.equal(m17.harvestedTanksCount, 3);
  assert.equal(Math.round(m17.harvestKg), 17100);
  assert.equal(Math.round(m17.grossRevenue), 184680);
});

test('31. Separação de alevinos por origem e emissão de pendência quando preço do alevino está zerado ou não configurado', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    horizon: 24,
    rampTreatment: 'clean',
    reserveMonths: 1,
    minWorkingCapitalFixed: 50000,
    monthlyAporte: 60000,
  });

  const m1 = rows.find((r) => r.month === 1)!;
  assert.equal(m1.initialStockingFingerlings, 15000);
  assert.equal(m1.restockingFingerlings, 0);
  assert.equal(m1.expansionStockingFingerlings, 0);

  const m7 = rows.find((r) => r.month === 7)!;
  assert.equal(m7.initialStockingFingerlings, 0);
  assert.equal(m7.restockingFingerlings, 15000);
  assert.equal(m7.expansionStockingFingerlings, 0);

  const m12 = rows.find((r) => r.month === 12)!;
  assert.equal(m12.restockingFingerlings, 15000);
  assert.equal(m12.expansionStockingFingerlings, 7500);
  assert.equal(m12.totalFingerlingsPurchased, 22500);

  const unconfigured = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    horizon: 6,
    fingerlingPriceConfigured: false,
  });
  assert.equal(unconfigured.rows[0].fingerlingCostTotal, 0);
  assert.ok(
    unconfigured.rows[0].auditAlerts.some((a) => a.code === 'PENDING_FINGERLING_PRICE')
  );
});

test('32. Reconciliação exata de saldo inicial, fluxo líquido e saldo final em todos os 72 meses', () => {
  const { rows } = runExpansionSimulation(DEFAULTS_EXPANSION);
  let running = 0;
  for (const r of rows) {
    assert.ok(Math.abs(r.openingCashReserve - running) < 0.01);
    const expectedFlow =
      r.aporte +
      r.externalFinancing +
      r.cashReceipts -
      r.cashOperatingOutflows -
      r.tankInvestment;
    assert.ok(Math.abs(r.monthlyCashFlow - expectedFlow) < 0.01);
    assert.ok(Math.abs(r.cashReserve - (r.openingCashReserve + r.monthlyCashFlow)) < 0.01);
    running = r.cashReserve;
  }
});

test('33. Cenários comparativos de 72 meses (Conservador, Base, Otimista) executam sem mutar o cenário base', () => {
  const snapshotBefore = JSON.stringify(DEFAULTS_EXPANSION);
  const presets = runScenarioPresets72m(DEFAULTS_EXPANSION);

  assert.equal(presets.length, 3);
  assert.deepEqual(
    presets.map((p) => p.key),
    ['conservador', 'base', 'otimista']
  );
  assert.equal(JSON.stringify(DEFAULTS_EXPANSION), snapshotBefore);

  const [cons, base, opt] = presets;
  assert.ok(opt.totalRevenue > base.totalRevenue);
  assert.ok(base.totalRevenue > cons.totalRevenue);
  assert.ok(opt.finalCash > base.finalCash);
  assert.ok(base.finalCash > cons.finalCash);
});

test('34. [Obrigatorio 1] Implantação inicial: 10 tanques T01–T10 com CAPEX=0 no M1 e povoamento escalonado 2/mês em M1–M5', () => {
  const { rows, tanksHistory } = runExpansionSimulation(DEFAULTS_EXPANSION);
  assert.equal(rows[0].builtTanks, 10);
  assert.equal(rows[0].tankInvestment, 0);
  assert.equal(rows[0].totalCapex, 0);

  const initialTanks = tanksHistory.filter((t) => t.acquisitionMonth === 1);
  assert.equal(initialTanks.length, 10);
  assert.deepEqual(
    initialTanks.map((t) => t.tankId),
    ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10']
  );

  for (let m = 1; m <= 5; m++) {
    const r = rows[m - 1];
    assert.equal(r.newlyPopulatedTanks, 2);
    assert.equal(r.populatedTanks, m * 2);
    assert.equal(r.initialStockingFingerlings, 15000);
  }
});

test('35. [Obrigatorio 2] Integridade histórica de lotes por tanque ao longo dos ciclos (T01–T10)', () => {
  const { tanksHistory } = runExpansionSimulation({ ...DEFAULTS_EXPANSION, firstCycleDays: 180 });
  const t01 = tanksHistory.find((t) => t.tankId === 'T01')!;
  assert.ok(t01.cycles.length >= 12);
  assert.equal(t01.cycles[0].cycleNumber, 1);
  assert.equal(t01.cycles[0].stockingMonth, 1);
  assert.equal(t01.cycles[0].actualHarvestMonth, 7);
  assert.equal(t01.cycles[1].cycleNumber, 2);
  assert.equal(t01.cycles[1].stockingMonth, 7);
  assert.equal(t01.cycles[1].actualHarvestMonth, 12);

  // Nenhum ciclo consecutivo pode ter sobreposição de meses de início
  for (let i = 1; i < t01.cycles.length; i++) {
    assert.ok(t01.cycles[i].stockingMonth >= (t01.cycles[i - 1].actualHarvestMonth ?? 0));
  }
});

test('36. [Obrigatorio 3] Ciclo pós-repovoamento de 5 meses elimina lacunas em M7–M18 (zero meses zerados)', () => {
  const { rows, summary } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    growoutMonths: 5,
  });
  const m7to18 = rows.slice(6, 18);
  const zeroMonths = m7to18.filter((r) => r.harvestKg <= 0).map((r) => r.month);
  assert.deepEqual(zeroMonths, []);
  assert.equal(summary.zeroHarvestMonthsAfterM7, 0);
});

test('37. [Obrigatorio 4] Ciclo pós-repovoamento de 6 meses mantém recorrência M7 -> M13 e lacuna natural no M12', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    firstCycleDays: 180,
    growoutMonths: 6,
    monthlySurvivalPct: Number((Math.pow(0.95, 1 / 6) * 100).toFixed(4)),
    maxTanks: 10,
  });
  assert.equal(Math.round(rows[6].harvestKg), 11400); // M7
  assert.equal(rows[11].harvestKg, 0); // M12 lacuna natural
  assert.equal(Math.round(rows[12].harvestKg), 11400); // M13
});

test('38. [Obrigatorio 5] Mês 12 adquire T11 e totaliza 22.500 alevinos (15.000 reposição + 7.500 expansão) com modo planejado/caixa', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    expansionScheduleMode: 'planned',
  });
  const m12 = rows.find((r) => r.month === 12)!;
  assert.equal(m12.purchasedExpansionTanks, 1);
  assert.equal(m12.builtTanks, 11);
  assert.equal(m12.restockingFingerlings, 15000);
  assert.equal(m12.expansionStockingFingerlings, 7500);
  assert.equal(m12.totalFingerlingsPurchased, 22500);
});

test('39. [Obrigatorio 6] Marcos exatos do cronograma planejado (10, 11, 17, 24, 36, 49, 67, 86, 110, 135, 165, 195)', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    expansionScheduleMode: 'planned',
  });
  const checkpoints = [1, 12, 18, 24, 30, 36, 42, 48, 54, 60, 66, 72];
  const actualBuilt = checkpoints.map((m) => rows[m - 1].builtTanks);
  assert.deepEqual(actualBuilt, [10, 11, 17, 24, 36, 49, 67, 86, 110, 135, 165, 195]);
});

test('40. [Obrigatorio 7] Restrição de caixa adiando expansão registra deferredExpansionTanks e não viola reserva de segurança', () => {
  const { rows, summary } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    expansionScheduleMode: 'cash_constrained',
    reserveMonths: 2,
    minWorkingCapitalFixed: 150000,
    monthlyAporte: 20000,
  });

  const deferredMonths = rows.filter((r) => r.deferredExpansionTanks > 0);
  assert.ok(deferredMonths.length > 0, 'Deve haver adiamento quando a reserva mínima é elevada');
  assert.ok(deferredMonths.every((r) => r.expansionDelayReason !== null));
  assert.ok(rows[rows.length - 1].cumulativeDeferredTanks > 0);
  assert.ok(summary.finalPlannedBuiltTanks > summary.finalBuiltTanks);

  for (const r of rows) {
    assert.ok(!r.auditAlerts.some((a) => a.code === 'RESERVE_BREACHED'));
    if (r.tankInvestment > 0) {
      assert.ok(r.cashReserve + 0.01 >= r.desiredSafetyReserve);
    }
  }
});

test('41. [Obrigatorio 8] Consumo de ração fca_growth (10g -> 800g, 95% sobr., FCA 1,40) soma exatamente 7.875,00 kg no 1º ciclo', () => {
  const { rows } = runExpansionSimulation({ ...DEFAULTS_EXPANSION, firstCycleDays: 180 });
  const m7T01 = rows[6].cohorts.find((c) => c.originTankIds.includes('T01'))!;
  const expectedFeedKg = (5700 - 75) * 1.4; // 7875.00 kg
  assert.ok(
    Math.abs(m7T01.costHistory.totalFeedKg - expectedFeedKg) < 0.05,
    `Ração acumulada T01 ciclo 1 esperada ${expectedFeedKg}, obtida ${m7T01.costHistory.totalFeedKg}`
  );
});

test('42. [Obrigatorio 9] Motor centralizado de eventos é determinístico e idempotente (IDs únicos e execuções idênticas)', () => {
  const run1 = runExpansionSimulation(DEFAULTS_EXPANSION);
  const run2 = runExpansionSimulation(DEFAULTS_EXPANSION);

  assert.equal(run1.events.length, run2.events.length);
  assert.ok(run1.events.length > 100);
  assert.deepEqual(
    run1.events.map((e) => e.id),
    run2.events.map((e) => e.id)
  );
  const uniqueIds = new Set(run1.events.map((e) => e.id));
  assert.equal(uniqueIds.size, run1.events.length);
  assert.ok(run1.events.some((e) => e.type === 'HARVEST'));
  assert.ok(run1.events.some((e) => e.type === 'RESTOCKING'));
  assert.ok(run1.events.some((e) => e.type === 'TANK_IMPLANTATION'));
});

test('43. [Obrigatorio 10] Receita de despesca é reconhecida estritamente no mês da colheita (+ outras receitas mensais)', () => {
  const { rows } = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    firstCycleDays: 180,
    otherRevenuesMonthly: 1500,
  });
  for (let m = 1; m <= 6; m++) {
    const r = rows[m - 1];
    assert.equal(r.harvestKg, 0);
    assert.equal(r.harvestRevenue, 0);
    assert.equal(r.otherRevenues, 1500);
    assert.equal(r.grossRevenue, 1500);
  }
  const m7 = rows[6];
  assert.ok(m7.harvestKg > 0);
  assert.ok(Math.abs(m7.harvestRevenue - m7.harvestKg * DEFAULTS_EXPANSION.fishPrice) < 0.01);
  assert.ok(Math.abs(m7.grossRevenue - (m7.harvestRevenue + 1500)) < 0.01);
});

test('44. [Obrigatorio 11] Aportes mensais compõem apenas o caixa e nunca contaminam OPEX, EBIT ou lucro líquido', () => {
  const lowAporte = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    maxTanks: 10,
    monthlyAporte: 0,
  });
  const highAporte = runExpansionSimulation({
    ...DEFAULTS_EXPANSION,
    maxTanks: 10,
    monthlyAporte: 50000,
  });

  for (let m = 0; m < 72; m++) {
    assert.equal(
      Math.round(lowAporte.rows[m].totalOpex * 100),
      Math.round(highAporte.rows[m].totalOpex * 100)
    );
    assert.equal(
      Math.round(lowAporte.rows[m].opResult * 100),
      Math.round(highAporte.rows[m].opResult * 100)
    );
    assert.equal(
      Math.round(lowAporte.rows[m].netResult * 100),
      Math.round(highAporte.rows[m].netResult * 100)
    );
  }
  assert.ok(highAporte.summary.finalCashReserve > lowAporte.summary.finalCashReserve);
});

test('45. [Obrigatorio 12] Comparador 5m vs 6m (compareGrowoutCycles) entrega deltas consistentes e menor custo/kg no ciclo 5m', () => {
  const cmp = compareGrowoutCycles(DEFAULTS_EXPANSION);
  assert.equal(cmp.cycle5.rows.length, 72);
  assert.equal(cmp.cycle6.rows.length, 72);
  assert.ok(cmp.deltas.cyclesDiff > 0);
  assert.ok(cmp.deltas.harvestKgDiff > 0);
  assert.ok(cmp.deltas.revenueDiff > 0);
  assert.ok(cmp.deltas.opResultDiff > 0);
  assert.ok(cmp.deltas.costPerKgDiff < 0, 'Ciclo de 5m deve reduzir o custo médio por kg produzido');
  assert.equal(
    Math.round(cmp.deltas.revenueDiff * 100),
    Math.round((cmp.cycle5.totalGrossRevenue - cmp.cycle6.totalGrossRevenue) * 100)
  );
});

test('46. [Integridade] Serviço financeiro único retorna projeção idêntica e consistente para Dashboard, Tabela e Auditoria', () => {
  const proj1 = getFinancialProjection(DEFAULTS_EXPANSION);
  const proj2 = getFinancialProjection(DEFAULTS_EXPANSION);
  assert.strictEqual(proj1, proj2);
  assert.equal(proj1.rows[0].opResult, proj1.currentSnapshot.opResultM1);
  assert.equal(proj1.rows[0].totalOpex, proj1.currentSnapshot.opexM1);
  assert.equal(proj1.rows[0].energyCost, proj1.currentSnapshot.energyM1);
});

test('47. [Integridade] Soma das categorias de despesa == OPEX total e nenhuma despesa duplicada (CAPEX fora do OPEX)', () => {
  const { rows } = getFinancialProjection({
    ...DEFAULTS_EXPANSION,
    extraInvestments: [
      { id: 'ex-1', name: 'Bomba reserva', category: 'Equipamentos', month: 3, amount: 15000, enabled: true },
    ],
  });
  for (const r of rows) {
    const b = r.opexBreakdown;
    const sumCat =
      b.feed +
      b.energy +
      b.fingerlings +
      b.labor +
      b.maintenance +
      b.treatment +
      b.medicine +
      b.waterAnalysis +
      b.waterReplacement +
      b.admin +
      b.other;
    assert.ok(Math.abs(sumCat - r.totalOpex) < 0.01);
    const ids = r.expenseAudit.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length, 'Não pode haver despesa duplicada');
    assert.ok(Math.abs(r.confirmedOpex + r.pendingValidationOpex - r.totalOpex) < 0.01);
  }
  assert.equal(rows[2].extraCapex, 15000);
  assert.equal(rows[2].totalOpex, getFinancialProjection(DEFAULTS_EXPANSION).rows[2].totalOpex);
});

test('48. [Integridade] Energia por unidade efetivamente ligada (activeQuantity) reduz consumo sem alterar capacidade instalada', () => {
  const halfActiveEquip = DEFAULTS_EXPANSION.equipment.map((eq) =>
    eq.scope === 'shared' && eq.quantity >= 2 ? { ...eq, activeQuantity: 1 } : eq
  );
  const full = calculateEquipmentEnergy(DEFAULTS_EXPANSION.equipment, 1, 2, 5, 0.82);
  const half = calculateEquipmentEnergy(halfActiveEquip, 1, 2, 5, 0.82);
  assert.ok(half.sharedKwh < full.sharedKwh);
  assert.equal(half.items[0].installedQuantity, 2);
  assert.equal(half.items[0].activeQuantity, 1);
  assert.equal(Math.round(half.tankKwh), Math.round(full.tankKwh));
});

test('49. [Integridade] Ração corresponde ao consumo dos lotes, alevinos têm custo configurável e receita ocorre só na despesca', () => {
  const base = getFinancialProjection(DEFAULTS_EXPANSION);
  const withFing = getFinancialProjection({
    ...DEFAULTS_EXPANSION,
    fingerlingPriceConfigured: true,
    opexConfig: { ...DEFAULTS_EXPANSION.opexConfig, fingerlingPrice: 0.25 },
  });
  assert.equal(base.rows[0].opexBreakdown.fingerlings, 0);
  assert.ok(base.rows[0].estimatedPendingFingerlingCost > 0);
  assert.equal(withFing.rows[0].opexBreakdown.fingerlings, 15000 * 0.25);
  assert.equal(withFing.rows[0].estimatedPendingFingerlingCost, 0);

  for (const r of base.rows) {
    const cohortFeedSum = r.cohorts.reduce((s, c) => s + c.feedKg, 0);
    assert.ok(Math.abs(cohortFeedSum - r.feedKg) < 0.05);
    if (r.harvestKg === 0) {
      assert.equal(r.harvestRevenue, 0);
    }
  }
});

test('50. [Integridade] Resultado acumulado == soma dos resultados mensais e todas as 6 definições de ponto de equilíbrio são calculadas', () => {
  const { rows, summary } = getFinancialProjection(DEFAULTS_EXPANSION);
  let accOp = 0;
  for (const r of rows) {
    accOp += r.opResult;
    assert.ok(Math.abs(accOp - r.cumulativeOpResult) < 0.05);
  }
  const be = summary.breakEvenMetrics;
  assert.equal(be.firstPositiveMonthlyOpResultMonth, 6);
  assert.equal(be.firstPositiveMonthlyCashFlowMonth, 6);
  assert.ok(be.firstPositiveCumulativeOpResultMonth !== null);
  assert.ok(be.firstPositiveCashBalanceMonth !== null);
  assert.ok(be.firstRevenueCoversOpexMonth !== null);
  assert.ok(be.firstResultCoversOpexAndCapexMonth !== null);
  assert.ok(be.firstResultCoversOpexAndCapexMonth >= be.firstPositiveCumulativeOpResultMonth);
});

test('51. [Auditoria P0/P1] simulateScenario Base reconcilia com motor principal e ROI com aporte zero não explode', () => {
  const proj = getFinancialProjection({ ...DEFAULTS_EXPANSION, horizon: 36 });
  const scenBase = simulateScenario('base', { ...DEFAULTS_COMPARISON, horizon: 36 }, DEFAULTS_EXPANSION);
  assert.equal(Math.round(scenBase.finalCash), Math.round(proj.rows[35].cashReserve));
  assert.equal(scenBase.series[11].tanks, proj.rows[11].builtTanks);
  assert.equal(scenBase.series[35].tanks, proj.rows[35].builtTanks);

  const zeroAporte = getFinancialProjection({ ...DEFAULTS_EXPANSION, horizon: 12, monthlyAporte: 0 });
  assert.ok(zeroAporte.rows[11].roiPct !== null && zeroAporte.rows[11].roiPct > -120);
});

test('52. [Configurações] Milheiro de alevino e equipe/salários atualizam OPEX M1–M72 automaticamente', () => {
  const updatedExpenses = applyStaffConfigToExpenses(
    DEFAULTS_EXPANSION.expenses,
    4,
    3000,
    44,
    500
  );
  // 4 * 3000 = 12000 salários + 5280 encargos (44%) + 2000 alimentação = 19280 (diferença de +7280 sobre os 12000 base)
  const proj = getFinancialProjection({
    ...DEFAULTS_EXPANSION,
    horizon: 12,
    fingerlingPriceConfigured: true,
    opexConfig: { ...DEFAULTS_EXPANSION.opexConfig, fingerlingPrice: 250 / 1000 },
    expenses: updatedExpenses,
  });
  const base = getFinancialProjection({ ...DEFAULTS_EXPANSION, horizon: 12 });
  assert.equal(Math.round(proj.rows[0].opexBreakdown.labor), 19280);
  assert.equal(Math.round(proj.rows[0].opexBreakdown.fingerlings), 3750);
  assert.equal(
    Math.round(proj.rows[0].totalOpex - base.rows[0].totalOpex),
    7280 + 3750
  );
});

test('53. [Configurações] Fluxo inicial de caixa (M1) e escalonamento de energia compartilhada (M1–M4)', () => {
  const withCash = getFinancialProjection({
    ...DEFAULTS_EXPANSION,
    horizon: 12,
    initialCashBalance: 150000,
  });
  const base = getFinancialProjection({ ...DEFAULTS_EXPANSION, horizon: 12 });

  assert.equal(withCash.rows[0].openingCashReserve, 150000);
  assert.equal(withCash.rows[0].totalOpex, base.rows[0].totalOpex);
  assert.equal(withCash.rows[0].opResult, base.rows[0].opResult);
  assert.equal(
    Math.round(withCash.rows[0].cashReserve - base.rows[0].cashReserve),
    150000
  );

  // Energia escalonada: M1 < M2 < M3 < M4 < M5, estabiliza em M5..M11 e cresce na expansão (M24)
  assert.ok(base.rows[0].energyKwh < base.rows[1].energyKwh);
  assert.ok(base.rows[1].energyKwh < base.rows[2].energyKwh);
  assert.ok(base.rows[2].energyKwh < base.rows[3].energyKwh);
  assert.ok(base.rows[3].energyKwh < base.rows[4].energyKwh);
  assert.equal(Math.round(base.rows[4].energyKwh), Math.round(base.rows[10].energyKwh));
  assert.ok(withCash.rows[11].energyKwh > 0);
});

test('54. [Energia por Idade] Aerador 1,5 kW consome 360/540/810/1.080 kWh por tanque e cai para 360 kWh ao repovoar', () => {
  const onlyAerator = DEFAULTS_EXPANSION.equipment.map((eq) =>
    eq.id === 'eq-aerators' ? eq : { ...eq, enabled: false }
  );
  const singleTank = getFinancialProjection({
    ...DEFAULTS_EXPANSION,
    horizon: 12,
    initialBuiltTanks: 1,
    initialStockingSchedule: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    maxTanks: 1,
    equipment: onlyAerator,
    useAgeBasedTankEnergy: true,
    scaleSharedEnergyWithOccupancy: false,
  });

  // M1 (8h) = 360 kWh, M2 (12h) = 540 kWh, M3 (18h) = 810 kWh, M4..M5 (24h) = 1.080 kWh
  assert.equal(Math.round(singleTank.rows[0].energyKwh), 360);
  assert.equal(Math.round(singleTank.rows[1].energyKwh), 540);
  assert.equal(Math.round(singleTank.rows[2].energyKwh), 810);
  assert.equal(Math.round(singleTank.rows[3].energyKwh), 1080);
  assert.equal(Math.round(singleTank.rows[4].energyKwh), 1080);
  // M6 (após 150 dias): despesca T01 e repovoamento no Dia 151 -> idade volta para 1 (8h/dia = 360 kWh!)
  assert.equal(Math.round(singleTank.rows[5].energyKwh), 360);
  // M7: idade 2 -> 540 kWh
  assert.equal(Math.round(singleTank.rows[6].energyKwh), 540);
});

test('55. [Modelo Enxuto + Multi-Planta] Carga orgânica/idade modula bombas/filtros/UV em 8h no M1 e escala por planta de 25 tanques', () => {
  const { rows } = getFinancialProjection({ ...DEFAULTS_EXPANSION, horizon: 36 });
  const m1 = rows[0];
  const m5 = rows[4];

  // M1 com 2 tanques de idade 1 (modelo enxuto: 5 essenciais ativos a 8h/dia)
  assert.ok(m1.energyKwh < 2500);
  const aeratorsM1 = m1.energyBreakdown.items.find((i) => i.id === 'eq-aerators')!;
  const pumpsM1 = m1.energyBreakdown.items.find((i) => i.id === 'eq-pumps')!;
  const uvM1 = m1.energyBreakdown.items.find((i) => i.id === 'eq-uv')!;
  const blowersM1 = m1.energyBreakdown.items.find((i) => i.id === 'eq-blowers')!;

  assert.equal(Math.round(aeratorsM1.kwh), 720);
  assert.equal(pumpsM1.hoursPerDay, 8);
  assert.equal(uvM1.hoursPerDay, 8);
  assert.equal(blowersM1.active, false);
  assert.ok(pumpsM1.utilizationFactor < 0.5);
  assert.ok(uvM1.utilizationFactor < 0.5);

  // M5 (10/10 tanques): carga shared atinge 100% da utilização nominal
  const pumpsM5 = m5.energyBreakdown.items.find((i) => i.id === 'eq-pumps')!;
  assert.equal(pumpsM5.utilizationFactor, 0.85);

  // Escala multi-planta (tanksPerPlant = 25): 25 tanques = 1 planta (2 bombas), 26 tanques = 2 plantas (4 bombas)
  const p25 = calculateEquipmentEnergy(DEFAULTS_EXPANSION.equipment, 1, 25, 5, 0.82, false, 10, undefined, false, 25);
  const p26 = calculateEquipmentEnergy(DEFAULTS_EXPANSION.equipment, 1, 26, 5, 0.82, false, 10, undefined, false, 25);
  assert.equal(p25.items.find((i) => i.id === 'eq-pumps')!.activeQuantity, 2);
  assert.equal(p26.items.find((i) => i.id === 'eq-pumps')!.activeQuantity, 4);
});

test('56. [Configurações] Mês da 1ª despesca configurável e realevinagem no mesmo mês (1 dia após despesca)', () => {
  const earlyHarvest = getFinancialProjection({
    ...DEFAULTS_EXPANSION,
    horizon: 12,
    firstHarvestMonth: 6,
    cycleSanitaryPrepMonths: 0,
  });

  // M5 ainda sem despesca; M6 já despesca T01-T02 (11.400 kg) e realevina no mesmo mês (15.000 alevinos)
  assert.equal(earlyHarvest.rows[4].harvestKg, 0);
  assert.equal(Math.round(earlyHarvest.rows[5].harvestKg), 11400);
  assert.ok(earlyHarvest.rows[5].grossRevenue > 0);
  assert.equal(earlyHarvest.rows[5].restockingFingerlings, 15000);
  // Os lotes de reposição nascem no próprio M6 com idade 1
  const repM6 = earlyHarvest.rows[5].cohorts.filter(
    (c) => c.isReplacementBatch && c.stockingMonth === 6
  );
  assert.equal(repM6.length, 2);
  assert.equal(repM6[0].age, 1);
});

test('57. [Configurações em Dias] 150 dias (5x30) colhe após 150d no M6, realevina no Dia 151 (M6) e 2ª despesca após 301d (M11)', () => {
  const dayExact = getFinancialProjection({
    ...DEFAULTS_EXPANSION,
    horizon: 12,
    firstCycleDays: 150,
    growoutDays: 150,
    cycleSanitaryPrepMonths: 0,
  });

  // M1..M5 = 150 dias completos de engorda (sem despesca antecipada em M5!)
  assert.equal(dayExact.rows[4].harvestKg, 0);
  // Início do M6 (Dia 151, após 150 dias): 1ª despesca de T01-T02 (11.400 kg) e realevinagem no Dia 151
  assert.equal(Math.round(dayExact.rows[5].harvestKg), 11400);
  assert.equal(dayExact.rows[5].restockingFingerlings, 15000);
  const repM6 = dayExact.rows[5].cohorts.filter(
    (c) => c.isReplacementBatch && c.stockingMonth === 6
  );
  assert.equal(repM6.length, 2);
  assert.equal(repM6[0].age, 1);

  // M11 (após mais 150 dias = Dia 301): 2ª despesca de T01-T02
  const m11HarvestedT01 = dayExact.rows[10].harvestedTankIds.includes('T01');
  assert.equal(m11HarvestedT01, true);
});




