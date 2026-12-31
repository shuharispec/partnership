---
topic: 01-stack-and-conventions
status: accepted
lastVerified: "2026-12-31"
openQuestions: []
---

# 01. Stack e Convenções de Repositório

> **Projeto:** `PartnerShip` | **Status:** `accepted` | **ADRs:** [ADR-001](./adr/ADR-001-foss-stack-and-license-policy.md)

## 1. Linguagens e Runtimes

- **Backend:** C# / **.NET 8** (`net8.0`, `Nullable=enable`, `ImplicitUsings=enable`, `AnalysisLevel=latest`, `TreatWarningsAsErrors=true` em `Directory.Build.props`).
- **Frontend:** **TypeScript ~5.7.2** / **Angular 19.2** executado sobre **Node.js 22 LTS** (build em `node:22-alpine`, servido em produção via `nginx:1.27-alpine`).
- **Automação de CI/Deploy/KPIs:** **Python 3.12** (stdlib zero-dependências em `scripts/ci/` e `scripts/deploy/`).
- **Banco de Dados:** **PostgreSQL 16 Alpine** (`postgres:16-alpine`), com suporte conceitual a `SQLite` para desenvolvimento sem container.

## 2. Frameworks e Bibliotecas Principais

Gerenciamento centralizado de pacotes .NET via `Directory.Packages.props` (`ManagePackageVersionsCentrally=true`), 100% FOSS permissivo:

| Camada | Tecnologia / Pacote | Versão Observada | Licença | Finalidade |
| :--- | :--- | :---: | :---: | :--- |
| **Web / API** | `ASP.NET Core 8` (Minimal APIs) | `8.0` | MIT | Endpoints REST, middleware, DI, Health Checks, Rate Limiter |
| **Persistência (Write)** | `Npgsql.EntityFrameworkCore.PostgreSQL` + `EF Core Design` | `8.0.11` | PostgreSQL / MIT | Escritas transacionais, agregados DDD e migrações |
| **Persistência (Read)** | `Dapper` + `Npgsql` | `2.1.66` / `8.0.6` | Apache-2.0 / PostgreSQL | Leituras CQRS-lite com SQL parametrizado |
| **Validação** | `FluentValidation` + `DependencyInjectionExtensions` | `11.11.0` | Apache-2.0 | Validação de comandos/requisições na camada Application |
| **Auth / Identity** | `ASP.NET Core Identity` + `JwtBearer` | `8.0.11` | MIT | Identidade autocontida e autenticação JWT Bearer |
| **Documentação API** | `Swashbuckle.AspNetCore` + `Scalar.AspNetCore` | `6.9.0` / `1.2.42` | MIT | Geração OpenAPI (`/openapi/v1.json`) e UI interativa Scalar |
| **Frontend SPA** | `Angular` + `@angular/cdk` + `RxJS` | `19.2.x` | MIT / Apache-2.0 | SPA corporativa modular |
| **Estilização & i18n** | `Tailwind CSS` + `@jsverse/transloco` | `3.4.17` / `8.4.1` | MIT | Design tokens AA (`DESIGN.md`) e internacionalização por escopo |
| **Testes** | `xUnit` (`2.9.2`), `Shouldly` (`4.2.1`), `NSubstitute` (`5.3.0`), `Vitest` (`3.0.5`), `Playwright` (`1.50.1`) | Verificado | Apache-2.0 / BSD / MIT | Pirâmide de testes 100% FOSS |

## 3. Estrutura de Pastas e Convenções de Nomenclatura

### Clean Architecture (Dependências Estritamente para Dentro)

```mermaid
flowchart LR
    API["Partnership.Api<br/>(Minimal APIs, Middleware, Auth, DI)"] --> APP["Partnership.Application<br/>(Use Cases, CQRS-lite, FluentValidation, DTOs)"]
    INFRA["Partnership.Infrastructure<br/>(EF Core, Identity, Dapper, Npgsql)"] --> APP
    APP --> DOM["Partnership.Domain<br/>(Entidades, Value Objects, Eventos de Domínio)"]
```

- `src/Partnership.Domain/`: Zero dependências externas de NuGet/framework; contém agregados e VOs (`Partners`, `People`, `CapTable`, `Campaigns`, `Treasury`).
- `src/Partnership.Application/`: Casos de uso, handlers CQRS-lite, validadores `FluentValidation`, políticas/papéis (`AppRoles`, `AuthPolicies`) e portas/interfaces.
- `src/Partnership.Infrastructure/`: `PartnershipDbContext`, migrações EF Core, consultas Dapper, serviços de identidade/seed e health checks.
- `src/Partnership.Api/`: Composition root (`Program.cs`), endpoints agrupados em `Endpoints/*Endpoints.cs`, `GlobalExceptionHandler` (RFC 7807 `ProblemDetails`) e `Dockerfile`.
- `src/frontend/`: SPA Angular 19 (`src/app/core/`, `src/app/features/`, `src/app/shared/`), testes Vitest e suíte Playwright (`e2e/`).
- `tests/Partnership.UnitTests/`: Testes unitários e de endpoints em memória.
- `scripts/ci/` e `scripts/deploy/`: Automação Python (`sync_kanban.py`, `check_compliance.py`, `env_up.py`) com testes `unittest`.
- `docs/`: `architecture/` (plataforma viva), `features/` (specs vivas por domínio), `meetings/`, `metrics/`, `specs/`, `glossary.md`.

### Convenções de Código, Idioma e Git
- **Código e Commits:** Código, identificadores, comentários e Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`) sempre em **inglês** com referência à issue (`feat(#12): ...`).
- **Documentação de Produto e Arquitetura:** `workingLanguage: pt-BR` para User Stories, Living Feature Specs (`docs/features/`) e textos de `docs/architecture/` (mantendo nomes de arquivos canônicos em inglês).
- **C#:** `async/await` com `CancellationToken` em I/O, enums serializados como string (`JsonStringEnumConverter`), warnings tratados como erro.
- **Branches:** Feature-Branch Promotion com `dev` (integração QA) e `main` (Staging); branches `refin/<id>-*`, `proto/<id>-*`, `feature|fix|chore/<id>-*` cortadas de `main` limpo, e `hotfix/<id>-*` da última tag `vX.Y.Z`.

## 4. Pontos em Aberto

- Nenhum ponto bloqueante aberto nesta camada (a evolução planejada de `Wolverine`/RabbitMQ e `Microsoft.Extensions.AI` está rastreada nos tópicos `02` e `03`).
