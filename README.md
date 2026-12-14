# Partnership — B2B Partner Management & Onboarding Platform

> **100% Free and Open-Source Software (FOSS)** full-stack reference project built with **.NET 8**, **PostgreSQL 16**, **Angular 19**, **Tailwind CSS 3.4**, **Playwright**, and **GitLab CI/CD**.

---

## Portfolio & Live Artifacts

| Artifact | Link | Description |
| :--- | :--- | :--- |
| **Partnership KPIs (Live)** | [partnership-997313.gitlab.io](https://partnership-997313.gitlab.io/) | Executive Delivery KPIs, Historical View, Daily Throughput, Roadmap & Audit Database |
| **Kanban Board (17 Stages)** | [GitLab Issue Board](https://gitlab.com/wladimir_l_com/partnership/-/boards) | End-to-end delivery flow from `Open` → `Refin` → `Dev` → `QA` → `Prod` |
| **System Architecture** | [architecture.md](./architecture.md) | Clean Architecture, Tactical DDD, CQRS-lite, and container topology |
| **Engineering Roadmap** | [PLAN.md](./PLAN.md) | Incremental 5-phase delivery plan |
| **Design System Spec** | [DESIGN.md](./DESIGN.md) | Machine-readable YAML tokens + *Partnership Ledger* visual language |
| **UI Component Catalog** | [COMPONENTS.md](./src/frontend/COMPONENTS.md) | Reusable `ui-*` primitives and wave expansion roadmap |
| **ADRs & Issue Specs** | [docs/adr/](./docs/adr/README.md) · [docs/specs/](./docs/specs/) | Architecture Decision Records and per-issue technical specifications |
| **Delivery & Management** | [delivery-process.md](./docs/delivery-process.md) · [management.md](./docs/management.md) | Branching, automated Kanban sync, and KPI tracking |

---

<!-- KPI-DASHBOARD:START -->
## 📊 Partnership KPIs — Capacidade de Entrega

> **[📊 Abrir Dashboard Interativo Completo (KPIs · Roadmap · Base de Dados)](https://partnership-997313.gitlab.io/)**

Base: **10 dias com workload** (3.77 dias eq. 8h) · Início: **02/12/2026** · Atualizado em `2026-12-14 14:32 UTC`

| # | Indicador | Total / Destaque | Ritmo Real (`/ dia ativo`) | Capacidade 8h (`/ dia útil`) |
| :-: | :--- | :---: | :---: | :---: |
| 1 | **Lead Time** *(Média / US)* | **51.2m** | P50: 31.8m | P85: 86m |
| 2 | **US Entregues** | **38** | 3.8 / dia | 10.1 / dia 8h |
| 3 | **Story Points (SP)** | **213 SP** | 21.3 SP / dia | 56.4 SP / dia 8h |
| 4 | **BR + Telas + Tabelas + Testes** | **375** *(119 BR · 40 Telas · 24 Tab · 192 Testes)* | 37.5 itens / dia | 99.3 itens / dia 8h |
| 5 | **Tokens** | **367.52M** | 36.75M / dia | 97.36M / dia 8h |
| 6 | **Custo Tokens** | **R$ 37.75** | R$ 3.77 / dia | R$ 10.00 / dia 8h |
| 7 | **Total Hours (Esforço)** | **30.20h** | 3.02h / dia | 8.00h / dia |
| 8 | **Total Bugs (Fechados)** | **5** | 0.50 / dia | 1.32 / dia 8h |
<!-- KPI-DASHBOARD:END -->

---

<!-- PUBLIC-URLS:START -->
## 🌐 Ambientes Públicos (HTTPS)

> Atualizado automaticamente por `scripts/deploy/env_up.py` (`--public` / `down`).

| Ambiente | Status | URL Pública (HTTPS) | Modo | Atualizado em (UTC) |
| :--- | :---: | :--- | :---: | :---: |
| `dev` | Online | [https://ireland-hats-cycle-pdt.trycloudflare.com](https://ireland-hats-cycle-pdt.trycloudflare.com) | Quick Tunnel | `2026-12-14 19:43 UTC` |
| `staging` | Online | [https://listprice-quiz-logs-electro.trycloudflare.com](https://listprice-quiz-logs-electro.trycloudflare.com) | Quick Tunnel | `2026-12-14 20:55 UTC` |
| `preprod` | Offline | `-` | - | `-` |
| `prod` | Offline | `-` | - | `-` |
<!-- PUBLIC-URLS:END -->

---

## Tech Stack (100% FOSS)

- **Backend:** `.NET 8` (`ASP.NET Core Web API`), Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api`), `EF Core + Npgsql` (writes), `Dapper` (reads), `FluentValidation`, `ASP.NET Core Identity + JWT Bearer`, `xUnit` + `Shouldly` + `NSubstitute`.
- **Database:** `PostgreSQL 16` (`postgres:16-alpine`).
- **Frontend:** `Angular 19.2` (Standalone Components, Signals, `@if`/`@for`), `Tailwind CSS 3.4`, `Vitest`, `Playwright` E2E.
- **DevOps & Governance:** Multi-stage `Docker` images, `GitLab CI/CD` (build, test, E2E, license compliance gate, multi-environment promotion, GitLab Pages).

---

## Quick Start (Local)

```bash
# 1. Start PostgreSQL & API
cp .env.example .env
docker compose up -d

# 2. Start Angular SPA (with API proxy)
cd src/frontend
npm ci
npm start
# Open http://localhost:4200 (or http://localhost:4200/design-system)
```

---

## Repository Structure

```text
├── architecture.md          # System blueprint & container topology
├── DESIGN.md                # Design System tokens & rationale
├── PLAN.md                  # 5-phase engineering roadmap
├── docs/
│   ├── adr/                 # Architecture Decision Records (001–005)
│   ├── specs/               # Technical specs per GitLab issue
│   ├── delivery-process.md  # GitLab Free 17-stage Kanban workflow
│   └── management.md        # KPIs & governance
├── src/
│   ├── Partnership.Domain/
│   ├── Partnership.Application/
│   ├── Partnership.Infrastructure/
│   ├── Partnership.Api/
│   └── frontend/            # Angular 19 SPA + Design System
└── tests/
    └── Partnership.UnitTests/
```
