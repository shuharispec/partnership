---
topic: architecture-hub
status: partial
lastVerified: "2026-12-31"
openQuestions:
  - "ARCH-Q1: Política formal de backup/retenção do PostgreSQL"
  - "ARCH-Q2: Single-tenant definitivo vs. evolução multi-tenant"
  - "ARCH-Q3: Cronograma de Transactional Outbox + RabbitMQ (perfil full)"
  - "ARCH-Q4: Cronograma de IPartnerFitEvaluator (Microsoft.Extensions.AI + Polly)"
  - "ARCH-Q5: Necessidade de webhooks ou mensageria assíncrona externa"
  - "ARCH-Q6: Header Content-Security-Policy (CSP) no Nginx"
  - "ARCH-Q7: Fluxo formal de LGPD (retenção/anonimização de Person/Partner)"
  - "ARCH-Q8: Projeto Partnership.IntegrationTests com Testcontainers.PostgreSql"
  - "ARCH-Q9: Limiares de cobertura de código (coverlet / Vitest) no CI"
  - "ARCH-Q10: Alvo definitivo de hospedagem pública permanente e IaC"
  - "ARCH-Q11: Perfis Docker Compose full e ai"
  - "ARCH-Q12: Instrumentação OpenTelemetry SDK + Aspire Dashboard"
  - "ARCH-Q13: Metas RPO/RTO, alertas e runbooks operacionais"
---

# Arquitetura de Plataforma — PartnerShip

> **Fonte da Verdade Viva:** Fonte única da arquitetura de plataforma de `PartnerShip` (combinando decisões registradas em ADRs e fatos verificados no código-fonte). Tópicos `accepted` funcionam como restrição firme; tópicos `partial`/`open` expõem decisões ainda pendentes sem bloquear entregas.

---

## 1. Contexto do Sistema e Containers (C4)

```mermaid
flowchart TB
    User["Usuário / Sócio / Admin (Browser)"] -->|"HTTPS (Cloudflare Tunnel ou Local)"| WEB["web (Angular 19 + Nginx 1.27 Alpine)<br/>SPA + Proxy /api/ · 64m RAM"]
    WEB -->|"REST / JSON + JWT (/api/v1/*)"| API["Partnership.Api<br/>(.NET 8 · Clean Architecture · CQRS-Lite · 192m RAM)"]

    subgraph Core ["Infraestrutura Core (Perfil lite — Ativo)"]
        API -->|"EF Core 8 + Identity (Writes)"| PG["PostgreSQL 16 Alpine<br/>(256m RAM · 13 Migrações)"]
        API -->|"Dapper (Reads)"| PG
    end

    subgraph Extended ["Extensões Planejadas (Perfis full / ai — ADR-002)"]
        API -.->|"Outbox / Eventos"| RMQ["RabbitMQ Alpine (Planejado)"]
        API -.->|"OTLP Logs/Traces/Metrics"| ASPIRE[".NET Aspire Dashboard (Planejado)"]
        API -.->|"IPartnerFitEvaluator"| OLLAMA["Ollama / Mock AI (Planejado)"]
    end
```

- **Estilo Arquitetural:** Monolito Modular em **Clean Architecture** (`Domain` ← `Application` ← `Infrastructure` / `Api`) com **CQRS-Lite** (EF Core para escritas + Dapper para leituras) e SPA **Angular 19** servida via Nginx.
- **Runtimes Principais:** `.NET 8` (`net8.0`), `Angular 19.2` / `Node 22 LTS` / `Nginx 1.27 Alpine`, `PostgreSQL 16 Alpine`, `Python 3.12` (automação CI/Deploy/KPI).
- **Documentação Complementar:** Consulte também [DESIGN.md](../../DESIGN.md) (Design System), [docs/delivery-process.md](../delivery-process.md) (fluxo Kanban 17 estágios), [docs/glossary.md](../glossary.md) e [docs/features/](../features/README.md) (specs vivas por domínio).

---

## 2. Princípios Arquiteturais

1. **100% Free & Open-Source (FOSS) Permissivo (`ADR-001`):** Apenas licenças permissivas (`MIT`, `Apache-2.0`, `BSD`, `PostgreSQL`, `MPL-2.0`), auditadas automaticamente no CI (`scripts/ci/check_compliance.py`).
2. **Infraestrutura Custo Zero (`$0`) e Low-RAM (`ADR-002`):** Boot local com `docker compose up` sem segredos externos, consumo ~250–350 MB RAM no modo `lite` e hospedagem compatível com tiers gratuitos.
3. **Pragmatismo Sample-First:** Clareza, manutenibilidade, testabilidade e onboarding rápido têm prioridade sobre hiperscaling horizontal.
4. **Paridade entre Ambientes e Promoção Imutável (`ADR-004` / `ADR-005`):** Imagens OCI construídas uma única vez no GitLab CI e promovidas sem rebuild através de `Local → Dev → Staging → PreProd → Prod` via Feature-Branch Promotion.

---

## 3. Painel de Status dos Tópicos

| # | Arquivo | Status | Última Verificação | Notas |
| :---: | :--- | :---: | :---: | :--- |
| 01 | [01-stack-and-conventions.md](./01-stack-and-conventions.md) | `accepted` | 2026-12-31 | .NET 8, Angular 19, Clean Architecture, convenções verificadas |
| 02 | [02-multitenancy-and-data.md](./02-multitenancy-and-data.md) | `partial` | 2026-12-31 | PostgreSQL 16, EF Core + Dapper, 13 migrações; backup & Outbox em aberto |
| 03 | [03-api-and-integrations.md](./03-api-and-integrations.md) | `partial` | 2026-12-31 | 7 grupos Minimal API `/api/v1/*`, OpenAPI/Scalar, RFC 7807; IA/mensageria planejadas |
| 04 | [04-frontend-and-design-system.md](./04-frontend-and-design-system.md) | `accepted` | 2026-12-31 | Angular 19, Tailwind 3.4, CDK, Transloco, `DESIGN.md` v2.0.0 |
| 05 | [05-security-iam-and-compliance.md](./05-security-iam-and-compliance.md) | `partial` | 2026-12-31 | Identity + JWT, RBAC (`Admin`/`Partner`/`NewUser`), rate limit, headers; CSP e LGPD em aberto |
| 06 | [06-quality-and-testing.md](./06-quality-and-testing.md) | `partial` | 2026-12-31 | xUnit, Vitest, Playwright, Python unittest; IntegrationTests/Testcontainers e cobertura pendentes |
| 07 | [07-cloud-and-infrastructure.md](./07-cloud-and-infrastructure.md) | `partial` | 2026-12-31 | Docker Alpine non-root, Cloudflare Tunnel, opções `$0`; perfis `full`/`ai` e IaC em aberto |
| 08 | [08-environments-and-deploy.md](./08-environments-and-deploy.md) | `accepted` | 2026-12-31 | Topologia 5 ambientes, Feature-Branch Promotion, OCI retag, `env_up.py` |
| 09 | [09-cicd-and-engineering-tools.md](./09-cicd-and-engineering-tools.md) | `accepted` | 2026-12-31 | GitLab CI 8 estágios, `kanban:sync`, `check_compliance.py`, `.githooks`, Registry, Pages |
| 10 | [10-observability-and-operations.md](./10-observability-and-operations.md) | `partial` | 2026-12-31 | `/health/live`, `/health/ready`, `/healthz` ativos; OpenTelemetry, Aspire Dashboard e RPO/RTO pendentes |
| 11 | [11-finops-and-licensing.md](./11-finops-and-licensing.md) | `accepted` | 2026-12-31 | Política 100% FOSS (`MIT`), orçamento `$0`, cota GitLab Free 400 min/mês, rate limits |

---

## 4. Pontos em Aberto / TBD

| ID | Tópico | Pergunta / Ponto Indefinido | Responsável | Etapa Alvo |
| :--- | :--- | :--- | :--- | :--- |
| `ARCH-Q1` | `02-multitenancy-and-data` | Política formal de backup, restore testado e retenção do PostgreSQL | DevOps / TechLead | `Refin` / `Ops` |
| `ARCH-Q2` | `02-multitenancy-and-data` | Manter single-tenant por ambiente ou evoluir para multi-tenancy (`TenantId`/RLS) | PO / TechLead | `Refin` |
| `ARCH-Q3` | `02-multitenancy-and-data` | Prioridade do Transactional Outbox + transporte RabbitMQ (perfil `full`) | TechLead | `Refin` / `Dev` |
| `ARCH-Q4` | `03-api-and-integrations` | Cronograma de implementação de `IPartnerFitEvaluator` (`Microsoft.Extensions.AI` + `Polly`) | PO / TechLead | `Refin` / `Dev` |
| `ARCH-Q5` | `03-api-and-integrations` | Necessidade de webhooks de saída ou mensageria assíncrona externa (`Wolverine`) | PO / TechLead | `Refin` |
| `ARCH-Q6` | `05-security-iam-and-compliance` | Adicionar header `Content-Security-Policy` (CSP) no Nginx compatível com Angular 19 | Dev / Sec | `Dev` |
| `ARCH-Q7` | `05-security-iam-and-compliance` | Formalizar requisitos LGPD (retenção, anonimização/exclusão de `Person`/`Partner`) | PO / Legal | `Refin` |
| `ARCH-Q8` | `06-quality-and-testing` | Criar `tests/Partnership.IntegrationTests` com `Testcontainers.PostgreSql` | Dev / QA | `Dev` |
| `ARCH-Q9` | `06-quality-and-testing` | Adicionar `coverlet.collector` e limiares mínimos de cobertura no GitLab CI | TechLead / QA | `Dev` |
| `ARCH-Q10` | `07-cloud-and-infrastructure` | Escolher hospedagem pública permanente (`Split Free PaaS` vs. `OCI Always-Free`) e IaC | DevOps | `Refin` / `Ops` |
| `ARCH-Q11` | `07-cloud-and-infrastructure` | Adicionar perfis `full` (RabbitMQ + Aspire) e `ai` (Ollama) ao `docker-compose.yml` | DevOps | `Dev` |
| `ARCH-Q12` | `10-observability-and-operations` | Instrumentar OpenTelemetry SDK + Correlation IDs + `.NET Aspire Dashboard` | Dev / DevOps | `Dev` |
| `ARCH-Q13` | `10-observability-and-operations` | Definir alertas externos, RPO/RTO e runbooks básicos de incidentes | DevOps | `Ops` |

---

## 5. Architecture Decision Records (ADRs)

- Consulte [adr/README.md](./adr/README.md) para o registro imutável de ADRs (`ADR-001` a `ADR-005` migrados com `status: accepted`).
