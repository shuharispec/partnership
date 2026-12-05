# Partnership — B2B Partner Management & Onboarding Platform

> **100% Free and Open-Source Software (FOSS)** full-stack reference project built with **.NET 8**, **PostgreSQL 16**, **Angular 19**, **Tailwind CSS 3.4**, **Playwright**, and **GitLab CI/CD**.

---

## Portfolio & Live Artifacts

| Artifact | Link | Description |
| :--- | :--- | :--- |
| **Live Portal (GitLab Pages)** | [wladimir_l_com.gitlab.io/partnership](https://wladimir_l_com.gitlab.io/partnership/) | Angular 19 SPA & Design System Showcase (`/design-system`) |
| **Kanban Board (17 Stages)** | [GitLab Issue Board](https://gitlab.com/wladimir_l_com/partnership/-/boards) | End-to-end delivery flow from `Open` → `Refin` → `Dev` → `QA` → `Prod` |
| **System Architecture** | [architecture.md](./architecture.md) | Clean Architecture, Tactical DDD, CQRS-lite, and container topology |
| **Engineering Roadmap** | [PLAN.md](./PLAN.md) | Incremental 5-phase delivery plan |
| **Design System Spec** | [DESIGN.md](./DESIGN.md) | Machine-readable YAML tokens + *Partnership Ledger* visual language |
| **UI Component Catalog** | [COMPONENTS.md](./src/frontend/COMPONENTS.md) | Reusable `ui-*` primitives and wave expansion roadmap |
| **ADRs & Issue Specs** | [docs/adr/](./docs/adr/README.md) · [docs/specs/](./docs/specs/) | Architecture Decision Records and per-issue technical specifications |
| **Delivery & Management** | [delivery-process.md](./docs/delivery-process.md) · [management.md](./docs/management.md) | Branching, automated Kanban sync, and KPI tracking |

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
