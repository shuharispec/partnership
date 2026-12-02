# Application Development Guide

> **Parent:** [architecture.md](../architecture.md) · **Related:** [testing.md](./testing.md), [containers-infra.md](./containers-infra.md)

This document covers local developer onboarding, repository structure, environment configuration, and coding conventions for **Partnership**.

---

## 1. Prerequisites

| Tool | Phase | Required For | License |
| :--- | :--- | :--- | :--- |
| **Docker** (Docker Engine / OrbStack / Podman / Rancher Desktop) | Phase 0 | `postgres:16-alpine` from Phase 1 & 1-command full-stack run | OSS / Free Personal |
| **.NET 8 SDK** + **`dotnet-ef`** | Phase 0 | Local C# build, test & EF Core migrations | MIT |
| **Git** + **`glab` CLI** | Phase 0 | Version control, GitLab MRs & 17-stage Kanban workflow | GPL-2.0 / MIT |
| **Node.js 20 LTS** | Phase 4 | Local Angular frontend dev & Playwright E2E | MIT |

> **Tip:** To avoid commercial desktop licensing concerns on Windows/macOS, contributors can use **Podman Desktop** (Apache-2.0), **Rancher Desktop** (Apache-2.0), or native **Docker Engine on WSL2/Linux** (Apache-2.0).

---

## 2. Quickstart (< 2 Minutes)

### Mode 1: Run Everything in Docker (Zero Local SDK Needed)
```bash
git clone https://gitlab.com/<org>/PartnerShip.git
cd PartnerShip
docker compose up
```
* **API & OpenAPI UI:** `http://localhost:8080/scalar` (or `/swagger`)
* **Health Check:** `http://localhost:8080/health/ready`
* **Frontend (Phase 4+):** `http://localhost:4200`

### Mode 2: Local .NET Development Against Dockerized DB
```bash
docker compose up postgres -d
dotnet restore
dotnet ef database update --project src/Partnership.Infrastructure --startup-project src/Partnership.Api
dotnet run --project src/Partnership.Api
```

---

## 3. Target Repository Layout

```text
PartnerShip/
├── architecture.md               # Root architecture hub
├── PLAN.md                       # 4-phase engineering roadmap
├── LICENSE                       # MIT License
├── docker-compose.yml            # lite / full / ai container profiles
├── docs/                         # Split architecture & ADR documentation
│   ├── app-architecture.md
│   ├── containers-infra.md
│   ├── development.md
│   ├── testing.md
│   ├── management.md
│   ├── monitoring.md
│   └── adr/
├── src/
│   ├── Partnership.Domain/
│   ├── Partnership.Application/
│   ├── Partnership.Infrastructure/
│   ├── Partnership.Api/
│   └── partnership-web/          # Angular SPA (Phase 4)
└── tests/
    ├── Partnership.UnitTests/
    ├── Partnership.IntegrationTests/
    └── Partnership.E2ETests/     # Playwright (Phase 4)
```

---

## 4. Environment Variables

All configuration follows standard `.NET` double-underscore conventions. A committed `.env.example` documents every variable with safe local defaults:

| Variable | Default (Local Dev) | Description |
| :--- | :--- | :--- |
| `ASPNETCORE_ENVIRONMENT` | `Development` | Runtime environment |
| `ConnectionStrings__Default` | `Host=postgres;Port=5432;Database=partnership;Username=postgres;Password=postgres` | PostgreSQL connection string |
| `Messaging__Transport` | `Postgres` | `Postgres` (`lite`) or `RabbitMQ` (`full`) |
| `Jwt__SigningKey` | *(dev-only fallback in Development)* | Must be overridden in non-dev environments |
| `AI__Provider` | `Mock` | `Mock`, `Ollama`, or `OpenAICompatible` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://aspire-dashboard:18889` | OTLP endpoint when running `full` profile |

---

## 5. Coding & Git Conventions

* **Language:** All code, identifiers, comments, commits, and docs in **English**.
* **C# Standards:** Nullable reference types enabled, `async/await` with `CancellationToken` on all I/O, `IExceptionHandler` + RFC 7807 `ProblemDetails` for errors.
* **Branching:** `main` is always green; feature branches named `feat/<topic>`, `fix/<topic>`, `docs/<topic>`.
* **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
