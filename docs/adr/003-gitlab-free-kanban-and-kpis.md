# ADR-003: GitLab Free 17-Stage Kanban & Standalone HTML KPI Dashboard

## Status
Accepted

## Context
To simulate a real cross-functional engineering team while developing **Partnership**, we need:
1. Continuous visual tracking of planning, refinement, prototyping, development, QA, and environment validation activities.
2. Accurate flow metrics (Lead Time, Cycle Time P50/P85, Flow Efficiency, Weekly Throughput, Bottleneck Heatmap, Aging WIP, Bug Ratio, and MR Merge Time).
3. Full compliance with Partnership's **Zero-Cost** and **100% FOSS** principles (no paid Jira, Linear, or GitLab Premium/Ultimate Value Stream Analytics subscriptions).

GitLab Free provides **1 Issue Board per project** with **unlimited label-based columns**, full REST API access to `resource_label_events` (exact timestamps for every label add/remove), and native CLI access via `glab`. However, GitLab Free lacks scoped mutual-exclusion labels (`::`), native WIP limits, and built-in Cycle Time charts.

## Decision
1. **Adopt GitLab Free (`wladimir_l_com/partnership`) with a 17-stage Continuous Kanban flow:** `Open`, 15 explicit label columns separating queues (`*Backlog` / handoff) from active stages (`Refin`, `Prototype`, `Development`, `QA`, `StagingValidation`, `PreProdValidation`), and `Closed`, plus auxiliary KPI labels (`Blocked`, `type:*`, `prio:*`).
2. **Enforce process discipline via Workspace Rules & Native `glab` CLI:** Mutually exclusive stage transitions (`--unlabel` + `--label`) and role-prefixed handoff notes (`[PO]`, `[Refin]`, `[Proto]`, `[Dev]`, `[QA]`, `[Release]`) are enforced automatically, with credentials stored in gitignored `.env`.
3. **Compute KPIs deterministically via a zero-dependency Python stdlib script (`kanban_kpi.py`):** Queries GitLab `issues`, `resource_label_events`, and `merge_requests` via `glab api` and generates a single self-contained HTML dashboard (`reports/kanban-kpi.html`) using inline SVG charts.

## Consequences

### Positive
- **$0 cost** with enterprise-grade flow visibility (Cycle Time P50/P85 scatterplot, true Flow Efficiency from explicit Queue vs. Active stages, and per-stage Bottleneck Heatmap).
- Works completely offline for viewing (`reports/kanban-kpi.html` has zero external CDN dependencies) and includes `--mock` mode + automated unit tests.
- Reproducible board setup via idempotent `bootstrap_board.py`.

### Negative / Trade-offs
- CLI label transitions must always pair `--unlabel` and `--label` to prevent duplicate stage labels on GitLab Free.
- WIP limits are enforced by agent rules and highlighted in the KPI dashboard rather than hard-locked in the GitLab Free UI.
- Metrics reflect only what is tracked on the board, requiring consistent habit/rule adherence.
