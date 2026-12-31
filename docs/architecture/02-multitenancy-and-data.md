---
topic: 02-multitenancy-and-data
status: partial
lastVerified: "2026-12-31"
openQuestions:
  - "ARCH-Q1: Definir política formal de backup/retenção do PostgreSQL para ambientes Staging/PreProd/Prod."
  - "ARCH-Q2: Confirmar se haverá evolução para multi-tenancy (múltiplas empresas por instância) ou manutenção definitiva em modelo single-tenant."
  - "ARCH-Q3: Definir cronograma de implementação do Transactional Outbox + transporte RabbitMQ (perfil full)."
---

# 02. Multi-Tenancy e Arquitetura de Dados

> **Projeto:** `PartnerShip` | **Status:** `partial` | **ADRs:** [ADR-001](./adr/ADR-001-foss-stack-and-license-policy.md), [ADR-002](./adr/ADR-002-postgres-and-low-ram-containers.md)

## 1. Modelo de Tenancy e Isolamento

- **Modelo Atual Observado:** **Single-tenant por banco/ambiente**. Uma instância `CompanyEquity` modela a estrutura societária da empresa no banco daquele ambiente.
- **Isolamento por Ambiente:** Cada ambiente (`Local`, `Dev`, `Staging`, `PreProd`, `Prod`) opera com banco PostgreSQL dedicado e isolado (`partnership`, `partnership_dev`, `partnership_staging`, `partnership_preprod`, `partnership_prod`), sem compartilhamento de dados entre estágios.

## 2. Bancos de Dados e Cache

- **SGBD Primário:** **PostgreSQL 16 Alpine** (`postgres:16-alpine`, `mem_limit: 256m` no Docker Compose, ~60 MB de consumo base).
- **Estratégia CQRS-Lite (Banco Único):**
  - **Escritas (`Commands`):** **EF Core 8 + Npgsql** via `PartnershipDbContext` (que herda de `IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>`) aplicando configurações fluent da assembly de infraestrutura.
  - **Leituras (`Queries`):** **Dapper** com SQL parametrizado diretamente contra o PostgreSQL para projeções e listagens leves.
- **Modelo de Dados Observado (`DbSet`s em `PartnershipDbContext`):**
  - **Identidade & Pessoas:** `Person` (`People`), `ApplicationUser` (tabela `partnership_users`, relacionamento 1:1 obrigatório e único `ux_partnership_users_person_id` com `DeleteBehavior.Restrict`), tabelas ASP.NET Core Identity.
  - **Sócios & Cap Table:** `Partner` (`Partners` — `TaxId`, `Email`, `Tier` `Bronze|Silver|Gold`, `Status` `Pending|Active|Suspended`), `CompanyEquity` (`CompanyEquities`), `CapTableEntry` (`CapTableEntries`), `CapTableLedgerEntry` (`CapTableLedgerEntries` — trilha imutável de movimentações).
  - **Tesouraria & Lotes:** `QuotaLot` (`QuotaLots`, com linhagem pai-filho para transferências/splits).
  - **Campanhas & Adesões:** `Campaign` (`Campaigns`), `CampaignLot` (`CampaignLots` — vínculo entre campanhas e lotes), `AdhesionRequest` (`AdhesionRequests`).
- **Cache:** Nenhum cache distribuído (Redis/Valkey) provisionado — não há necessidade para o escopo atual (princípio de baixo consumo de RAM).

## 3. Migrações e Estratégia de Backup

- **Migrações EF Core:** Versionadas em `src/Partnership.Infrastructure/Persistence/Migrations/` (13 migrações observadas, de `20261202201500_InitialPartners` até `20261211184418_AddCampaignLotBinding`, incluindo migrações de dados/papéis).
- **Execução de Migrações:**
  - Controlada por `Database:ApplyMigrationsOnStartup`: habilitada (`true`) em `Local`, `Dev`, `Staging` e `PreProd`; **desabilitada (`false`) em `Prod`** (migrações aplicadas de forma controlada antes do rollout).
  - Comando manual: `dotnet ef database update --project src/Partnership.Infrastructure --startup-project src/Partnership.Api`.
- **Seed de Dados Demo:** Executado apenas quando `ASPNETCORE_ENVIRONMENT` é `Development` ou `Staging` **e** `Auth:SeedDemoUsers=true` (`SeedIdentityAsync` + `SeedCapTableAsync`). Estritamente bloqueado em `PreProd`/`Production`.
- **Transactional Outbox (Arquitetura Alvo):** Previsto para persistir eventos de domínio na mesma transação PostgreSQL no modo `lite` (com opção de publicação no RabbitMQ no perfil `full`), ainda pendente de implementação no `DbContext`.
- **Backup:** Volume persistente `pgdata` no Docker Compose local; política formal de backup/snapshot (ex.: `pg_dump` agendado ou PITR de Neon/Supabase) ainda em aberto.

## 4. Pontos em Aberto

- **`ARCH-Q1`:** Definir política formal de backup, restauração testada e retenção do PostgreSQL para ambientes implantados.
- **`ARCH-Q2`:** Confirmar se o produto permanecerá single-tenant ou exigirá `TenantId`/RLS no futuro.
- **`ARCH-Q3`:** Definir prioridade da implementação do Transactional Outbox e do transporte `RabbitMQ` (perfil `full`).
