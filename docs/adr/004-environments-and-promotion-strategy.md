# ADR-004: Four-Environment Topology (`Dev`, `Staging`, `PreProd`, `Prod`) & `$0` Promotion Strategy

## Status
Accepted

## Context
To simulate a real-world enterprise delivery lifecycle — and match the 17-stage GitLab Kanban pipeline defined in [delivery-process.md](../delivery-process.md) (`Development/QA` → `StagingValidation` → `PreProdValidation` → `Closed`) — **Partnership** needs four distinct deployment environments: **`Dev`**, **`Staging`**, **`PreProd`**, and **`Prod`**.

However, Partnership is governed by strict **100% FOSS** and **Zero-Cost (`$0`)** principles. Provisioning four paid cloud clusters would violate the zero-cost constraint, while collapsing everything into a single environment would break release-gate realism and Kanban release-time KPIs.

## Decision
1. **Define 4 deployed environments (`Dev`, `Staging`, `PreProd`, `Prod`) plus `Local` developer workstations, aligned to the Trunk-Based Kanban flow:**
   - **`Local` (Developer Machine):** Where developers implement and run unit/E2E tests on `feature/<id>-*` (`Development`) via Docker Compose (`lite`/`full`/`ai` profiles) before merging to `main`.
   - **`Dev` (`ASPNETCORE_ENVIRONMENT=Development`):** Triggered automatically by **`deploy:dev` post-merge on `main`**, promoting integrated code to **`QABacklog`** so QA validates features in `Dev` (`QABacklog` → `QA` → `Done`).
   - **`Staging` (`ASPNETCORE_ENVIRONMENT=Staging`):** Triggered via **manual promotion gate (`deploy:staging`) on `main`**, promoting `Done` items (`Done` → `StagingBacklog` → `StagingValidation` → `StagingValidated`) against an isolated `partnership_staging` database.
   - **`PreProd` (`ASPNETCORE_ENVIRONMENT=PreProd`):** Supports **two entry paths** with production-parity configuration (no dev seed users) for final release sign-off (`PreProdBacklog` → `PreProdValidation` → `PreProdValidated`):
     - *Standard path:* Release-candidate tags (`vX.Y.Z-rc.N`) promoting `StagingValidated` demands.
     - *Urgent fast-lane (`hotfix/<id>-*`):* Urgent fixes cut from the latest production tag (`vX.Y.Z`) pass full CI (`build` + `test` + `compliance`) and promote **directly to `PreProd`**, bypassing `Staging` so unfinished features in `Staging` are never leaked (with mandatory back-merge to `main` afterward).
   - **`Prod` (`ASPNETCORE_ENVIRONMENT=Production`):** Triggered by final SemVer tags (`vX.Y.Z`); promotes all `PreProdValidated` demands using the same immutable container image with rotated secrets and dev endpoints disabled (`Closed`).
2. **Enforce Build-Once, Promote-Everywhere:** The exact same Docker image built in CI is promoted from `Staging` → `PreProd` → `Prod` using environment variables only.
3. **Keep Hosting `$0` Flexible:** `Staging`, `PreProd`, and `Prod` can run either as isolated Docker Compose stacks (`-p partnership-staging`, `-p partnership-preprod`, `-p partnership-prod`) on a single Always-Free VPS / local host, or across free-tier PaaS slots (Render/Koyeb + Neon/Supabase + Cloudflare Pages).

## Consequences

### Positive
- Aligns infrastructure (`containers-infra.md`), CI/CD release gates (`management.md`), and the 17-stage Kanban board (`delivery-process.md`) into one coherent end-to-end delivery model.
- Preserves `$0` cost while enforcing real environment parity, database isolation, and immutable image promotion.
- Enables accurate **Release Time** KPI measurement (`Done` → `Closed`).

### Negative / Trade-offs
- Free PaaS tiers may sleep on idle (cold starts in `Staging`/`PreProd`/`Prod` are acceptable for a sample app, but not for low-latency SLAs).
- Running multiple isolated Compose stacks locally or on a single small VM requires respecting the `lite` profile memory budget (`~250–350 MB` per stack).
