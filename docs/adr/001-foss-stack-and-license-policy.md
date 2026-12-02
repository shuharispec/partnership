# ADR-001: 100% Permissive FOSS Stack & License Policy

## Status
Accepted

## Context
**Partnership** is a public sample and portfolio repository meant to be freely cloned, run locally in Docker, and optionally deployed to free-tier servers by any developer.

The original draft plan included several components with proprietary or recently commercialized licensing models:
- **Microsoft SQL Server:** Proprietary license (Developer Edition is restricted to non-production dev/test).
- **MediatR / MassTransit / FluentAssertions (v8+):** Shifted toward commercial licensing models for commercial/enterprise usage.
- **Azure App Insights & Microsoft Entra ID:** Proprietary cloud services requiring a cloud subscription/tenant setup.
- **Paid LLM APIs:** Require paid keys, breaking zero-config `docker compose up`.

## Decision
We adopt a strict **100% Permissive FOSS** policy for the entire repository (`MIT` project license):
1. **Database:** `PostgreSQL 16` (PostgreSQL License) and optional `SQLite` (Public Domain) instead of SQL Server.
2. **CQRS & Messaging:** Plain C# handlers / `Wolverine` (MIT) + `RabbitMQ` (MPL-2.0) instead of `MediatR`, `MassTransit`, and `Kafka`.
3. **Testing:** `xUnit` (Apache-2.0), `Shouldly` (BSD-2-Clause), `NSubstitute` (BSD-3-Clause), `Testcontainers` (MIT), and `Playwright` (Apache-2.0).
4. **Auth & Observability:** Self-contained `ASP.NET Core Identity + JWT` (MIT) and `OpenTelemetry` (Apache-2.0) + `.NET Aspire Dashboard` (MIT).
5. **AI Integration:** `Microsoft.Extensions.AI` (MIT) defaulting to a `$0` offline **Mock/Rule-based provider**, with optional `Ollama` (MIT) or user-supplied free-tier APIs.

## Consequences
### Positive
- Zero commercial license risk for anyone cloning, studying, or adapting the code.
- Zero credit card or external cloud tenant required to run locally.
- Smaller container memory footprint across the entire stack.

### Negative / Trade-offs
- Developers specifically seeking SQL Server or Entra ID examples will need to adapt the infrastructure adapter layer (mitigated by Clean Architecture boundaries).
