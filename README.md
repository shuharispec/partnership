# Partnership — B2B Partner Management & Onboarding Platform

> **Built with [ShuhariSpec](https://shuharispec.com)** — 100% Free and Open-Source Software (FOSS) full-stack reference application built with **.NET 8**, **PostgreSQL 16**, **Angular 19**, **Tailwind CSS 3.4**, **Playwright**, and **GitLab CI/CD**.
>
> **Links:** [shuharispec.com](https://shuharispec.com) · [labs.shuharispec.com](https://labs.shuharispec.com) · [GitLab](https://gitlab.com/shuharispec/partnership)

---

## Built with ShuhariSpec — Delivery Snapshot

| Metric | Value |
| :--- | :---: |
| **User Stories Delivered** | **41** |
| **Story Points (SP)** | **307 SP** |
| **Screens** | **40** |
| **Database Tables** | **21** |
| **Business Rules** | **119** |
| **Environments & E2E** | **4 Docker/CI environments + Playwright E2E** |
| **Calendar Delivery** | **5 business days** |

---

## Portfolio & Live Artifacts

| Artifact | Link | Description |
| :--- | :--- | :--- |
| **Kanban Board (17 Stages)** | [GitLab Issue Board](https://gitlab.com/shuharispec/partnership/-/boards) | End-to-end delivery flow from `Open` → `Refin` → `Dev` → `QA` → `Prod` |
| **System Architecture** | [docs/architecture/architecture.md](./docs/architecture/architecture.md) | Clean Architecture, Tactical DDD, CQRS-lite, container topology, and 11 platform topics |
| **Engineering Roadmap** | [PLAN.md](./PLAN.md) | Incremental 5-phase delivery plan |
| **Design System Spec** | [DESIGN.md](./DESIGN.md) | Machine-readable YAML tokens + *Partnership Ledger* visual language |
| **UI Component Catalog** | [COMPONENTS.md](./src/frontend/COMPONENTS.md) | Reusable `ui-*` primitives and wave expansion roadmap |
| **ADRs & Issue Specs** | [docs/architecture/adr/](./docs/architecture/adr/README.md) · [docs/specs/](./docs/specs/) | Architecture Decision Records and per-issue technical specifications |
| **Delivery & CI/CD** | [delivery-process.md](./docs/delivery-process.md) · [09-cicd-and-engineering-tools.md](./docs/architecture/09-cicd-and-engineering-tools.md) | Branching, automated Kanban sync, CI/CD gates, and KPI tracking |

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
├── DESIGN.md                # Design System tokens & rationale
├── PLAN.md                  # 5-phase engineering roadmap
├── docs/
│   ├── architecture/        # Living Platform Architecture (hub, topics 01–11, ADRs)
│   ├── features/            # Living Feature Specs (current behavior "Photo")
│   ├── specs/               # Transient refinement specs per GitLab issue
│   ├── delivery-process.md  # GitLab Free 17-stage Kanban workflow & KPIs
│   ├── glossary.md          # Canonical domain glossary
│   └── lean-inception.md    # MVP product discovery & personas
├── src/
│   ├── Partnership.Domain/
│   ├── Partnership.Application/
│   ├── Partnership.Infrastructure/
│   ├── Partnership.Api/
│   └── frontend/            # Angular 19 SPA + Design System
└── tests/
    └── Partnership.UnitTests/
```
