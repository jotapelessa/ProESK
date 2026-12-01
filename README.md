# AquaScale RAS — Simulador Financeiro e Produtivo de Piscicultura em RAS

Simulador completo para planejamento produtivo, energético, operacional e financeiro (72 meses) de piscicultura superintensiva de tilápia em Sistema de Recirculação Aquícola (**RAS**), com arquitetura de fonte única de verdade (`financialService.ts`) e auditoria matemática integrada.

---

## Principais Funcionalidades

- **Motor Biológico e de Massa (`src/lib/simulation.ts`)**
  - Controle de coortes por tanque (`T01` a `T195`), povoamento escalonado inicial, ciclos de `5` ou `6` meses, sobrevivência, conversão alimentar (`FCA` / `feeding_rate`) e conservação estrita de biomassa.
  - Reposição automática com respeito a vazio sanitário, capacidade operacional por tanque (`50 kg/m³ × 150 m³ = 7.500 kg/tq`) e registro de despesca apenas ao atingir idade e peso comercial.
- **Energia Multi-Planta e Curva por Idade/Carga Orgânica**
  - Suporte a múltiplas plantas RAS independentes (`tanksPerPlant`, padrão `25 tanques/planta`), multiplicando equipamentos de planta (`shared`) conforme a expansão física.
  - Modulação de horas/dia conforme idade do lote e carga orgânica (`8h → 12h → 18h → 24h`) com reinício automático para `8h/dia` ao repovoar após despesca.
  - Alternância entre **Modelo Enxuto** (5 equipamentos essenciais ativos por padrão) e **Modelo Completo** (9 equipamentos), além de controle individual na aba de Energia.
- **Contabilidade Completa: Competência (DRE) × Caixa (DFC)**
  - Separação rigorosa entre Receita Bruta (apenas despesca + outras receitas), `OPEX` (Fixo + Variável), Tributos (`gross_revenue` ou `operating_profit`), Aportes de Sócios e `CAPEX` (tanques e investimentos extras).
  - Caixa inicial configurável (`initialCashBalance`), prazos de recebimento/pagamento e reconciliação de Contas a Receber / Pagar.
  - Cálculo das **6 definições de Break-Even** e `ROI (%)`.
- **Telas e Exportações (`financialService.ts` + `export.ts`)**
  - **Simulador de Expansão**, **Tabela Mensal** (Financeira 20 col., Operacional e Auditoria 22 col. com tooltips), **Produção Contínua**, **Comparativo de Cenários** (5m vs. 6m, Fábrica de Ração, Solar), **Rampa Biológica**, **Auditoria da Simulação** e **Configurações** (alevinos, tanque, kWh, ração, venda, equipe/encargos, planta RAS e caixa inicial).
  - Exportação auditável em **JSON**, **CSV** e **XML**.

---

## Estrutura do Projeto

```text
src/
├── App.tsx                                # Orquestração de estado e navegação entre abas
├── components/
│   ├── AppHeader.tsx                      # Navegação principal e exportações
│   ├── ExpansionSimulatorView.tsx         # Simulador de Expansão (KPIs, gráficos e inspeção mensal)
│   ├── MonthlyTableView.tsx               # Tabela mensal autoajustável com tooltips explicativos
│   ├── ContinuousProductionView.tsx       # Produção contínua, regime estabilizado e mapa por tanque
│   ├── ScenarioComparisonView.tsx         # Comparativo de cenários e ciclos (5m vs 6m)
│   ├── BiologicalRampView.tsx             # Controle de rampa biológica e estoque de ração
│   ├── AuditView.tsx                      # Painéis de auditoria A–I e memória de cálculo
│   └── SettingsView.tsx                   # Configurações globais de produção, custos, RH e planta RAS
└── lib/
    ├── types.ts                           # Contratos TypeScript (ExpansionState, SimRow, etc.)
    ├── simulation.ts                      # Motor biológico, energético, OPEX, DRE/DFC e expansão
    ├── financialService.ts                # Fonte única de verdade para todas as telas e exportações
    ├── export.ts                          # Geradores CSV, JSON e XML
    ├── format.ts                          # Formatadores BRL, numéricos e percentuais
    └── __tests__/simulation.test.ts       # Suíte com 55 testes automatizados de integridade
```

---

## Como Executar Localmente

**Pré-requisitos:** Node.js (v20+)

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
3. Execute a suíte de testes, verificação de tipos e build de produção:
   ```bash
   npm test
   npm run lint
   npm run build
   ```

## Stack Tecnológica

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Build & Testes:** Vite 8, `tsx --test` (`node:test`)
