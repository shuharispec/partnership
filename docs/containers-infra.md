# Containers & Free Infrastructure

> **Parent:** [architecture.md](../architecture.md) · **Related:** [monitoring.md](./monitoring.md), [management.md](./management.md), [delivery-process.md](./delivery-process.md), [ADR-004](./adr/004-environments-and-promotion-strategy.md)

This document defines the container topology, memory budgets, Docker Compose profiles, and `$0` hosting options for running **Partnership** locally or on a public free server.

---

## 1. Container Design Principles

* **Multi-stage Dockerfiles:** Build with `.NET 8 SDK` / `Node LTS`, run on slim/Alpine runtime images (`mcr.microsoft.com/dotnet/aspnet:8.0-alpine`, `nginx:alpine`).
* **Non-root execution:** All runtime containers run as non-root users.
* **Zero-config local boot:** `docker compose up` must succeed on a fresh clone with **no manual secrets or API keys**.

---

## 2. Docker Compose Profiles & Memory Budget

To support low-spec laptops and free-tier servers, `docker-compose.yml` is split into **profiles**:

| Profile | Command | Services Included | Est. RAM | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **`lite`** *(default)* | `docker compose up` | `api` + `postgres:16-alpine` + `web` (Angular) | **~250–350 MB** | Fast local dev, 512 MB free servers |
| **`full`** | `docker compose --profile full up` | `lite` + `rabbitmq:3-management-alpine` + `aspire-dashboard` | **~500–650 MB** | Full event-driven + observability showcase |
| **`ai`** | `docker compose --profile ai up` | `lite` + `ollama` (`qwen2.5:0.5b` or `llama3.2:1b`) | **~1.5–2.5 GB** | Testing real local LLM inference at `$0` |

### Container Topology

```mermaid
flowchart LR
    subgraph DockerNetwork ["partnership-net (Bridge)"]
        WEB["web (nginx:alpine)<br/>:4200"] --> API["api (dotnet/aspnet:8.0-alpine)<br/>:8080"]
        API --> PG["postgres (postgres:16-alpine)<br/>:5432"]
        API -. "full profile" .-> RMQ["rabbitmq (3-management-alpine)<br/>:5672 / :15672"]
        API -. "full profile" .-> OTEL["aspire-dashboard (MIT)<br/>:18888 / :4317"]
        API -. "ai profile" .-> OLL["ollama/ollama<br/>:11434"]
    end
```

---

## 3. Deployment Environments (`Dev`, `Staging`, `PreProd`, `Prod`)

**Partnership** models four distinct environments to mirror a real enterprise release pipeline while staying at **`$0` infrastructure cost** (see [ADR-004](./adr/004-environments-and-promotion-strategy.md)):

```mermaid
flowchart LR
    DEV["Dev<br/>(Local Docker / feature/*)<br/>Kanban: Development / QA"] --> STG["Staging<br/>(main branch / Integration)<br/>Kanban: StagingValidation"]
    STG --> PRE["PreProd<br/>(vX.Y.Z-rc.N / Release Candidate)<br/>Kanban: PreProdValidation"]
    PRE --> PRD["Prod<br/>(vX.Y.Z / Final Release)<br/>Kanban: Closed"]
```

| Environment | Compose Project | `ASPNETCORE_ENVIRONMENT` | API / PG Ports | Database & Data Isolation | Registry Tag | OpenAPI/Scalar | Auto-Migrate | Kanban Stage |
| :--- | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| **`Dev`** | `partnership-dev` | `Development` | `8081` / `5433` | Dedicated `partnership_dev` DB | `:dev` | Enabled | `true` | Post-merge (`main`) |
| **`Staging`** | `partnership-staging` | `Staging` | `8082` / `5434` | Dedicated `partnership_staging` DB | `:staging` | Enabled | `true` | `StagingBacklog` → `StagingValidated` |
| **`PreProd`** | `partnership-preprod` | `PreProd` | `8083` / `5435` | Dedicated `partnership_preprod` DB (prod-parity) | `:preprod` / `:vX.Y.Z-rc.N` | Disabled | `true` | `PreProdBacklog` → `PreProdValidated` *(RC or `hotfix/*`)* |
| **`Prod`** | `partnership-prod` | `Production` | `8084` / `5436` | Dedicated `partnership_prod` DB | `:prod` / `:vX.Y.Z` / `:latest` | Disabled | `false` | `Closed` (Delivered) |

> **Zero-Cost Parity Rule:** Every environment runs the **exact same immutable container image** (`registry.gitlab.com/wladimir_l_com/partnership/api:sha-<commit>`) built once in CI and promoted across tags via OCI manifest retagging — only environment variables (`ASPNETCORE_ENVIRONMENT`, `ConnectionStrings__Default`, `Database__ApplyMigrationsOnStartup`, `AI__Provider`) change across `Dev → Staging → PreProd → Prod`.

### Running Isolated Environments Locally (and Optional Public HTTPS Tunnels)
Use the cross-platform helper (`scripts/deploy/env_up.py`) with the templates under `deploy/env/*.env.example` (copy to `deploy/env/<env>.env` to override secrets locally):

```bash
# Build local image & boot isolated Dev stack locally (127.0.0.1:4201 / API :8081 / Postgres :5433)
python scripts/deploy/env_up.py dev --build

# Expose any environment over public HTTPS via free Cloudflare Tunnel (Quick Tunnel by default)
# Promoted envs (staging/preprod/prod) auto-pull fresh registry images unless --build or --no-pull is passed
# Public URLs are automatically synced to README.md, docs/containers-infra.md, and GitLab `main` ([skip ci])
python scripts/deploy/env_up.py dev --public
python scripts/deploy/env_up.py staging --public
python scripts/deploy/env_up.py preprod --public
python scripts/deploy/env_up.py prod --public   # requires rotated secrets in deploy/env/prod.env

# List active local & public HTTPS URLs across all 4 environments (add --sync-docs to push current state)
python scripts/deploy/env_up.py all urls

# Check status or tear down (stops containers + any active tunnels and marks Offline in docs)
python scripts/deploy/env_up.py dev status
python scripts/deploy/env_up.py all down
```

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

> **Hybrid Cloudflare Tunnel (`$0` Quick Tunnel + Optional Named Tunnel):**
> - By default (`CLOUDFLARE_TUNNEL_TOKEN` blank), `--public` starts a zero-account **Quick Tunnel** (`https://<random>.trycloudflare.com`) and automatically verifies `/healthz` (with security headers) and `/health/ready` over HTTPS.
> - To switch any environment to a **fixed custom domain**, set `CLOUDFLARE_TUNNEL_TOKEN` and `PUBLIC_URL` in its gitignored `deploy/env/<env>.env` — `env_up.py --public` automatically switches to the `tunnel-named` profile.
> - All host ports (`postgres`, `api`, `web`) bind strictly to `127.0.0.1:` so internal services are never exposed on LAN interfaces.

---

## 4. Free Hosting Options (`$0` Hardware / Cloud)

Because performance is not a requirement for this sample app, choose any of the following **free infrastructure** targets:

### Option A: Split Free PaaS *(Recommended — Zero Credit Card Options)*
Deploy each tier to a specialized free-tier service (uses `lite` mode with PostgreSQL Outbox and `Mock` AI):

| Layer | Free Provider | Free Tier Notes |
| :--- | :--- | :--- |
| **Angular Frontend** | **Cloudflare Pages** or **GitHub Pages** | Unlimited static bandwidth, automatic HTTPS |
| **.NET 8 API** | **Render** or **Koyeb** | Runs directly from `Dockerfile`; sleeps after ~15 min idle (cold start OK for sample app) |
| **PostgreSQL DB** | **Neon** or **Supabase** | Always-free managed PostgreSQL (500 MB storage) |
| **RabbitMQ** *(optional)* | **CloudAMQP (Little Lemur)** | Free shared RabbitMQ instance if demonstrating external broker |

### Option B: Single Always-Free VPS (Oracle Cloud Infrastructure)
Host the **entire `docker-compose.yml`** (`full` or `ai` profile) on a single **OCI Always Free** ARM VM:
* **Specs:** Up to 4 Ampere A1 OCPU, 24 GB RAM, 200 GB storage (`$0` permanently).
* **Reverse Proxy:** **Caddy** (`caddy:2-alpine`, Apache-2.0) for automatic Let's Encrypt HTTPS.
* **Trade-off:** Requires credit card for identity verification (not charged on Always Free) and self-managed Linux updates.

### Option C: Browser-Based Instant Demo (GitHub Codespaces)
Add a `.devcontainer/devcontainer.json` so any developer on GitHub can click **"Code → Codespaces"** and run `docker compose up` directly in the browser using GitHub's free monthly allowance (60 core-hours/month).
