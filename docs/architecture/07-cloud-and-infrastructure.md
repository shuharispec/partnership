---
topic: 07-cloud-and-infrastructure
status: partial
lastVerified: "2026-12-31"
openQuestions:
  - "ARCH-Q10: Escolher o destino definitivo de hospedagem pública permanente (Split Free PaaS, Oracle Cloud Always-Free ARM VM ou Cloudflare Tunnel local/VPS) e se haverá IaC declarativo (Terraform/OpenTofu)."
  - "ARCH-Q11: Adicionar os perfis Docker Compose full (RabbitMQ + Aspire Dashboard) e ai (Ollama) previstos no ADR-002 quando essas capacidades forem implementadas."
---

# 07. Cloud e Infraestrutura (IaC)

> **Projeto:** `PartnerShip` | **Status:** `partial` | **ADRs:** [ADR-002](./adr/ADR-002-postgres-and-low-ram-containers.md), [ADR-004](./adr/ADR-004-environments-and-promotion-strategy.md)

## 1. Provedor Cloud e Topologia de Compute

### Topologia de Containers Observada (`docker-compose.yml`)

```mermaid
flowchart LR
    subgraph DockerNetwork ["partnership-net (Bridge)"]
        TUN["cloudflared (opcional)<br/>perfis: tunnel / tunnel-named · 64m"] -.-> WEB
        WEB["web (nginx:1.27-alpine)<br/>127.0.0.1:${WEB_PORT:-4201} -> :8080 · 64m"] --> API["api (dotnet/aspnet:8.0-alpine)<br/>127.0.0.1:${API_PORT:-8080} -> :8080 · 192m"]
        API --> PG["postgres (postgres:16-alpine)<br/>127.0.0.1:${POSTGRES_PORT:-5432} -> :5432 · 256m"]
    end
```

- **Princípios de Containers:**
  - Multi-stage Dockerfiles (`mcr.microsoft.com/dotnet/sdk:8.0` → `aspnet:8.0-alpine` com `icu-libs` e `USER $APP_UID`; `node:22-alpine` → `nginx:1.27-alpine`).
  - Execução não-root e boot zero-config (`docker compose up` funciona sem chaves externas).
  - Orçamento de RAM (`lite` ativo): `postgres` (`256m`) + `api` (`192m`) + `web` (`64m`) + opcional `cloudflared` (`64m`), total operacional típico de **~250–350 MB RAM**.
- **Perfis Planejados no ADR-002 (Ainda não presentes no `docker-compose.yml`):**
  - `full`: adicionaria `rabbitmq:3-management-alpine` + `.NET Aspire Dashboard` (~500–650 MB).
  - `ai`: adicionaria `ollama/ollama` (`qwen2.5:0.5b` / `llama3.2:1b`, ~1.5–2.5 GB).
- **Opções de Hospedagem Cloud a `$0`:**
  - **Opção A — Split Free PaaS (Recomendada sem cartão):** Frontend em **Cloudflare Pages** / **GitHub Pages**; API .NET 8 em **Render** / **Koyeb** (cold start após ~15 min ocioso); PostgreSQL em **Neon** / **Supabase** (500 MB free); RabbitMQ opcional em **CloudAMQP (Little Lemur)**.
  - **Opção B — VPS Always-Free (Oracle Cloud Infrastructure):** VM ARM Ampere A1 (até 4 OCPU / 24 GB RAM / 200 GB disco, `$0` permanente) rodando todo o `docker-compose.yml` atrás de **Caddy** (`caddy:2-alpine`, HTTPS Let's Encrypt automático).
  - **Opção C — Demo instantânea em navegador:** **GitHub Codespaces** (`.devcontainer/devcontainer.json` opcional, 60 core-hours/mês gratuitos).

## 2. Storage, Rede e DNS

- **Storage Persistente:** Volume Docker nomeado `pgdata` mapeado em `/var/lib/postgresql/data` por projeto Compose (`partnership-dev`, `partnership-staging`, `partnership-preprod`, `partnership-prod`).
- **Rede e Isolamento Local:** Rede bridge `partnership-net`; todas as portas de host vinculam estritamente em `127.0.0.1:` (nunca expostas em interfaces LAN).
- **Exposição Pública HTTPS (Hybrid Cloudflare Tunnel — `$0`):**
  - **Quick Tunnel (padrão, perfil `tunnel`):** `cloudflare/cloudflared:latest` com `--url http://web:8080`, gerando URL HTTPS efêmera `https://<random>.trycloudflare.com` (sem conta necessária) e validando `/healthz` + `/health/ready`.
  - **Named Tunnel (domínio fixo, perfil `tunnel-named`):** ativado automaticamente por `scripts/deploy/env_up.py` quando `CLOUDFLARE_TUNNEL_TOKEN` e `PUBLIC_URL` estão definidos no `deploy/env/<env>.env` local.
  - Status ao vivo das URLs públicas é mantido automaticamente em [08-environments-and-deploy.md](./08-environments-and-deploy.md) (`<!-- PUBLIC-URLS:START -->`) e `README.md`.

## 3. Infraestrutura como Código (IaC)

- **Atual:** `docker-compose.yml`, `src/Partnership.Api/Dockerfile`, `src/frontend/Dockerfile`, `src/frontend/nginx.conf`, templates `deploy/env/*.env.example` e orquestrador Python `scripts/deploy/env_up.py`.
- **Cloud IaC (Terraform/OpenTofu/Pulumi):** Não provisionado ainda (aplicação roda em Compose local/VPS ou PaaS gerenciado via Dockerfile).

## 4. Pontos em Aberto

- **`ARCH-Q10`:** Definir alvo permanente de hospedagem gratuita (`Split Free PaaS` vs. `OCI Always-Free VPS` vs. `Cloudflare Named Tunnel`) e necessidade de IaC declarativo.
- **`ARCH-Q11`:** Adicionar perfis Compose `full` (RabbitMQ + Aspire Dashboard) e `ai` (Ollama) quando a camada de mensageria/IA for ativada.
