import React from 'react';

export type ActiveTab =
  | 'simulador'
  | 'tabela'
  | 'producao'
  | 'comparativo'
  | 'rampa'
  | 'auditoria'
  | 'configuracoes';

interface AppHeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  title: string;
  subtitle: string;
  topRightContent: React.ReactNode;
  subBarRightContent?: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: string }> = [
  { id: 'simulador', label: 'Simulador', icon: 'monitoring' },
  { id: 'tabela', label: 'Tabela Mensal', icon: 'table_chart' },
  { id: 'producao', label: 'Produção Contínua', icon: 'autorenew' },
  { id: 'comparativo', label: 'Comparativo', icon: 'compare_arrows' },
  { id: 'rampa', label: 'Rampa Biológica', icon: 'biotech' },
  { id: 'auditoria', label: 'Auditoria', icon: 'fact_check' },
  { id: 'configuracoes', label: 'Configurações', icon: 'settings' },
];

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeTab,
  onTabChange,
  title,
  subtitle,
  topRightContent,
  subBarRightContent,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-screen-2xl mx-auto px-gutter-lg lg:px-page-margin">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md py-gutter-md border-b border-light-outline-variant">
          <div className="flex items-center gap-gutter-md">
            <div className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                water_ec
              </span>
            </div>
            <div>
              <h1 className="font-headline text-headline-md text-light-on-surface leading-tight">
                {title}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {topRightContent}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-md py-gutter-sm">
          <nav aria-label="Módulos AquaScale" className="flex items-center gap-gutter-xs overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={
                    isActive
                      ? 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                      : 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary'
                  }
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {subBarRightContent && (
            <div className="flex flex-wrap items-center gap-gutter-md">
              {subBarRightContent}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
