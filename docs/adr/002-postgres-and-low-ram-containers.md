# ADR-002: PostgreSQL Alpine & Low-RAM Docker Compose Profiles

## Status
Accepted

## Context
A core goal of **Partnership** is effortless local onboarding (`docker compose up`) and `$0` deployment on free-tier servers (which typically offer 512 MB – 1 GB RAM on free PaaS or ARM VMs on Oracle Cloud Always Free).

Running SQL Server (~2 GB RAM) plus Kafka (~1 GB+ RAM) makes local containers heavy and disqualifies most free hosting tiers.

## Decision
1. Use **`postgres:16-alpine`** (~60 MB RAM) as the primary database, with optional `SQLite` for zero-container local dev.
2. Split `docker-compose.yml` into **Docker Compose Profiles**:
   - **`lite` (default):** `api` + `postgres` + `web` (~250–350 MB RAM total), using PostgreSQL-backed Transactional Outbox for async events.
   - **`full`:** Adds `rabbitmq:3-management-alpine` + `.NET Aspire Dashboard` (~500–650 MB RAM total).
   - **`ai`:** Adds `ollama` for optional local LLM evaluation.
3. Optimize for simplicity and low memory footprint over high-throughput performance.

## Consequences
### Positive
- Boots in seconds on any developer machine.
- Deploys cleanly to free PaaS tiers (e.g., Render/Koyeb + Neon + Cloudflare Pages) or a single Always-Free VPS.

### Negative / Trade-offs
- Maintaining two messaging transport modes (`Postgres` vs `RabbitMQ`) adds a small configuration branch in `Partnership.Infrastructure`.
- Free PaaS web services experience cold starts after idle periods (acceptable for a sample application).
