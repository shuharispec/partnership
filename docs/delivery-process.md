# Delivery Process, Kanban Workflow & Engineering KPIs

> **Parent:** [docs/architecture/architecture.md](./architecture/architecture.md) · **Related:** [ADR-003](./architecture/adr/ADR-003-gitlab-free-kanban-and-kpis.md) · [ADR-004](./architecture/adr/ADR-004-environments-and-promotion-strategy.md) · [08-environments-and-deploy.md](./architecture/08-environments-and-deploy.md) · [09-cicd-and-engineering-tools.md](./architecture/09-cicd-and-engineering-tools.md) · [01-stack-and-conventions.md](./architecture/01-stack-and-conventions.md)

This document defines the management toolchain, continuous Kanban workflow, simulated cross-functional team roles, and engineering KPIs used to plan, build, verify, and deliver **Partnership** with real-team process discipline at **$0 infrastructure cost**.

---

## 1. Management & Automation Toolchain Architecture

```mermaid
flowchart TB
    subgraph Gov ["1. Process Governance & AI Orchestration"]
        AG["AG Kit / Antigravity"] --- RULE["Workspace Rule (.agents/rules/gitlab-kanban.md)<br/>+ Persistent Memory"]
    end
    subgraph Auto ["2. Native CLI & Local Automation ($0)"]
        CLI["glab CLI + .env (gitignored)"] --- PY["bootstrap_board.py & kanban_kpi.py<br/>(Python 3 stdlib only)"]
    end
    subgraph Mgmt ["3. Visual Flow & Tracking (GitLab Free)"]
        BOARD["GitLab Issue Board<br/>wladimir_l_com/partnership (17 Stages)"] --- TMPL["Issue Templates + Branches & MRs"]
    end
    subgraph Obs ["4. Flow Observability"]
        DASH["Standalone HTML KPI Dashboard<br/>(reports/kanban-kpi.html · Inline SVG)"]
    end

    Gov --> Auto
    Auto <--> Mgmt
    Auto --> Obs
```

| Layer | Tool / Artifact | Purpose | Cost / License |
| :--- | :--- | :--- | :--- |
| **Visual Board & Issues** | GitLab Free (`wladimir_l_com/partnership`, ID `89630503`) | Single Issue Board with 15 custom label columns between `Open` and `Closed` | Free Tier |
| **CLI Integration** | Native `glab` CLI + `.env` | Atomic label swaps, issue creation/notes, and REST API queries (`resource_label_events`, `merge_requests`) | MIT (OSS) |
| **Board Bootstrap & KPIs** | `bootstrap_board.py` & `kanban_kpi.py` (Python 3 stdlib) | Idempotent board setup + deterministic KPI extraction & standalone HTML rendering | Zero external deps |
| **Process Enforcement** | `.agents/rules/gitlab-kanban.md` + Issue Templates | Always-on workflow guardrails, role handoffs, and DoR/DoD checklists | Local Markdown |

---

## 2. Continuous Kanban Flow (17 Stages)

The workflow separates **Queue (`*Backlog` / handoff)** columns from **Active** columns across three value-stream zones — enabling accurate **Flow Efficiency** and **stage-level bottleneck** detection.

```mermaid
flowchart LR
    subgraph Upstream ["Upstream (Discovery)"]
        O["Open"] --> RB["RefinBacklog"] --> R["Refin"] --> PB["ProtBacklog"] --> P["Prototype"]
    end
    subgraph Downstream ["Downstream (Delivery)"]
        P --> DB["DevBacklog"] --> D["Development"] --> QB["QABacklog"] --> Q["QA"] --> DN["Done"]
    end
    subgraph Release ["Release Pipeline"]
        DN --> SB["StagingBacklog"] --> SV["StagingValidation"] --> SVD["StagingValidated"]
        SVD --> PPB["PreProdBacklog"] --> PPV["PreProdValidation"] --> PPVD["PreProdValidated"] --> C["Closed"]
    end
```

### Stage Specification

| # | Column / Label | Stream | Classification | Purpose |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `Open` *(built-in)* | Upstream | Queue | Raw idea / brainstorm capture |
| 2 | `RefinBacklog` | Upstream | Queue | Prioritized stories waiting for refinement |
| 3 | `Refin` | Upstream | **Active** | Requirements analysis, acceptance criteria & scope lock |
| 4 | `ProtBacklog` | Upstream | Queue | Refined stories waiting for UX/API prototyping |
| 5 | `Prototype` | Upstream | **Active** | Interactive prototype or technical spike validation |
| 6 | `DevBacklog` | Downstream | Queue | Ready for implementation (meets Definition of Ready) |
| 7 | `Development` | Downstream | **Active** | Feature/fix implementation on dedicated branch + MR |
| 8 | `QABacklog` | Downstream | Queue | Implemented & awaiting test execution |
| 9 | `QA` | Downstream | **Active** | Automated/manual verification and defect fixes |
| 10 | `Done` | Downstream | Queue / Handoff | Dev + QA completed; ready for release pipeline |
| 11 | `StagingBacklog` | Release | Queue | Queued for Staging deployment & validation |
| 12 | `StagingValidation` | Release | **Active** | Validation in Staging environment |
| 13 | `StagingValidated` | Release | Queue / Handoff | Approved in Staging |
| 14 | `PreProdBacklog` | Release | Queue | Queued for PreProd deployment & validation |
| 15 | `PreProdValidation` | Release | **Active** | Final pre-production verification |
| 16 | `PreProdValidated` | Release | Queue / Handoff | Approved for Production release |
| 17 | `Closed` *(built-in)* | Release | **Completed** | Delivered to Production and closed |

### Auxiliary Labels (Non-Column, Kept Across Transitions)
- **Impediment:** `Blocked` — toggled when an external blocker pauses active work (counted separately in Flow Efficiency).
- **Work Item Type (required):** `type:feature`, `type:bug`, `type:chore`, `type:docs`.
- **Priority (required):** `prio:high`, `prio:medium`, `prio:low`.

> **GitLab Free Transition Rule:** Because GitLab Free does not auto-replace labels via CLI, every stage move MUST execute atomically with `--unlabel "<previous>" --label "<next>"` so dwell-time timestamps remain clean.

---

## 3. Simulated Cross-Functional Team & Handoffs

To simulate a real product engineering team, every stage transition logs a concise handoff note on the GitLab issue using explicit role prefixes:

| Role Prefix | Stages Owned | Key Responsibilities |
| :--- | :--- | :--- |
| **`[PO]`** | `Open` → `RefinBacklog` | Captures user value, sets `type:*` and `prio:*` labels, prioritizes backlog |
| **`[Refin]`** | `Refin` → `ProtBacklog` / `DevBacklog` | Locks Acceptance Criteria, edge cases, and dependencies (**Definition of Ready**) |
| **`[Proto]`** | `Prototype` → `DevBacklog` | Validates UX/UI or architectural spike before coding |
| **`[Dev]`** | `Development` → `QABacklog` | Creates branch (`feature/<id>-<slug>`) from clean `main`, verifies in `Local` (`/dev check`), runs `/refin sync <id>`, opens MR with `Refs #<id>` (never `Closes #<id>`), integrates into **`dev`** (triggering `deploy:dev`) while **keeping `feature/*` alive** |
| **`[QA]`** | `QABacklog` → `QA` → `Done` | Validates in `Dev` (`/qa start` / `/qa finish` / `/qa reject`), verifies Acceptance Criteria; pre-release bugs branch off `feature/<id>` and close directly on retest |
| **`[Release]`** | `Done` → `Staging*` → `PreProd*` → `Closed` | Selectively merges `Done` branches into **`main`** (`/release staging <ids>` -> auto `deploy:staging` + sync `main -> dev`), cuts SemVer tags (`vX.Y.Z-rc.N`, `vX.Y.Z`), and handles emergency `hotfix/*` back-merges |

### Definition of Ready (Entry to `DevBacklog`)
- Clear goal / user story and testable Acceptance Criteria.
- `type:*` and `prio:*` labels assigned.
- Prototype or technical design validated (when applicable) and dependencies known.

### Definition of Done (Entry to `Done`)
- Code implemented on a dedicated branch and linked to the issue (`Refs #<id>`).
- Living Feature Spec synced on the same delivery branch (`docs/features/` via `/refin sync <id>`) and transient `docs/specs/issue-<id>.md` removed.
- Automated tests passing without regressions.
- QA verification completed in `Dev` and documented in an issue note.

---

## 3.1 Git-Driven Branch-Prefix Lifecycle (`KANBAN_PROFILE=app`)

All 17 stages — including **Upstream (`Refin` & `Prototype`)** — are synchronized automatically by `.gitlab-ci.yml` + `.gitlab/kanban-sync.yml` (`scripts/ci/sync_kanban.py`, `KANBAN_PROFILE=app`, `KANBAN_DEV_BRANCH=dev`) using Feature-Branch Promotion:

| Git Event | Expected Artifact / Branch Lifecycle | Automated Board Move |
| :--- | :--- | :--- |
| Push `refin/<id>-<slug>` | Transient delta spec `docs/specs/issue-<id>.md` (never mutates `docs/features/`) | → `Refin` |
| Merge `refin/<id>-<slug>` → `main` *(+ sync `dev`)* | Approved transient delta spec (`needs-prototype: true` → `ProtBacklog`); branch deleted | → `ProtBacklog` or `DevBacklog` |
| Push `proto/<id>-<slug>` | `docs/prototypes/issue-<id>/` | → `Prototype` |
| Merge `proto/<id>-<slug>` → `main` *(+ sync `dev`)* | Approved prototype; branch deleted | → `DevBacklog` |
| Push `feature\|fix\|chore\|hotfix/<id>-<slug>` | `src/`, `tests/` & Living Feature Spec `docs/features/` (synced during `/dev finish` via `/refin sync <id>`, conditional for `fix/*`/`hotfix/*`) | → `Development` |
| Merge `feature\|fix\|chore/*` → **`dev`** (`deploy:dev`) | Integrated & deployed to `Dev` for QA; **keep `feature/*` branch alive** (`Refs #<bug>` also re-queues pre-release bugs) | → `QABacklog` |
| Selective merge `feature\|fix\|chore/*` → **`main`** (`deploy:staging`) | Only approved `Done` branches promoted via `/release staging <ids>`; **delete branch** + sync `main -> dev` | `Done` → `StagingBacklog` |
| Push tag `vX.Y.Z-rc.N` (`deploy:preprod`) | Release Candidate (also supports `hotfix/<id>` express patch RC) | `StagingValidated` → `PreProdBacklog` |
| Push tag `vX.Y.Z` (`deploy:prod`) | Final Production Release (hotfix requires mandatory back-merge into `main` & `dev`) | `PreProdValidated` → `Closed` |

> **Setup Note:** Add a masked GitLab CI/CD variable `KANBAN_BOT_TOKEN` (Project/Personal Access Token with `api` scope) under **Settings → CI/CD → Variables**, and enable local commit checks with `git config core.hooksPath .githooks`.

---

## 4. Engineering KPIs & Standalone Dashboard

Metrics are extracted directly from GitLab REST API (`issues`, `resource_label_events`, and `merge_requests`) and rendered into a self-contained HTML report (`reports/kanban-kpi.html`) with inline SVG charts — no external server or paid analytics tier required.

| KPI | Formula / Definition | What It Signals |
| :--- | :--- | :--- |
| **System Lead Time (P50 / P85)** | `closed_at - created_at` | Total customer wait time from idea to production |
| **Discovery Time (P50)** | First `RefinBacklog` → First `DevBacklog` | Upstream refinement & prototyping speed |
| **Delivery Cycle Time (P50 / P85)** | First `Development` → First `Done` (fallback `closed_at`) | Engineering & QA predictability baseline |
| **Release Time (P50)** | First `Done` → `closed_at` | Deployment & environment validation friction |
| **Flow Efficiency (%)** | `Active Time ÷ (Active + Queue + Blocked) × 100` | Ratio of value-adding work vs. waiting in `*Backlog` queues |
| **Weekly Throughput** | Closed issues per ISO week (stacked by `type:*`) | Delivery cadence and capacity stability |
| **Stage Bottleneck Heatmap** | Mean & median dwell hours across all 15 label stages | Pinpoints exact queue or active bottlenecks |
| **Active WIP & Aging WIP** | Open items in active stages; flagged if `age > P85 Cycle Time` | Early warning for stalled or overloaded work |
| **Bug / Rework Ratio (%)** | Closed `type:bug ÷ Total closed × 100` | Quality trend and defect overhead |
| **MR Merge Time (P50)** | `merged_at - created_at` for merged MRs | Code review responsiveness |

### Operating Commands

```powershell
# Idempotently create/verify all 23 labels and 15 board columns
python .agents/skills/gitlab-issues/scripts/bootstrap_board.py

# Refresh standalone HTML KPI dashboard from live GitLab API
python .agents/skills/gitlab-issues/scripts/kanban_kpi.py --output reports/kanban-kpi.html
```
