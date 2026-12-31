---
topic: 09-cicd-and-engineering-tools
status: accepted
lastVerified: "2026-12-31"
openQuestions: []
---

# 09. CI/CD e Ferramentas de Engenharia

> **Projeto:** `PartnerShip` | **Status:** `accepted` | **ADRs:** [ADR-003](./adr/ADR-003-gitlab-free-kanban-and-kpis.md), [ADR-005](./adr/ADR-005-gitlab-ci-cd-alignment.md)

## 1. Pipelines de CI/CD e Gates

Definidos em `.gitlab-ci.yml` + include local `/.gitlab/kanban-sync.yml` no **GitLab CI (Free Tier, `shuharispec/partnership`)**:

```mermaid
flowchart LR
    SYNC["kanban:sync<br/>(.gitlab/kanban-sync.yml)"] --> BLD["1. build<br/>dotnet:build"]
    BLD --> TST["2. test<br/>dotnet:test · ci:scripts-test<br/>frontend:build-test · frontend:e2e"]
    TST --> CMP["3. compliance<br/>dotnet:compliance (licenças + CVEs)"]
    CMP --> PKG["4. package<br/>docker:build-verify (MR)<br/>docker:publish (dev/main/hotfix/tag)"]
    PKG --> DEP["5–8. deploy-*<br/>deploy:dev -> deploy:staging<br/>deploy:preprod -> deploy:prod + pages"]
```

- **8 Estágios:** `build` → `test` → `compliance` → `package` → `deploy-dev` → `deploy-staging` → `deploy-preprod` → `deploy-prod`.
- **Otimização de Cota (GitLab Free 400 min/mês):**
  - `workflow:rules` evita pipelines duplicadas (desabilita branch pipeline quando há MR aberto) e ativa `interruptible: true`.
  - Rules por caminho (`changes:`) para `.dotnet-rules`, `.frontend-rules` e `.scripts-rules` em MRs e feature branches; suite completa roda em `dev`, `main`, `hotfix/*` e tags SemVer (`vX.Y.Z` / `vX.Y.Z-rc.N`).
  - Cache de NuGet (`.nuget/packages/` chaveado por `Directory.Packages.props`) e npm (`src/frontend/.npm/` chaveado por `package-lock.json`).
- **Automação de Kanban e KPIs:**
  - `.gitlab/kanban-sync.yml` + `scripts/ci/sync_kanban.py` sincronizam automaticamente o board Kanban de 17 estágios a partir de prefixos de branch, MRs, merges e tags SemVer (`KANBAN_PROFILE=app`).
  - Job `pages` em `main` publica `reports/partnership-kpi.html` no GitLab Pages (`public/index.html` e `public/kpi.html`); o dashboard KPI em si é atualizado sob demanda via `/kpi`.

## 2. Linters, Formatadores e Git Hooks

- **Git Hooks Versionados (`.githooks/`):**
  - `core.hooksPath = .githooks` ativado no repositório.
  - `.githooks/commit-msg` valida **Conventional Commits** e formato padronizado de mensagens.
- **Compilação & Checagem Estática:**
  - .NET: `AnalysisLevel=latest`, `Nullable=enable`, `TreatWarningsAsErrors=true`.
  - Frontend: `npm run typecheck` (`tsc --noEmit -p tsconfig.app.json`) no CI.
  - Compliance: `scripts/ci/check_compliance.py` valida vulnerabilidades NuGet e conformidade com a allowlist FOSS.
- **Governança de Engenharia (ShuhariSpec `kitMode: plugin`):**
  - Configuração do projeto em `.agents/project-config.json`, mapa de papéis em `.agents/team-map.json`, fila de melhoria contínua em `.agents/kaizen-config.json` (`docs/metrics/kaizen-queue.jsonl`), worklog de esforço em `docs/metrics/worklog.jsonl`, templates de issue em `.gitlab/issue_templates/` (`Feature.md`, `Bug.md`, `Chore.md`).

## 3. Registries de Artefatos e Pacotes

- **Container Registry:** **GitLab Container Registry** (`$CI_REGISTRY_IMAGE/api` e `$CI_REGISTRY_IMAGE/web`), com tags imutáveis `sha-<short-sha>` e tags promovidas `:dev`, `:staging`, `:preprod`, `:prod`, `:vX.Y.Z-rc.N`, `:vX.Y.Z`, `:latest`.
- **Pacotes de Dependências:** NuGet.org (gerenciado centralmente em `Directory.Packages.props`) e npm Registry (`src/frontend/package-lock.json`).
- **Artefatos de Pipeline:** `vulnerable-packages.json` (1h), `test-results.trx` (7d), `dist/partnership-frontend/browser/` (1h), `playwright-report/` em caso de falha (7d).

## 4. Pontos em Aberto

- Nenhum ponto bloqueante aberto; evolução opcional de linter dedicado para Frontend (ESLint/Prettier) ou Renovate OSS pode ser priorizada via `/kaizen`.
