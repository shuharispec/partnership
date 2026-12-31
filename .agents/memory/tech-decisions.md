---
type: project
created: 2026-12-30
updated: 2026-12-31
---

# Technical Decisions

- **Living Platform Architecture:** Single source of truth lives under `docs/architecture/` (`architecture.md` hub + `01`–`11` topics + `adr/ADR-001`..`ADR-005`); `scripts/deploy/env_up.py` syncs live `PUBLIC-URLS` into `README.md` and `docs/architecture/08-environments-and-deploy.md`.
- **100% Permissive FOSS & `$0` Infrastructure (`ADR-001`, `ADR-002`):** `.NET 8` (Clean Architecture + CQRS-lite via EF Core 8 + Dapper), `PostgreSQL 16 Alpine`, `Angular 19.2` + `Tailwind 3.4` + `@angular/cdk` + `Transloco`, `ASP.NET Core Identity + JWT`, `xUnit`/`Shouldly`/`NSubstitute`/`Vitest`/`Playwright`. Enforced in CI via `scripts/ci/check_compliance.py`.
- **Delivery & Environments (`ADR-003`, `ADR-004`, `ADR-005`):** GitLab Free (`shuharispec/partnership`) 17-stage Kanban + GitLab CI (8 stages) + GitLab Container Registry immutable OCI promotion (`Local` → `Dev` → `Staging` → `PreProd` → `Prod`) + `scripts/deploy/env_up.py` with Hybrid Cloudflare Tunnel.
- **Primary Commands:**
  - Backend build & unit tests: `dotnet build Partnership.sln` / `dotnet test Partnership.sln`
  - Frontend typecheck, unit tests, build & E2E: `cd src/frontend && npm run typecheck && npm test && npm run build && npm run e2e`
  - CI/Deploy Python script tests: `python -m unittest discover -s scripts/ci -p "test_*.py"` / `scripts/deploy`
