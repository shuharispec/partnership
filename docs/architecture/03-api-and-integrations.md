---
topic: 03-api-and-integrations
status: partial
lastVerified: "2026-12-31"
openQuestions:
  - "ARCH-Q4: Definir cronograma da implementação concreta de IPartnerFitEvaluator (Microsoft.Extensions.AI: Mock / Ollama / OpenAICompatible)."
  - "ARCH-Q5: Definir se haverá webhooks de saída ou integração assíncrona via Wolverine/RabbitMQ além dos endpoints REST atuais."
---

# 03. APIs e Integrações Externas

> **Projeto:** `PartnerShip` | **Status:** `partial` | **ADRs:** [ADR-001](./adr/ADR-001-foss-stack-and-license-policy.md)

## 1. Estilo de API e Contratos (REST / GraphQL / gRPC)

- **Estilo:** **REST / JSON** sobre HTTP implementado com **ASP.NET Core 8 Minimal APIs** agrupadas por domínio em `src/Partnership.Api/Endpoints/`.
- **Serialização:** Enums serializados como strings (`JsonStringEnumConverter` configurado para Minimal APIs e schemas OpenAPI).
- **Documentação Interativa:** **OpenAPI** (`Swashbuckle.AspNetCore` em `/openapi/{documentName}.json`) + **Scalar** (`/scalar`), habilitados **apenas** em `Development` e `Staging` (desabilitados em `PreProd` e `Production`), com suporte a autenticação Bearer JWT.
- **Grupos de Endpoints Observados:**
  - **Auth (`/api/v1/auth`):** `POST /register`, `POST /login`, `GET /me` (com rate limiting dedicado).
  - **People (`/api/v1/people`):** `GET /`, `POST /{id:guid}/promote-admin`.
  - **Partners (`/api/v1/partners`):** `POST /`, `GET /`, `GET /{id:guid}`, `PUT /{id:guid}`, `DELETE /{id:guid}`.
  - **Cap Table (`/api/v1/cap-table`):** `GET /`, `GET /ledger`, `GET /ledger/export`, `GET /evolution`.
  - **Treasury / Lots (`/api/v1/treasury/lots`):** `GET /`, `GET /{id:guid}`, `POST /intake`, `POST /{id:guid}/write-off`, `POST /{id:guid}/transfer`.
  - **Campaigns (`/api/v1/campaigns`):** `GET /`, `POST /`, `PUT /{id:guid}`, `POST /{id:guid}/publish`, `POST /{id:guid}/close`, `GET /{id:guid}`, `POST /{id:guid}/adhesions`.
  - **Adhesions (`/api/v1/adhesions`):** `GET /`, `POST /{id:guid}/approve`, `POST /{id:guid}/reject`.
  - **Health Probes (anônimos):** `GET /health/live` e `GET /health/ready` (além de `/healthz` no Nginx).

## 2. Versionamento e Tratamento de Erros

- **Versionamento:** Prefixo explícito na URI (`/api/v1/...`).
- **Tratamento Global de Erros:** `GlobalExceptionHandler` (`IExceptionHandler`) + `AddProblemDetails()` retornando respostas padronizadas **RFC 7807 `ProblemDetails`** (`application/problem+json`), incluindo respostas `429 Too Many Requests` do Rate Limiter.
- **Validação de Entrada:** Validadores `FluentValidation` na camada Application com mapeamento consistente de erros de validação.
- **Proxy Reverso & Headers:** `UseForwardedHeaders()` configurado (`X-Forwarded-For`, `X-Forwarded-Proto`, `ForwardLimit = 2`) para operação correta atrás do Nginx e Cloudflare Tunnel.

## 3. Webhooks e Integrações Externas

- **Proxy Frontend → API:** O container `web` (`nginx:1.27-alpine`) encaminha `/api/` e `/health/ready` para `http://api:8080`, enquanto em dev local `ng serve` usa `proxy.conf.json`.
- **Avaliação por IA Plugável (`IPartnerFitEvaluator` — Arquitetura Alvo):**
  - Prevista via `Microsoft.Extensions.AI` (MIT), controlada por `AI__Provider`:
    - `Mock` (padrão, custo `$0`, offline/CI);
    - `Ollama` (custo `$0`, inferência local no perfil `ai`);
    - `OpenAICompatible` (chave opcional de free-tier fornecida pelo usuário).
  - Resiliência alvo com `Polly` / `Microsoft.Extensions.Http.Resilience` (retry exponencial + circuit breaker). *Nota: variável `AI__Provider` já existe no Compose/`.env.example`, porém o adaptador `Microsoft.Extensions.AI` ainda não está conectado no `Program.cs`.*
- **Mensageria Assíncrona (Arquitetura Alvo):** `Messaging__Transport` (`Postgres` no perfil `lite` ou `RabbitMQ` via `Wolverine` no perfil `full`), com consumidores idempotentes e DLQ — ainda não conectado em código.
- **Webhooks:** Nenhum webhook de entrada ou saída implementado atualmente.

## 4. Pontos em Aberto

- **`ARCH-Q4`:** Definir quando implementar `IPartnerFitEvaluator` (`Microsoft.Extensions.AI` + `Polly`) na camada Infrastructure/API.
- **`ARCH-Q5`:** Confirmar necessidade de webhooks externos ou integração via mensageria assíncrona (`Wolverine`/RabbitMQ).
