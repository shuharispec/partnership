# Application Architecture

> **Parent:** [architecture.md](../architecture.md) · **Roadmap:** [PLAN.md](../PLAN.md)

This document defines the internal software architecture, domain boundaries, data-access strategy, messaging patterns, authentication, and AI abstraction for **Partnership**.

---

## 1. Clean Architecture & Layer Boundaries

The backend follows **Clean Architecture** with strict inward-only dependencies:

```mermaid
flowchart LR
    API["Partnership.Api<br/>(Endpoints, Middleware, Auth, DI)"] --> APP["Partnership.Application<br/>(Use Cases, CQRS, Validation, DTOs)"]
    INFRA["Partnership.Infrastructure<br/>(EF Core, Dapper, Messaging, AI)"] --> APP
    APP --> DOM["Partnership.Domain<br/>(Entities, Value Objects, Domain Events)"]
```

| Project | Responsibilities | Allowed Dependencies |
| :--- | :--- | :--- |
| `Partnership.Domain` | `Partner` aggregate, Value Objects (`Email`, `TaxId`), Domain Events (`PartnerCreated`, `PartnerTierChanged`), business invariants | **Zero** external NuGet or framework dependencies |
| `Partnership.Application` | Command/Query handlers, `FluentValidation` validators, DTOs, port interfaces (`IPartnerReadRepository`, `IPartnerFitEvaluator`) | `Partnership.Domain`, `FluentValidation` |
| `Partnership.Infrastructure` | `Npgsql` + EF Core `DbContext`, Dapper read queries, Transactional Outbox, `Wolverine`/RabbitMQ integration, AI providers | `Partnership.Application`, `Partnership.Domain`, OSS infra packages |
| `Partnership.Api` | Minimal APIs / Controllers, `IExceptionHandler` (`ProblemDetails`), OpenAPI, JWT Auth, Health Checks, Composition Root | `Partnership.Application`, `Partnership.Infrastructure` |

---

## 2. Core Domain Model (`Partner`)

* **Entity:** `Partner`
  * `Id` (`Guid`), `Name` (`string`), `TaxId` (`TaxId` Value Object), `Email` (`Email` Value Object)
  * `Tier` (`Bronze` | `Silver` | `Gold`)
  * `Status` (`Pending` | `Active` | `Suspended`)
  * `CreatedAt` (`DateTimeOffset`), `UpdatedAt` (`DateTimeOffset`)
* **Domain Events:**
  * `PartnerCreated` — raised on onboarding registration
  * `PartnerTierChanged` — raised when tier transitions
  * `PartnerStatusChanged` — raised on activation/suspension

---

## 3. CQRS-Lite & Data Access

To keep reads fast and writes expressive without separate physical databases:

* **Writes (`Commands`):** Handled via **EF Core + Npgsql** against PostgreSQL (or SQLite in zero-container dev mode) to enforce aggregate invariants and generate migrations.
* **Reads (`Queries`):** Handled via **Dapper** with parameterized SQL directly against the same database, returning lightweight read DTOs with filtering and pagination.
* **Handler Dispatch:** Plain in-process interfaces (`ICommandHandler<TCommand, TResult>`) in Phases 1–2, optionally evolving to **Wolverine** (MIT) in Phase 3 for unified in-process + async messaging without commercial-license dependencies.

---

## 4. Async Messaging & Reliability

* **Transactional Outbox:** Domain events are persisted in the same PostgreSQL transaction as the `Partner` write, guaranteeing at-least-once delivery even if the broker is temporarily unavailable.
* **Broker Modes:**
  * **`lite` profile (default):** PostgreSQL-backed outbox/queue — zero extra broker container required.
  * **`full` profile:** Publishes to **RabbitMQ** (`rabbitmq:3-management-alpine`) with **Idempotent Consumers** and a **Dead Letter Queue (DLQ)** for poison messages.
* **Resilience:** `Polly` / `Microsoft.Extensions.Http.Resilience` applies retry with exponential backoff and circuit breakers to outbound HTTP/AI calls.

---

## 5. Authentication & Authorization

* Self-contained **ASP.NET Core Identity + JWT Bearer** (MIT).
* No external cloud tenant (e.g., Entra ID / Auth0) is required to run locally or on a free server.
* Seeded demo user credentials are provided for local development and Swagger/OpenAPI testing (strictly disabled or rotated in public deployments via environment variables).

---

## 6. Pluggable AI Evaluation (`IPartnerFitEvaluator`)

Partner onboarding fit scoring is abstracted behind `IPartnerFitEvaluator` using `Microsoft.Extensions.AI` (MIT):

| Mode | Config (`AI__Provider`) | Cost | Use Case |
| :--- | :--- | :--- | :--- |
| **Mock / Rule-Based** *(Default)* | `Mock` | `$0` | Offline dev, CI, and zero-key public demos |
| **Local LLM (Ollama)** | `Ollama` | `$0` | Local Docker or Always-Free ARM VPS with RAM headroom |
| **External Free-Tier API** | `OpenAICompatible` | `$0` (free tier) | Optional user-supplied API key (e.g., Groq, Gemini, GitHub Models) |
