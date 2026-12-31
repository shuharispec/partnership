---
topic: 11-finops-and-licensing
status: accepted
lastVerified: "2026-12-31"
openQuestions: []
---

# 11. FinOps e Licenciamento

> **Projeto:** `PartnerShip` | **Status:** `accepted` | **ADRs:** [ADR-001](./adr/ADR-001-foss-stack-and-license-policy.md), [ADR-002](./adr/ADR-002-postgres-and-low-ram-containers.md), [ADR-003](./adr/ADR-003-gitlab-free-kanban-and-kpis.md), [ADR-005](./adr/ADR-005-gitlab-ci-cd-alignment.md)

## 1. Controles de Custo Cloud e Orçamentos

- **Orçamento Alvo Estrito:** **`$0/mês`** para desenvolvimento local, CI/CD, registro de containers, gestão Kanban/KPIs e hospedagem de demonstração.
- **Eficiência de Recursos (Low-RAM Design):**
  - Limites explícitos de memória no `docker-compose.yml`: `postgres` `256m`, `api` `192m`, `web` `64m`, `cloudflared` `64m` (~250–350 MB em execução no modo `lite`), compatível com free tiers de 512 MB ou VPS Always-Free.
- **Otimização de Minutos de CI (GitLab Free — 400 min/mês):**
  - Rules por `changes:` por stack (`.dotnet-rules`, `.frontend-rules`, `.scripts-rules`), `interruptible: true`, cache de NuGet/npm, bloqueio de pipelines duplicadas em branch+MR e `frontend:e2e` como `manual` em feature branches.

## 2. Cotas de API e Rate Limits

- **Rate Limiting na API (`Program.cs`):**
  - Política fixa por IP nos endpoints públicos de autenticação (`/api/v1/auth/*`): padrão `10` requisições a cada `60s` (`RateLimiting__AuthPermitLimit` / `RateLimiting__AuthWindowSeconds`), protegendo recursos computacionais de hash de senha/JWT contra abuso.
- **Provedores de IA (`AI__Provider`):**
  - Padrão `Mock` (`$0`, zero chamadas externas) e suporte planejado a `Ollama` local (`$0`), evitando surpresas de faturamento por tokens.

## 3. Licenças de Terceiros e Assinaturas SaaS

- **Licença do Repositório:** **MIT License**.
- **Allowlist Estrita de Licenças FOSS (ADR-001):**
  - **Permitidas:** `MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `PostgreSQL`, `MPL-2.0`, `Unlicense` / `Public Domain`.
  - **Proibidas:** Dependências proprietárias ou source-available com restrição comercial (ex.: `SQL Server`, `FluentAssertions` v8+, planos comerciais de `MediatR`/`MassTransit`, serviços cloud pagos obrigatórios como Azure App Insights / Entra ID).
- **Verificação Automatizada no CI:** Job `dotnet:compliance` executa `scripts/ci/check_compliance.py` validando licenças NuGet e vulnerabilidades conhecidas a cada alteração backend.
- **Plataformas SaaS em Uso (Todas Free Tier — `$0`):**
  - **GitLab Free:** Git, MRs, Kanban 17 estágios, GitLab CI, GitLab Container Registry e GitLab Pages.
  - **Cloudflare Quick Tunnel (opcional):** Exposição HTTPS sem conta/custo para validação de ambientes.

## 4. Pontos em Aberto

- Nenhum ponto bloqueante aberto; qualquer nova dependência ou serviço pago exige ADR explícito antes da adoção.
