---
id: ADR-001
title: "Stack 100% FOSS Permissivo e Política de Licenciamento"
status: accepted
date: "2026-12-01"
deciders: ["TechLead", "Maintainers"]
supersedes: null
---

# ADR-001: Stack 100% FOSS Permissivo e Política de Licenciamento

## Contexto
**Partnership** é um repositório público de referência e portfólio projetado para ser clonado livremente, executado localmente em Docker e opcionalmente implantado em servidores gratuitos por qualquer desenvolvedor.

O planejamento inicial incluía componentes com modelos proprietários ou comercializados recentemente:
- **Microsoft SQL Server:** Licença proprietária (Developer Edition restrita a uso não-produtivo).
- **MediatR / MassTransit / FluentAssertions (v8+):** Migração para modelos de licenciamento comercial/restritivo para uso corporativo.
- **Azure App Insights & Microsoft Entra ID:** Serviços proprietários de nuvem que exigem assinatura e tenant externo.
- **APIs pagas de LLM:** Exigem chaves pagas, quebrando o `docker compose up` zero-config.

## Decisão
Adotar uma política estrita **100% FOSS Permissivo** em todo o repositório (licença de projeto **MIT**):
1. **Banco de Dados:** `PostgreSQL 16` (PostgreSQL License) e `SQLite` opcional (Domínio Público) no lugar de SQL Server.
2. **CQRS e Mensageria:** Handlers C# puros / `Wolverine` (MIT) + `RabbitMQ` (MPL-2.0) no lugar de `MediatR`, `MassTransit` e `Kafka`.
3. **Testes:** `xUnit` (Apache-2.0), `Shouldly` (BSD-2-Clause), `NSubstitute` (BSD-3-Clause), `Testcontainers` (MIT), `Vitest` (MIT) e `Playwright` (Apache-2.0).
4. **Auth e Observabilidade:** `ASP.NET Core Identity + JWT` autocontido (MIT) e `OpenTelemetry` (Apache-2.0) + `.NET Aspire Dashboard` (MIT).
5. **Integração de IA:** `Microsoft.Extensions.AI` (MIT) com provedor padrão offline **Mock/Rule-based** (`\$0`), suportando `Ollama` (MIT) ou APIs free-tier configuradas pelo usuário.

## Alternativas Consideradas
1. **Stack corporativa padrão (.NET + SQL Server + MediatR + FluentAssertions + Entra ID):** Familiaridade corporativa, porém impõe risco comercial de licenciamento, alto consumo de RAM e dependência de tenant cloud pago.
2. **Stack 100% FOSS Permissiva (Escolhida):** Elimina riscos de licença, reduz memória de containers e permite onboarding zero-config.

## Consequências
- **Positivas:** Zero risco de licença comercial para quem clona, estuda ou adapta o código; nenhum cartão de crédito ou tenant externo exigido; menor consumo de RAM nos containers.
- **Trade-offs / Riscos:** Desenvolvedores que busquem especificamente SQL Server ou Entra ID precisarão adaptar a camada de infraestrutura (mitigado pelas fronteiras de Clean Architecture).
- **Tópicos Impactados:** `docs/architecture/01-stack-and-conventions.md`, `docs/architecture/05-security-iam-and-compliance.md`, `docs/architecture/06-quality-and-testing.md`, `docs/architecture/11-finops-and-licensing.md`
