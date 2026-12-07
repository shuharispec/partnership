# Spec — Issue #28: Dashboard / Cap Table

## 1. Visão Geral
Tela inicial (`/dashboard`) do MVP de Partnership, consolidando a composição societária atual (**Cap Table**) através de KPIs, gráfico de distribuição em SVG/CSS (`ui-donut-chart`) e tabela de sócios (`ui-table`).

**Abordagem:** **UI-First (`Prototype`)** — implementar primeiro a interface completa com dados mockados no Angular para validar layout, estados e contratos antes de construir a API `.NET`.

---

## 2. Contrato de Dados (Frontend → API)

```typescript
export interface CapTableSummary {
  totalAuthorized: number;
  inTreasury: number;
  distributed: number;
  entries: CapTableEntry[];
}

export interface CapTableEntry {
  partnerId: string;
  partnerName: string;
  partnerType: 'Ativo' | 'Eletivo';
  quotas: number;
  percentage: number;
  status: 'Active' | 'Pending';
}
```

### Regras de Cálculo
* `inTreasury = totalAuthorized - distributed`
* `percentage = (quotas / totalAuthorized) * 100` (arredondado para 2 casas decimais)

---

## 3. Protótipo em Simplex DSL (`/dashboard`)

```simplex
Screen DashboardCapTable (/dashboard) {
  Layout: AppShell(sidebar: active="Dashboard", topbar: title="Dashboard / Cap Table")

  Row(gap=md, cols=3) {
    UiCard(title="Total Autorizado") { Metric("100.000", subtitle="Cotas emitidas") }
    UiCard(title="Em Tesouraria")    { Metric("35.000",  subtitle="35% disponível") }
    UiCard(title="Distribuídas")     { Metric("65.000",  subtitle="65% alocado") }
  }

  Row(gap=md, cols=[5, 7]) {
    UiCard(title="Distribuição Societária") {
      UiDonutChart(
        segments=["Tesouraria (35%)", "Sócios Ativos (45%)", "Sócios Eletivos (20%)"],
        legend="right"
      )
    }
    UiCard(title="Cap Table — Sócios") {
      Toolbar {
        UiInput(placeholder="Buscar sócio...", icon="search")
      }
      UiTable(
        columns=["Sócio", "Tipo", "Cotas", "% Part.", "Status"],
        sortable=["Cotas", "% Part."],
        rows=capTableEntries
      )
    }
  }
}
```

---

## 4. Componentes e Estrutura de UI (`/dashboard`)

1. **KPIs (3 `ui-card`):**
   - `Total Autorizado` (cotas)
   - `Em Tesouraria` (cotas + % disponível)
   - `Distribuídas` (cotas + % alocado)
2. **Gráfico de Distribuição (`ui-donut-chart`):**
   - SVG puro (`stroke-dasharray`) + legenda lateral usando tokens do `DESIGN.md`.
   - Exibe divisão entre **Tesouraria** e **Sócios** (ou Top Sócios + Outros + Tesouraria).
3. **Tabela de Acionistas (`ui-table`):**
   - Colunas: `Sócio`, `Tipo` (`Ativo` / `Eletivo`), `Cotas`, `% Participação`, `Status` (badge).
   - Busca por nome e ordenação por `Cotas`.

---

## 4. Estados da UI
* **Loading:** Skeleton/spinner nos KPIs, gráfico e tabela.
* **Empty:** Mensagem amigável caso não haja sócios distribuídos (100% em tesouraria).
* **Populated:** Dados mockados realistas (ex: 100.000 cotas autorizadas, 4–5 sócios + saldo em tesouraria).

---

## 5. Critérios de Aceite (E2E / Prototype)
* Rota `/dashboard` acessível e integrada ao menu lateral.
* KPIs, gráfico SVG e tabela renderizam corretamente com dados mockados.
* Busca na tabela filtra sócios por nome em tempo real.
