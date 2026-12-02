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

| Environment | `ASPNETCORE_ENVIRONMENT` | `$0` Hosting Strategy | Database & Data Isolation | Auth & Secrets | Kanban Stage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Dev`** | `Development` | Local Docker Compose (`lite` / `full` / `ai`) | Ephemeral local PostgreSQL (or SQLite) + dev seed data | Dev JWT signing key + seeded demo user | `Development`, `QA` |
| **`Staging`** | `Staging` | Isolated Docker Compose stack (`-p partnership-staging`) or Free PaaS/VPS slot | Dedicated `partnership_staging` DB + automated EF Core migrations | Environment-injected secrets (no hardcoded keys) | `StagingBacklog` → `StagingValidated` |
| **`PreProd`** | `PreProd` | Production-mirror Docker Compose stack (`-p partnership-preprod`) or Free VPS/PaaS slot | Dedicated `partnership_preprod` DB + production-like config (no dev seed users) | Strict production-parity JWT & env vars | `PreProdBacklog` → `PreProdValidated` |
| **`Prod`** | `Production` | Free PaaS (Option A) or Always-Free VPS (Option B) behind HTTPS | Dedicated `partnership_prod` DB + automated backup/migration gate | Rotated production secrets; Swagger/dev endpoints disabled | `Closed` (Delivered) |

> **Zero-Cost Parity Rule:** Every environment runs the **exact same immutable container image** built in CI — only environment variables (`ASPNETCORE_ENVIRONMENT`, `ConnectionStrings__Default`, `Jwt__SigningKey`, `AI__Provider`) change across `Dev → Staging → PreProd → Prod`.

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
