# Partnership — Architecture & Engineering Root Document

> **Purpose:** Single source of truth for the **Partnership** sample application. This document defines the architectural vision, 100% FOSS license policy, high-level system topology, and serves as the navigation hub to all specialized engineering documents.

---

## 1. Guiding Principles

1. **100% Free & Open-Source (FOSS) Only:** Every runtime, library, database, broker, and tooling dependency must use a permissive open-source license (`MIT`, `Apache-2.0`, `BSD`, `PostgreSQL License`, `MPL-2.0`). No proprietary databases or commercial-license traps.
2. **Zero-Cost Infrastructure:** Must run locally via a single `docker compose up` in low memory (`< 400 MB RAM` in default mode) with **zero paid API keys**, and deploy cleanly on always-free cloud tiers.
3. **Sample-First Pragmatism:** Performance and horizontal hyperscaling are **explicit non-goals**. Clarity, maintainability, testability, and zero-friction developer onboarding take priority.
4. **Incremental Evolution:** Follows the 5-phase roadmap in [PLAN.md](./PLAN.md), adding complexity only when needed.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    Dev["Developer / Browser"] --> UI["Angular SPA<br/>(MIT · Static / Nginx or Cloudflare Pages)"]
    UI -->|REST / JSON + JWT| API["Partnership.Api<br/>(.NET 8 · Clean Architecture)"]

    subgraph Core ["Core Infrastructure (Lite Profile — Default)"]
        API -->|EF Core Writes + Outbox| PG["PostgreSQL 16 Alpine<br/>(PostgreSQL License)"]
        API -->|Dapper Reads| PG
    end

    subgraph Extended ["Extended Local Stack (Full Profile — Optional)"]
        API -.->|Async Events| RMQ["RabbitMQ Alpine<br/>(MPL-2.0)"]
        API -.->|OTLP Logs/Traces/Metrics| ASPIRE[".NET Aspire Dashboard<br/>(MIT)"]
        API -.->|Optional Local LLM| OLLAMA["Ollama<br/>(MIT · Default: Mock Provider)"]
    end
```

---

## 3. Approved FOSS Stack & License Matrix

| Category | Technology | License | Why Chosen (Instead of Paid/Heavy Alternatives) |
| :--- | :--- | :--- | :--- |
| **Backend Runtime** | `.NET 8` / `ASP.NET Core` | MIT | Industry-standard, cross-platform, lightweight Alpine/Chiseled containers |
| **Database** | `PostgreSQL 16 (Alpine)` / `SQLite` | PostgreSQL / Public Domain | Replaces proprietary/heavy SQL Server (~60 MB vs ~2 GB RAM); free hosted tiers available |
| **ORM & Micro-ORM** | `EF Core` + `Npgsql` + `Dapper` | MIT / PostgreSQL / Apache-2.0 | Demonstrates CQRS-lite (rich writes + fast SQL reads) |
| **Messaging & Outbox** | `Wolverine` (or `Rebus`) + `RabbitMQ` | MIT / MPL-2.0 | Replaces commercial-licensed `MediatR`/`MassTransit` and heavy JVM `Kafka` |
| **Validation & Resilience** | `FluentValidation` + `Polly` | Apache-2.0 / BSD-3-Clause | Battle-tested, fully permissive OSS |
| **Auth** | `ASP.NET Core Identity` + `JWT` | MIT | Zero external cloud tenant setup (replaces Entra ID) |
| **Observability** | `OpenTelemetry` + `.NET Aspire Dashboard` | Apache-2.0 / MIT | Vendor-neutral telemetry (replaces Azure App Insights) |
| **AI Integration** | `Microsoft.Extensions.AI` + Mock / `Ollama` | MIT | Works offline with `$0` cost; pluggable for local or free-tier LLMs |
| **Frontend** | `Angular` + `TypeScript` | MIT / Apache-2.0 | Enterprise-standard SPA, free static hosting |
| **Testing** | `xUnit`, `Shouldly`, `NSubstitute`, `Testcontainers`, `Playwright` | Apache-2.0 / BSD | Replaces commercial-licensed `FluentAssertions` v8+ |
| **CI/CD** | `GitLab CI` + `GitLab Container Registry` | Free Tier | Unified Git, MRs, Kanban sync, CI/CD pipelines & container registry on one `$0` platform ([ADR-005](./docs/adr/005-gitlab-ci-cd-alignment.md)) |
| **Project Management & KPIs** | `GitLab Free` + `glab` CLI + Python stdlib HTML KPI Engine | Free Tier / MIT | 17-stage Kanban board & zero-cost Flow/Cycle Time analytics (replaces paid Jira / Value Stream Analytics) |

---

## 4. Documentation Map (Split Documents)

This root document splits detailed specifications into **7 focused pillars** plus **Architecture Decision Records (ADRs)**:

```mermaid
flowchart TD
    ROOT["architecture.md<br/>(Root Hub & FOSS Matrix)"]
    ROOT --> P1["docs/app-architecture.md<br/>Layers, DDD, CQRS & AI Abstraction"]
    ROOT --> P2["docs/containers-infra.md<br/>Docker Compose, Profiles & Free Hosting"]
    ROOT --> P3["docs/development.md<br/>Local Setup, Conventions & Workflow"]
    ROOT --> P4["docs/testing.md<br/>Unit, Integration & Playwright E2E"]
    ROOT --> P5["docs/management.md<br/>CI/CD, License Policy & Releases"]
    ROOT --> P6["docs/monitoring.md<br/>OpenTelemetry, Aspire & Health Checks"]
    ROOT --> P7["docs/delivery-process.md<br/>GitLab Kanban (17 Stages), Roles & KPIs"]
    ROOT --> DS["DESIGN.md<br/>Design System Tokens & UI Governance"]
    ROOT --> ADR["docs/adr/README.md<br/>Architecture Decision Records"]
```

| Document | Scope | Audience |
| :--- | :--- | :--- |
| [Application Architecture](./docs/app-architecture.md) | Clean Architecture layers, `Partner` domain model, CQRS-lite, Transactional Outbox, Auth & AI provider pattern | Backend & Full-Stack Devs |
| [Containers & Infrastructure](./docs/containers-infra.md) | Dockerfiles, `docker-compose.yml` (`lite` vs `full` profiles), RAM budget, and `$0` cloud deployment options | DevOps & Contributors |
| [Application Development](./docs/development.md) | Prerequisites, 1-command quickstart, repo layout, coding standards, environment variables, Git workflow | All Developers |
| [Automated Testing](./docs/testing.md) | Testing pyramid, FOSS test tools (`xUnit`, `Shouldly`, `NSubstitute`, `Testcontainers`, `Playwright`) & commands | Devs & QA |
| [Management & Governance](./docs/management.md) | Public repo hygiene, MIT license enforcement, dependency rules, GitLab CI/CD, promotion gates & versioning | Maintainers |
| [Monitoring & Observability](./docs/monitoring.md) | OpenTelemetry instrumentation, `.NET Aspire Dashboard`, structured logging, `/health` endpoints & resilience signals | Devs & Operators |
| [Delivery Process & KPIs](./docs/delivery-process.md) | GitLab Free 17-stage Kanban flow, simulated team roles (`[PO]`→`[Release]`), DoR/DoD, and standalone HTML KPI dashboard | Team, PO & Maintainers |
| [Design System Specification](./DESIGN.md) | Machine-readable visual tokens (YAML), typography, color semantics, component primitives (`COMPONENTS.md`), and UI guardrails | Frontend Devs & Designers |
| [Architecture Decision Records](./docs/adr/README.md) | Immutable log of *why* key technical, process, and licensing decisions were made | Reviewers & Architects |

---

## 5. Related Documents

- [PLAN.md](./PLAN.md) — Phased implementation roadmap (Phases 0 to 5).
- [DESIGN.md](./DESIGN.md) — Design System specification (tokens, typography, component contracts & Showcase).
