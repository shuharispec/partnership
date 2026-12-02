# Containers & Free Infrastructure

> **Parent:** [architecture.md](../architecture.md) · **Related:** [monitoring.md](./monitoring.md)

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

## 3. Free Hosting Options (`$0` Hardware / Cloud)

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
