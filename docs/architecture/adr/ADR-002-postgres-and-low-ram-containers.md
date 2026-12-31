---
id: ADR-002
title: "PostgreSQL Alpine e Perfis Low-RAM no Docker Compose"
status: accepted
date: "2026-12-01"
deciders: ["TechLead", "DevOps"]
supersedes: null
---

# ADR-002: PostgreSQL Alpine e Perfis Low-RAM no Docker Compose

## Contexto
Um objetivo central do **Partnership** é onboarding local sem atrito (`docker compose up`) e deploy a custo `\$0` em servidores free-tier (que normalmente oferecem 512 MB – 1 GB de RAM em PaaS gratuito ou VMs ARM no Oracle Cloud Always Free).

Executar SQL Server (~2 GB RAM) somado a Kafka (~1 GB+ RAM) torna os containers pesados localmente e inviabiliza a maioria das hospedagens gratuitas.

## Decisão
1. Usar **`postgres:16-alpine`** (~60 MB RAM, `mem_limit: 256m`) como banco primário, com opção de `SQLite` para desenvolvimento local sem container.
2. Organizar `docker-compose.yml` em **Perfis do Docker Compose**:
   - **`lite` (padrão):** `api` + `postgres` + `web` (~250–350 MB RAM total), usando Transactional Outbox sobre PostgreSQL para eventos assíncronos.
   - **`full` (planejado):** Adiciona `rabbitmq:3-management-alpine` + `.NET Aspire Dashboard` (~500–650 MB RAM total).
   - **`ai` (planejado):** Adiciona `ollama` para inferência LLM local opcional.
   - **`tunnel` / `tunnel-named` (ativo):** Adiciona `cloudflare/cloudflared` (`mem_limit: 64m`) para exposição HTTPS pública gratuita.
3. Priorizar simplicidade e baixo consumo de memória sobre throughput extremo.

## Alternativas Consideradas
1. **Stack monolítica de containers sempre ligada (Postgres + RabbitMQ + ELK/Grafana):** Demonstração completa, porém ultrapassa 1.5 GB de RAM e inviabiliza PaaS gratuito.
2. **PostgreSQL Alpine + Perfis opcionais (Escolhida):** Boot rápido em máquinas modestas e compatível com hospedagem gratuita.

## Consequências
- **Positivas:** Sobe em segundos em qualquer máquina de desenvolvimento; implanta facilmente em free PaaS (Render/Koyeb + Neon + Cloudflare Pages) ou VPS Always-Free.
- **Trade-offs / Riscos:** Manter dois modos de transporte de mensageria (`Postgres` vs `RabbitMQ`) adiciona uma ramificação de configuração em `Partnership.Infrastructure`; serviços web em free PaaS sofrem cold start após ociosidade.
- **Tópicos Impactados:** `docs/architecture/02-multitenancy-and-data.md`, `docs/architecture/07-cloud-and-infrastructure.md`, `docs/architecture/11-finops-and-licensing.md`
