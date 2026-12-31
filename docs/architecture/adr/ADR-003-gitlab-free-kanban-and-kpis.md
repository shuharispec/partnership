---
id: ADR-003
title: "Kanban de 17 Estágios no GitLab Free e Dashboard HTML de KPIs"
status: accepted
date: "2026-12-01"
deciders: ["TechLead", "DeliveryLead"]
supersedes: null
---

# ADR-003: Kanban de 17 Estágios no GitLab Free e Dashboard HTML de KPIs

## Contexto
Para simular um time de engenharia multifuncional real durante o desenvolvimento do **Partnership**, precisamos de:
1. Rastreamento visual contínuo de descoberta, refinamento, prototipação, desenvolvimento, QA e validações por ambiente.
2. Métricas precisas de fluxo (Lead Time, Cycle Time P50/P85, Flow Efficiency, Weekly Throughput, Bottleneck Heatmap, Aging WIP, Bug Ratio e MR Merge Time).
3. Conformidade total com os princípios **Zero-Cost** e **100% FOSS** (sem assinaturas pagas de Jira, Linear ou GitLab Premium/Ultimate Value Stream Analytics).

O GitLab Free oferece 1 Issue Board por projeto com colunas ilimitadas por label, acesso completo à REST API (`resource_label_events`) e CLI nativa (`glab`), mas não possui scoped labels mutuamente exclusivos (`::`), WIP limits nativos nem gráficos embutidos de Cycle Time.

## Decisão
1. **Adotar GitLab Free (`shuharispec/partnership`) com fluxo Kanban contínuo de 17 estágios:** `Open`, 15 colunas explícitas separando filas (`*Backlog`/handoffs) de estágios ativos (`Refin`, `Prototype`, `Development`, `QA`, `StagingValidation`, `PreProdValidation`), e `Closed`, além de labels auxiliares (`Blocked`, `type:*`, `prio:*`, `sp:*`).
2. **Garantir disciplina via Regras de Workspace e CLI `glab`:** Transições mutuamente exclusivas (`--unlabel` + `--label`) e notas de handoff com prefixo de papel (`[PO]`, `[Refin]`, `[Proto]`, `[Dev]`, `[QA]`, `[Release]`), com credenciais apenas no `.env` ignorado pelo Git.
3. **Calcular KPIs de forma determinística via script Python stdlib (`kanban_kpi.py`):** Consulta `issues`, `resource_label_events` e `merge_requests` via `glab api` e gera um dashboard HTML autocontido (`reports/partnership-kpi.html`) com gráficos SVG inline.

## Alternativas Consideradas
1. **Jira Cloud / Linear / GitLab Ultimate:** Recursos nativos de analytics, porém exigem licenças pagas ou fragmentam código e gestão.
2. **GitLab Free + `glab` + Engine HTML Python stdlib (Escolhida):** Custo `\$0`, visualizável offline e integrado ao repositório.

## Consequências
- **Positivas:** Custo `\$0` com visibilidade de fluxo de nível corporativo; dashboard offline sem CDNs externas; setup reproduzível via `bootstrap_board.py`.
- **Trade-offs / Riscos:** Transições via CLI exigem parear `--unlabel` e `--label`; WIP limits são monitorados via regras e KPI em vez de bloqueio duro na UI do GitLab Free.
- **Tópicos Impactados:** `docs/architecture/09-cicd-and-engineering-tools.md`, `docs/architecture/11-finops-and-licensing.md`
