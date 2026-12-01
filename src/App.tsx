import { useEffect, useMemo, useState } from 'react';
import { ActiveTab } from './components/AppHeader';
import { AuditView } from './components/AuditView';
import { BiologicalRampView } from './components/BiologicalRampView';
import { ContinuousProductionView } from './components/ContinuousProductionView';
import { ExpansionSimulatorView } from './components/ExpansionSimulatorView';
import { MonthlyTableView } from './components/MonthlyTableView';
import { ScenarioComparisonView } from './components/ScenarioComparisonView';
import { SettingsView } from './components/SettingsView';
import { getFinancialProjection } from './lib/financialService';
import {
  BiologicalState,
  ComparisonInputs,
  DEFAULTS_BIOLOGICAL,
  DEFAULTS_COMPARISON,
  DEFAULTS_EXPANSION,
  ExpansionState,
} from './lib/simulation';

function getInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'simulador';
  const hash = window.location.hash.replace('#', '');
  if (
    hash === 'tabela' ||
    hash === 'comparativo' ||
    hash === 'rampa' ||
    hash === 'simulador' ||
    hash === 'auditoria' ||
    hash === 'producao' ||
    hash === 'configuracoes'
  ) {
    return hash;
  }
  return 'simulador';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(getInitialTab);
  const [expansionState, setExpansionState] = useState<ExpansionState>(DEFAULTS_EXPANSION);
  const [comparisonInputs, setComparisonInputs] =
    useState<ComparisonInputs>(DEFAULTS_COMPARISON);
  const [bioState, setBioState] = useState<BiologicalState>(DEFAULTS_BIOLOGICAL);

  // Fonte única da verdade para todas as telas e exportações
  const financialProjection = useMemo(
    () => getFinancialProjection(expansionState),
    [expansionState]
  );

  useEffect(() => {
    window.location.hash = activeTab;
  }, [activeTab]);

  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(getInitialTab());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (activeTab === 'tabela') {
    return (
      <MonthlyTableView
        activeTab={activeTab}
        onTabChange={setActiveTab}
        state={expansionState}
        setState={setExpansionState}
        projection={financialProjection}
      />
    );
  }

  if (activeTab === 'producao') {
    return (
      <ContinuousProductionView
        activeTab={activeTab}
        onTabChange={setActiveTab}
        state={expansionState}
        setState={setExpansionState}
        projection={financialProjection}
      />
    );
  }

  if (activeTab === 'comparativo') {
    return (
      <ScenarioComparisonView
        activeTab={activeTab}
        onTabChange={setActiveTab}
        inputs={comparisonInputs}
        setInputs={setComparisonInputs}
        expansionState={expansionState}
        projection={financialProjection}
        onAdoptGrowoutCycle={(months) =>
          setExpansionState((prev) => ({
            ...prev,
            growoutMonths: months,
            monthlySurvivalPct: Number(
              (
                Math.pow(
                  Math.max(0.4, prev.cycleSurvivalPct / 100),
                  1 / Math.max(2, months)
                ) * 100
              ).toFixed(4)
            ),
          }))
        }
      />
    );
  }

  if (activeTab === 'rampa') {
    return (
      <BiologicalRampView
        activeTab={activeTab}
        onTabChange={setActiveTab}
        bioState={bioState}
        setBioState={setBioState}
        expansionState={expansionState}
        projection={financialProjection}
      />
    );
  }

  if (activeTab === 'auditoria') {
    return (
      <AuditView
        activeTab={activeTab}
        onTabChange={setActiveTab}
        state={expansionState}
        projection={financialProjection}
        onSelectMonth={(m) =>
          setExpansionState((prev) => ({
            ...prev,
            selectedMonth: Math.min(Math.max(1, m), prev.horizon),
          }))
        }
      />
    );
  }

  if (activeTab === 'configuracoes') {
    return (
      <SettingsView
        activeTab={activeTab}
        onTabChange={setActiveTab}
        state={expansionState}
        setState={setExpansionState}
        projection={financialProjection}
      />
    );
  }

  return (
    <ExpansionSimulatorView
      activeTab={activeTab}
      onTabChange={setActiveTab}
      state={expansionState}
      setState={setExpansionState}
      projection={financialProjection}
    />
  );
}
