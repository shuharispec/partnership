# Automated Testing Strategy & Tools

> **Parent:** [architecture.md](../architecture.md) · **Related:** [development.md](./development.md), [management.md](./management.md)

This document defines the automated testing pyramid, 100% FOSS testing libraries, and execution workflows for **Partnership**.

---

## 1. Testing Pyramid

```mermaid
flowchart TB
    E2E["E2E Tests (Playwright)<br/>Critical user journeys against Dockerized app"]
    INT["Integration Tests (WebApplicationFactory + Testcontainers)<br/>Real PostgreSQL, EF Core migrations, Dapper SQL & HTTP endpoints"]
    UNIT["Unit Tests (xUnit + Shouldly + NSubstitute)<br/>Domain invariants, Value Objects, Application handlers & validators"]
    E2E --- INT --- UNIT
```

---

## 2. Approved FOSS Testing Tooling

| Layer | Tool / Package | License | Purpose |
| :--- | :--- | :--- | :--- |
| **Test Runner** | `xUnit` | Apache-2.0 | Primary .NET unit & integration test framework |
| **Assertions** | `Shouldly` | BSD-2-Clause | Readable assertions (replaces commercial-licensed `FluentAssertions` v8+) |
| **Mocking** | `NSubstitute` | BSD-3-Clause | Clean mocking for ports/interfaces (lightweight alternative to `Moq`) |
| **Integration Infra** | `Testcontainers.PostgreSql` + `Microsoft.AspNetCore.Mvc.Testing` | MIT | Spins up ephemeral PostgreSQL containers for real SQL/migration tests |
| **Frontend Unit** | `Vitest` or `Karma/Jasmine` | MIT | Angular component and service tests |
| **E2E Browser** | `Playwright` | Apache-2.0 | Cross-browser end-to-end tests using Page Object Model (POM) |
| **Code Coverage** | `coverlet.collector` | MIT | Cobertura/OpenCover coverage reports in CI |

---

## 3. What Each Layer Verifies

1. **Unit Tests (`tests/Partnership.UnitTests`)**
   * Fast (`< 5s`), zero I/O, zero Docker required.
   * Covers `Partner` domain invariants (e.g., invalid `TaxId` or `Email`, illegal status transitions), `FluentValidation` rules, and `Mock` AI evaluator behavior.
   * Follows the **AAA Pattern** (`Arrange`, `Act`, `Assert`).

2. **Integration Tests (`tests/Partnership.IntegrationTests`)**
   * Uses `WebApplicationFactory<Program>` + `Testcontainers.PostgreSql`.
   * Verifies EF Core migrations apply cleanly, Dapper read queries match the schema, HTTP status codes and `ProblemDetails` payloads are accurate, and Outbox messages are persisted atomically.

3. **E2E Tests (`tests/Partnership.E2ETests`, Phase 4)**
   * Uses `Playwright` against the running Angular + .NET API stack.
   * Covers core business flows: create partner → view in filtered list → update tier → verify status badge.

---

## 4. Running Tests Locally & in CI

```bash
# 1. Fast unit tests (no Docker needed)
dotnet test tests/Partnership.UnitTests

# 2. Integration tests (requires Docker runtime for Testcontainers)
dotnet test tests/Partnership.IntegrationTests

# 3. All .NET tests with coverage
dotnet test --collect:"XPlat Code Coverage"

# 4. Playwright E2E tests (Phase 4)
npx playwright test
```

> **CI Gate:** Pull requests to `main` must pass **Unit Tests**, **Integration Tests**, and (from Phase 4) **Playwright E2E Tests** on GitHub Actions.
