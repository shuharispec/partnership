---
topic: 06-quality-and-testing
status: partial
lastVerified: "2026-12-31"
openQuestions:
  - "ARCH-Q8: Criar projeto Partnership.IntegrationTests (WebApplicationFactory + Testcontainers.PostgreSql) conforme planejado na pirâmide de testes."
  - "ARCH-Q9: Definir limiares mínimos de cobertura de código (coverlet / Vitest) como quality gate no GitLab CI."
---

# 06. Qualidade e Estratégia de Testes

> **Projeto:** `PartnerShip` | **Status:** `partial` | **ADRs:** [ADR-001](./adr/ADR-001-foss-stack-and-license-policy.md), [ADR-005](./adr/ADR-005-gitlab-ci-cd-alignment.md)

## 1. Testes Unitários e de Integração

### Pirâmide de Testes (100% FOSS)

```mermaid
flowchart TB
    E2E["E2E (Playwright 1.50)<br/>Jornadas críticas contra stack Local / Dev / Staging / PreProd"]
    INT["Integração (Planejado: WebApplicationFactory + Testcontainers.PostgreSql)<br/>PostgreSQL real, migrações EF Core, queries Dapper & contratos HTTP"]
    UNIT["Unitários (.NET xUnit + Shouldly + NSubstitute | Frontend Vitest | Scripts Python unittest)<br/>Invariantes de domínio, handlers, validadores, endpoints e automação CI/Deploy"]
    E2E --- INT --- UNIT
```

- **Backend Unitário (`tests/Partnership.UnitTests`):**
  - Stack verificada: `xUnit 2.9.2`, `Shouldly 4.2.1` (substitui `FluentAssertions` v8+ comercial), `NSubstitute 5.3.0`, `Microsoft.AspNetCore.Mvc.Testing 8.0.11`.
  - Padrão **AAA** (`Arrange / Act / Assert`), execução rápida sem Docker (`dotnet test Partnership.sln`).
  - Cobertura observada de endpoints/domínio: `AuthEndpointsTests`, `CampaignEndpointsTests`, `CapTableEndpointsTests`, `HealthEndpointsTests`, `PartnerEndpointsTests`, além de testes de domínio/aplicação.
- **Frontend Unitário (`src/frontend`):**
  - Stack verificada: **`Vitest 3.0.5`** (`src/frontend/vitest.config.ts`, `src/**/*.spec.ts`) + checagem de tipos `npm run typecheck` (`tsc --noEmit`).
- **Scripts de Automação:**
  - `python3 -m unittest discover -s scripts/ci -p "test_*.py" -v`
  - `python3 -m unittest discover -s scripts/deploy -p "test_*.py" -v`
- **Integração com PostgreSQL Real (Planejado):**
  - Previsto com `tests/Partnership.IntegrationTests` + `Testcontainers.PostgreSql` + `WebApplicationFactory<Program>`, ainda não criado na solution.

## 2. Testes End-to-End (E2E) e Ambientes Alvo

- **Ferramenta:** **Playwright `1.50.1`** (`src/frontend/playwright.config.ts`, pasta `src/frontend/e2e/`, imagem CI `mcr.microsoft.com/playwright:v1.50.1-noble`).
- **Regra de Testes Vinculados ao Ambiente (`Environment-Bound Testing`):**
  - **`Local` (`Development`):** Quando `PLAYWRIGHT_BASE_URL` não está definido, Playwright sobe `ng serve` em `http://127.0.0.1:4200`.
  - **`Dev` (`QA`), `Staging` (`StagingValidation`) e `PreProd` (`PreProdValidation`):** Executar com `PLAYWRIGHT_BASE_URL=<url-do-ambiente>` contra a instância real implantada + verificação de `/health/ready`.
- **Artefatos de Falha:** Relatório HTML do Playwright publicado por 7 dias em `src/frontend/playwright-report/` quando o job `frontend:e2e` falha no CI.

## 3. Quality Gates e Limiares de Cobertura

- **Compilação Estrita:** `TreatWarningsAsErrors=true` e `AnalysisLevel=latest` no .NET; `tsc --noEmit` no Angular.
- **Gates Obrigatórios no GitLab CI (`.gitlab-ci.yml`):**
  - `dotnet:build` + `dotnet:test` (artefato TRX por 7 dias);
  - `ci:scripts-test` (testes Python de CI/Deploy);
  - `frontend:build-test` (`typecheck`, `npm test`, `npm run build`);
  - `frontend:e2e` (automático em MRs com mudança em `src/frontend/**`, `dev`, `main`, `hotfix/*` e tags SemVer; manual em feature branches para economizar minutos CI);
  - `dotnet:compliance` (`scripts/ci/check_compliance.py` — vulnerabilidades + allowlist de licenças FOSS).
- **Cobertura de Código:** `coverlet.collector` previsto para relatórios Cobertura/OpenCover, porém ainda não adicionado ao `Directory.Packages.props` nem imposto como threshold bloqueante no CI.

## 4. Pontos em Aberto

- **`ARCH-Q8`:** Criar `tests/Partnership.IntegrationTests` com `Testcontainers.PostgreSql` para validar migrações EF Core e SQL Dapper contra PostgreSQL real no CI.
- **`ARCH-Q9`:** Adicionar `coverlet.collector` e definir limiar mínimo de cobertura para Backend e Frontend no pipeline.
