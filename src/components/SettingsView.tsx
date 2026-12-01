import React, { useMemo, useState } from 'react';
import {
  BREAK_EVEN_LABELS,
  FinancialProjection,
  getFinancialProjection,
} from '../lib/financialService';
import { fmtBRL, fmtDec, fmtNum } from '../lib/format';
import {
  DEFAULTS_EXPANSION,
  ExpansionScheduleMode,
  ExpansionState,
  applyEnergyProfileToEquipment,
  applyStaffConfigToExpenses,
  deriveOpexConfigFromExpenses,
} from '../lib/simulation';
import { ActiveTab, AppHeader } from './AppHeader';

interface SettingsViewProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  state: ExpansionState;
  setState: React.Dispatch<React.SetStateAction<ExpansionState>>;
  projection?: FinancialProjection;
}

interface NumberInputFieldProps {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}

const NumberInputField: React.FC<NumberInputFieldProps> = ({
  id,
  label,
  hint,
  value,
  min = 0,
  max,
  step = 1,
  unit,
  onChange,
}) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
        {label}
      </label>
      {unit && (
        <span className="font-label text-label-sm text-light-outline">{unit}</span>
      )}
    </div>
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => {
        const parsed = parseFloat(e.target.value);
        if (!Number.isNaN(parsed)) {
          onChange(Math.max(min, parsed));
        }
      }}
      className="w-full text-right rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-1.5 font-body text-body-sm tabular-nums focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
    />
    {hint && <span className="text-[11px] text-light-outline leading-tight">{hint}</span>}
  </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  activeTab,
  onTabChange,
  state,
  setState,
  projection,
}) => {
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const activeProj = useMemo(
    () => projection ?? getFinancialProjection(state),
    [projection, state]
  );
  const { rows, summary } = activeProj;
  const m1 = rows[0];

  const fingerlingPricePerThousand = Number(
    (state.opexConfig.fingerlingPrice * 1000).toFixed(2)
  );
  const staffCount = state.staffCount ?? 3;
  const salaryPerEmployee = state.salaryPerEmployee ?? 2500;
  const payrollTaxPct = state.payrollTaxPct ?? 44;
  const mealAllowancePerEmployee = state.mealAllowancePerEmployee ?? 400;

  const totalSalaries = staffCount * salaryPerEmployee;
  const totalPayrollTaxes = totalSalaries * (payrollTaxPct / 100);
  const totalMeals = staffCount * mealAllowancePerEmployee;
  const totalStaffMonthly = totalSalaries + totalPayrollTaxes + totalMeals;

  const updateFingerlingPerThousand = (perThousand: number) => {
    const cleanPerThousand = Math.max(0, perThousand);
    const unitPrice = Number((cleanPerThousand / 1000).toFixed(6));
    setState((prev) => ({
      ...prev,
      fingerlingPriceConfigured: unitPrice > 0,
      opexConfig: {
        ...prev.opexConfig,
        fingerlingPrice: unitPrice,
      },
    }));
  };

  const updateStaffField = (patch: {
    staffCount?: number;
    salaryPerEmployee?: number;
    payrollTaxPct?: number;
    mealAllowancePerEmployee?: number;
  }) => {
    setState((prev) => {
      const nextCount = patch.staffCount ?? prev.staffCount ?? 3;
      const nextSalary = patch.salaryPerEmployee ?? prev.salaryPerEmployee ?? 2500;
      const nextTax = patch.payrollTaxPct ?? prev.payrollTaxPct ?? 44;
      const nextMeal =
        patch.mealAllowancePerEmployee ?? prev.mealAllowancePerEmployee ?? 400;
      const updatedExpenses = applyStaffConfigToExpenses(
        prev.expenses,
        nextCount,
        nextSalary,
        nextTax,
        nextMeal
      );
      return {
        ...prev,
        staffCount: nextCount,
        salaryPerEmployee: nextSalary,
        payrollTaxPct: nextTax,
        mealAllowancePerEmployee: nextMeal,
        expenses: updatedExpenses,
        opexConfig: deriveOpexConfigFromExpenses(
          updatedExpenses,
          prev.opexConfig.fingerlingPrice
        ),
      };
    });
  };

  const handleReset = () => {
    setState({ ...DEFAULTS_EXPANSION });
    setFeedbackMsg('Configurações restauradas para os parâmetros padrão do AquaScale RAS.');
  };

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activeTab={activeTab}
        onTabChange={onTabChange}
        title="Configurações Gerais e Premissas do Simulador"
        subtitle="Centralize preços de insumos, tanques, energia, equipe e tributos. Todas as telas e projeções recalculam automaticamente."
        topRightContent={
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-sm cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                restart_alt
              </span>
              <span>Restaurar padrões</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('tabela')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                table_chart
              </span>
              <span>Ver Tabela Mensal</span>
            </button>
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

        {/* Faixa de Impacto em Tempo Real */}
        <section
          aria-label="Impacto instantâneo das configurações"
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-gutter-sm"
        >
          {[
            {
              label: 'OPEX Mês 1',
              value: fmtBRL(m1?.totalOpex ?? 0),
              sub: `Energia: ${fmtBRL(m1?.energyCost ?? 0)}`,
              tone: 'text-light-on-surface',
            },
            {
              label: 'Folha & Encargos',
              value: fmtBRL(totalStaffMonthly),
              sub: `${staffCount} func. (${fmtBRL(totalStaffMonthly / Math.max(1, staffCount))}/cada)`,
              tone: 'text-light-on-surface',
            },
            {
              label: 'Alevino (un / tq)',
              value:
                state.fingerlingPriceConfigured && state.opexConfig.fingerlingPrice > 0
                  ? fmtBRL(state.opexConfig.fingerlingPrice)
                  : 'Pendente',
              sub: `${fmtBRL(state.initialFingerlingsPerTank * state.opexConfig.fingerlingPrice)}/tq (${fmtNum(state.initialFingerlingsPerTank)} un)`,
              tone:
                state.fingerlingPriceConfigured && state.opexConfig.fingerlingPrice > 0
                  ? 'text-light-primary'
                  : 'text-warning-amber',
            },
            {
              label: 'Custo Médio / kg',
              value: fmtBRL(summary.avgCostPerKg),
              sub: `Venda: ${fmtBRL(state.fishPrice)}/kg`,
              tone:
                summary.avgCostPerKg < state.fishPrice
                  ? 'text-light-primary'
                  : 'text-coral-alert',
            },
            {
              label: `Break-even (${BREAK_EVEN_LABELS[summary.breakEvenMetrics.selectedDefinition].shortLabel})`,
              value: summary.breakEvenMonth ? `Mês ${summary.breakEvenMonth}` : 'Não atingido',
              sub: `CAPEX total: ${fmtBRL(summary.totalCapex)}`,
              tone: summary.breakEvenMonth ? 'text-light-primary' : 'text-coral-alert',
            },
            {
              label: `Caixa Final M${state.horizon}`,
              value: fmtBRL(summary.finalCashReserve),
              sub: `${summary.finalBuiltTanks} tanques construídos`,
              tone: summary.finalCashReserve >= 0 ? 'text-cash-blue' : 'text-coral-alert',
            },
          ].map((card) => (
            <div
              key={card.label}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-1"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {card.label}
              </span>
              <strong className={`font-headline text-headline-sm tabular-nums ${card.tone}`}>
                {card.value}
              </strong>
              <span className="text-[11px] text-light-outline tabular-nums">{card.sub}</span>
            </div>
          ))}
        </section>

        {/* Grid Principal de Configurações (4 Blocos) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          {/* Bloco 1: Preços de Insumos, Peixe & Alevinos */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  1. Preços de Mercado, Alevinos & Ração
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Valores unitários que determinam receita bruta, custo do milheiro e alimentação.
                </p>
              </div>
              <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
                payments
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <NumberInputField
                id="cfg-fingerling-thousand"
                label="Preço do milheiro de alevino"
                unit="R$ / 1.000 un"
                value={fingerlingPricePerThousand}
                min={0}
                step={10}
                hint={
                  fingerlingPricePerThousand > 0
                    ? `Equivale a ${fmtBRL(fingerlingPricePerThousand / 1000)}/un (${fmtBRL((fingerlingPricePerThousand / 1000) * state.initialFingerlingsPerTank)}/tq)`
                    : 'Atualmente R$ 0,00 (Pendente de definição). Ex.: R$ 250/milheiro.'
                }
                onChange={updateFingerlingPerThousand}
              />

              <NumberInputField
                id="cfg-fish-price"
                label="Preço do kg da tilápia viva"
                unit="R$ / kg"
                value={state.fishPrice}
                min={1}
                step={0.1}
                hint={`Receita por tanque de 5.700 kg: ${fmtBRL(5700 * state.fishPrice)}`}
                onChange={(v) => setState((prev) => ({ ...prev, fishPrice: v }))}
              />

              <NumberInputField
                id="cfg-feed-price"
                label="Preço do kg da ração"
                unit="R$ / kg"
                value={state.feedCost}
                min={0.5}
                step={0.1}
                hint="Usado no cálculo padrão (ou desmarque para usar preço por fase)"
                onChange={(v) => setState((prev) => ({ ...prev, feedCost: v }))}
              />

              <NumberInputField
                id="cfg-fca"
                label="Conversão alimentar (FCA)"
                unit="kg ração / kg ganho"
                value={state.fca}
                min={0.8}
                max={3.0}
                step={0.05}
                hint={`Consumo por ciclo (10g→${state.desiredHarvestWeightG}g): ${fmtNum((5700 - 75) * state.fca, 0)} kg/tq`}
                onChange={(v) => setState((prev) => ({ ...prev, fca: v }))}
              />

              <NumberInputField
                id="cfg-fingerlings-per-tank"
                label="Alevinos por tanque"
                unit="un / tq"
                value={state.initialFingerlingsPerTank}
                min={1000}
                max={20000}
                step={250}
                onChange={(v) =>
                  setState((prev) => ({
                    ...prev,
                    initialFingerlingsPerTank: Math.round(v),
                  }))
                }
              />

              <NumberInputField
                id="cfg-survival"
                label="Sobrevivência do ciclo"
                unit="%"
                value={state.cycleSurvivalPct}
                min={50}
                max={100}
                step={0.5}
                onChange={(v) => {
                  const clamped = Math.min(100, Math.max(50, v));
                  setState((prev) => ({
                    ...prev,
                    cycleSurvivalPct: clamped,
                    monthlySurvivalPct: Number(
                      (
                        Math.pow(clamped / 100, 1 / Math.max(2, prev.growoutMonths)) *
                        100
                      ).toFixed(4)
                    ),
                  }));
                }}
              />
            </div>
          </div>

          {/* Bloco 2: Tanques, Infraestrutura & Energia Elétrica */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  2. Tanques, Capacidade & Energia Elétrica
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  CAPEX por tanque instalado, volume útil e tarifa por kWh.
                </p>
              </div>
              <span className="material-symbols-outlined text-cash-blue" aria-hidden="true">
                bolt
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <NumberInputField
                id="cfg-tank-cost"
                label="Preço por tanque instalado"
                unit="R$ / tanque"
                value={state.tankCost}
                min={1000}
                step={1000}
                hint="CAPEX aplicado a cada novo tanque adquirido a partir do Mês 12"
                onChange={(v) => setState((prev) => ({ ...prev, tankCost: v }))}
              />

              <NumberInputField
                id="cfg-energy-tariff"
                label="Preço do kWh de energia"
                unit="R$ / kWh"
                value={state.energyTariff}
                min={0.1}
                step={0.02}
                hint={`M1: ${fmtNum(m1?.energyKwh ?? 0, 0)} kWh = ${fmtBRL(m1?.energyCost ?? 0)}`}
                onChange={(v) => setState((prev) => ({ ...prev, energyTariff: v }))}
              />

              <NumberInputField
                id="cfg-tank-volume"
                label="Volume útil por tanque"
                unit="m³"
                value={state.tankVolumeM3}
                min={10}
                step={10}
                onChange={(v) => setState((prev) => ({ ...prev, tankVolumeM3: v }))}
              />

              <NumberInputField
                id="cfg-density"
                label="Densidade máxima operacional"
                unit="kg / m³"
                value={state.maxOperationalDensityKgM3}
                min={10}
                max={120}
                step={5}
                hint={`Capacidade teto: ${fmtNum(state.tankVolumeM3 * state.maxOperationalDensityKgM3, 0)} kg/tanque`}
                onChange={(v) =>
                  setState((prev) => ({ ...prev, maxOperationalDensityKgM3: v }))
                }
              />

              <NumberInputField
                id="cfg-initial-tanks"
                label="Tanques iniciais construídos (M1)"
                unit="tanques"
                value={state.initialBuiltTanks}
                min={2}
                max={50}
                step={1}
                onChange={(v) =>
                  setState((prev) => ({ ...prev, initialBuiltTanks: Math.round(v) }))
                }
              />

              <NumberInputField
                id="cfg-max-tanks"
                label="Meta máxima de expansão"
                unit="tanques"
                value={state.maxTanks}
                min={10}
                max={300}
                step={5}
                onChange={(v) =>
                  setState((prev) => ({ ...prev, maxTanks: Math.round(v) }))
                }
              />

              <NumberInputField
                id="cfg-tanks-per-plant"
                label="Tanques por Planta RAS"
                unit="tanques"
                hint={`Gera ${Math.ceil(state.maxTanks / Math.max(1, state.tanksPerPlant ?? 25))} planta(s) RAS independente(s) até ${state.maxTanks} tanques`}
                value={state.tanksPerPlant ?? 25}
                min={5}
                max={100}
                step={5}
                onChange={(v) =>
                  setState((prev) => ({
                    ...prev,
                    tanksPerPlant: Math.max(1, Math.round(v)),
                  }))
                }
              />

              <NumberInputField
                id="cfg-first-cycle-days"
                label="Duração do 1º ciclo (dias)"
                unit="dias"
                hint={`Colheita após ${state.firstCycleDays ?? 150}d (M${Math.ceil((state.firstCycleDays ?? 150) / 30) + 1}) • Realevinagem: Dia ${(state.firstCycleDays ?? 150) + 1}`}
                value={state.firstCycleDays ?? 150}
                min={90}
                max={360}
                step={30}
                onChange={(v) => {
                  const days = Math.max(60, Math.round(v));
                  setState((prev) => ({
                    ...prev,
                    firstCycleDays: days,
                    firstHarvestMonth: Math.ceil(days / 30) + 1,
                    dayExactScheduling: true,
                  }));
                }}
              />

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-light-on-surface">
                  Ciclos seguintes (dias)
                </label>
                <select
                  value={state.growoutDays ?? state.growoutMonths * 30}
                  onChange={(e) => {
                    const days = Math.max(60, parseInt(e.target.value, 10) || 150);
                    setState((prev) => ({
                      ...prev,
                      growoutDays: days,
                      growoutMonths: Math.max(2, Math.ceil(days / 30)),
                      dayExactScheduling: true,
                    }));
                  }}
                  className="w-full h-10 px-3 rounded-sm border border-light-outline bg-light-surface-container-lowest text-body-md text-light-on-surface"
                >
                  <option value={150}>150 dias (5 × 30d)</option>
                  <option value={180}>180 dias (6 × 30d)</option>
                </select>
                <span className="font-body text-body-xs text-light-on-surface-variant">
                  2ª despesca do mesmo tanque no Dia{' '}
                  {(state.firstCycleDays ?? 150) +
                    1 +
                    (state.cycleSanitaryPrepMonths > 0
                      ? state.cycleSanitaryPrepMonths * 30
                      : 0) +
                    (state.growoutDays ?? state.growoutMonths * 30)}{' '}
                  após o início.
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-light-on-surface">
                  Realevinagem após despesca
                </label>
                <select
                  value={state.cycleSanitaryPrepMonths}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      cycleSanitaryPrepMonths: Math.min(
                        3,
                        Math.max(0, parseInt(e.target.value, 10) || 0)
                      ),
                    }))
                  }
                  className="w-full h-10 px-3 rounded-sm border border-light-outline bg-light-surface-container-lowest text-body-md text-light-on-surface"
                >
                  <option value={0}>
                    Dia {(state.firstCycleDays ?? 150) + 1} (1 dia após a despesca)
                  </option>
                  <option value={1}>1 mês (30d) de vazio sanitário</option>
                  <option value={2}>2 meses (60d) de vazio sanitário</option>
                  <option value={3}>3 meses (90d) de vazio sanitário</option>
                </select>
                <span className="font-body text-body-xs text-light-on-surface-variant">
                  {state.dayExactScheduling
                    ? 'Modo exato em dias ativo: realevina no Dia +1 (mês seguinte sem sobreposição).'
                    : 'Modo padrão: realevinagem imediata.'}
                </span>
              </div>

              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="font-label text-label-md text-light-on-surface">
                  Perfil de equipamentos de energia
                </label>
                <select
                  value={state.energyLoadMode ?? 'lean'}
                  onChange={(e) => {
                    const mode = e.target.value as 'lean' | 'full';
                    setState((prev) => ({
                      ...prev,
                      energyLoadMode: mode,
                      equipment: applyEnergyProfileToEquipment(prev.equipment, mode),
                    }));
                  }}
                  className="w-full h-10 px-3 rounded-sm border border-light-outline bg-light-surface-container-lowest text-body-md text-light-on-surface"
                >
                  <option value="lean">
                    Modelo Enxuto (Aeradores + Bombas, Filtros, Biofiltros, UV)
                  </option>
                  <option value="full">
                    Modelo Completo (Todos os 9 equipamentos ativos)
                  </option>
                </select>
                <span className="font-body text-body-xs text-light-on-surface-variant">
                  Equipamentos de planta escalam por planta ativa (ceil(tanques / tanquesPorPlanta)) e seguem a curva de idade/carga orgânica.
                </span>
              </div>
            </div>

            <label className="flex items-start gap-2 pt-2 border-t border-light-outline-variant cursor-pointer text-body-sm">
              <input
                type="checkbox"
                checked={state.scaleSharedEnergyWithOccupancy ?? true}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    scaleSharedEnergyWithOccupancy: e.target.checked,
                  }))
                }
                className="mt-1"
              />
              <span>
                <strong>Escalonar energia compartilhada na rampa (M1–M4):</strong> liga unidades redundantes (bombas, sopradores, biofiltros, filtros, iluminação) proporcionalmente aos tanques povoados até completar os 10 tanques iniciais.
              </span>
            </label>

            <label className="flex items-start gap-2 pt-1 cursor-pointer text-body-sm">
              <input
                type="checkbox"
                checked={state.useAgeBasedTankEnergy ?? true}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    useAgeBasedTankEnergy: e.target.checked,
                  }))
                }
                className="mt-1"
              />
              <span>
                <strong>Modular energia por tanque conforme idade do lote (8h → 12h → 18h → 24h):</strong> reduz horas de aeração nos 3 primeiros meses do ciclo de cada tanque e reinicia para 8h/dia ao repovoar após a despesca.
              </span>
            </label>
          </div>

          {/* Bloco 3: Equipe, Salários & Encargos */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  3. Equipe, Salários & Encargos Trabalhistas
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Atualiza automaticamente Salários, Encargos e Alimentação na Central de Custos.
                </p>
              </div>
              <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
                groups
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <NumberInputField
                id="cfg-staff-count"
                label="Quantidade de funcionários"
                unit="pessoas"
                value={staffCount}
                min={0}
                max={100}
                step={1}
                onChange={(v) => updateStaffField({ staffCount: Math.round(v) })}
              />

              <NumberInputField
                id="cfg-salary"
                label="Salário base por funcionário"
                unit="R$ / mês"
                value={salaryPerEmployee}
                min={0}
                step={100}
                hint={`Total salários: ${fmtBRL(totalSalaries)}/mês`}
                onChange={(v) => updateStaffField({ salaryPerEmployee: v })}
              />

              <NumberInputField
                id="cfg-payroll-tax"
                label="Encargos trabalhistas"
                unit="%"
                value={payrollTaxPct}
                min={0}
                max={120}
                step={1}
                hint={`Total encargos: ${fmtBRL(totalPayrollTaxes)}/mês`}
                onChange={(v) => updateStaffField({ payrollTaxPct: v })}
              />

              <NumberInputField
                id="cfg-meal"
                label="Alimentação por funcionário"
                unit="R$ / mês"
                value={mealAllowancePerEmployee}
                min={0}
                step={50}
                hint={`Total alimentação: ${fmtBRL(totalMeals)}/mês`}
                onChange={(v) => updateStaffField({ mealAllowancePerEmployee: v })}
              />
            </div>

            <div className="rounded-sm bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <span className="text-light-on-surface-variant">Custo mensal consolidado da equipe:</span>
              <strong className="tabular-nums text-light-on-surface">
                {fmtBRL(totalStaffMonthly)}/mês
              </strong>
            </div>
          </div>

          {/* Bloco 4: Aportes, Impostos, Ciclo & Estratégia de Expansão */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  4. Aportes, Tributos, Reserva & Ciclo
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Premissas financeiras, regime tributário e estratégia de crescimento.
                </p>
              </div>
              <span className="material-symbols-outlined text-warning-amber" aria-hidden="true">
                account_balance
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <NumberInputField
                id="cfg-initial-cash"
                label="Fluxo / Saldo inicial de caixa (Mês 1)"
                unit="R$ (Dia 1)"
                value={state.initialCashBalance ?? 0}
                min={0}
                step={10000}
                hint="Capital de giro já disponível no caixa antes das despesas do M1"
                onChange={(v) => setState((prev) => ({ ...prev, initialCashBalance: v }))}
              />

              <NumberInputField
                id="cfg-aporte"
                label="Aporte mensal dos sócios"
                unit="R$ / mês"
                value={state.monthlyAporte}
                min={0}
                step={2500}
                hint="Compõe exclusivamente o caixa (não entra na receita nem no OPEX)"
                onChange={(v) => setState((prev) => ({ ...prev, monthlyAporte: v }))}
              />

              <NumberInputField
                id="cfg-tax-rate"
                label="Alíquota de impostos"
                unit="%"
                value={state.taxConfig.ratePct}
                min={0}
                max={40}
                step={0.1}
                hint={state.taxConfig.regimeName}
                onChange={(v) =>
                  setState((prev) => ({
                    ...prev,
                    taxConfig: { ...prev.taxConfig, ratePct: v },
                  }))
                }
              />

              <NumberInputField
                id="cfg-min-reserve"
                label="Reserva mínima fixa de giro"
                unit="R$"
                value={state.minWorkingCapitalFixed}
                min={0}
                step={5000}
                onChange={(v) =>
                  setState((prev) => ({ ...prev, minWorkingCapitalFixed: v }))
                }
              />

              <NumberInputField
                id="cfg-reserve-months"
                label="Cobertura de giro (meses de OPEX)"
                unit="meses"
                value={state.reserveMonths}
                min={0}
                max={6}
                step={0.5}
                onChange={(v) => setState((prev) => ({ ...prev, reserveMonths: v }))}
              />

              <div className="flex flex-col gap-1">
                <label className="font-label text-label-md text-light-on-surface">
                  Ciclo pós-repovoamento
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant">
                  {([5, 6] as const).map((cm) => (
                    <button
                      key={cm}
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          growoutMonths: cm,
                          monthlySurvivalPct: Number(
                            (
                              Math.pow(
                                Math.max(0.4, prev.cycleSurvivalPct / 100),
                                1 / cm
                              ) * 100
                            ).toFixed(4)
                          ),
                        }))
                      }
                      className={
                        state.growoutMonths === cm
                          ? 'py-1 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer'
                          : 'py-1 rounded-sm text-light-on-surface-variant font-label text-label-sm cursor-pointer'
                      }
                    >
                      {cm} meses
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="cfg-exp-mode" className="font-label text-label-md text-light-on-surface">
                  Modo de expansão (M12+)
                </label>
                <select
                  id="cfg-exp-mode"
                  value={state.expansionScheduleMode}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      expansionScheduleMode: e.target.value as ExpansionScheduleMode,
                    }))
                  }
                  className="rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-1.5 font-body text-body-sm"
                >
                  <option value="planned">Cronograma planejado (M12→195)</option>
                  <option value="cash_constrained">Restrito por caixa (preserva reserva)</option>
                </select>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
