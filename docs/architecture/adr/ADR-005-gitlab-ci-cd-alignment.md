---
id: ADR-005
title: "Padronização de CI/CD no GitLab CI e GitLab Container Registry"
status: accepted
date: "2026-12-03"
deciders: ["TechLead", "DevOps"]
supersedes: null
---

# ADR-005: Padronização de CI/CD no GitLab CI e GitLab Container Registry

## Contexto
Documentos iniciais de planejamento mencionavam **GitHub Actions** e **GitHub Container Registry (`ghcr.io`)**, enquanto o repositório ativo, o Kanban de 17 estágios (`ADR-003`), os Merge Requests e a automação `kanban:sync` operam no **GitLab Free**.

Dividir código/Kanban no GitLab e CI/CD no GitHub geraria atrito de espelhamento, duplicação de segredos e gates desconectados dos MRs.

## Decisão
1. **Padronizar CI/CD no GitLab CI (`.gitlab-ci.yml`)** para build, testes unitários/E2E, auditoria de licenças e vulnerabilidades, build/publicação de imagens Docker, promoção entre ambientes, GitLab Pages (KPI) e `kanban:sync`.
2. **Publicar imagens imutáveis no GitLab Container Registry (`$CI_REGISTRY_IMAGE/api` e `$CI_REGISTRY_IMAGE/web`)** gratuitamente no GitLab Free.
3. **Manter pipelines core sem segredos obrigatórios** para que contribuidores e forks executem build, testes e compliance sem credenciais externas (apenas `kanban:sync` usa opcionalmente `KANBAN_BOT_TOKEN` mascarado com `allow_failure: true`).

## Alternativas Consideradas
1. **GitHub Actions + GitLab Repo:** Espelhamento complexo e status checks desconectados.
2. **GitLab CI + GitLab Container Registry nativos (Escolhida):** Plataforma única a custo `\$0`.

## Consequências
- **Positivas:** Plataforma única unifica Git, MRs, Kanban, CI/CD, Container Registry e Pages a `\$0`; gates nativos no mesmo `.gitlab-ci.yml`.
- **Trade-offs / Riscos:** Shared runners do GitLab Free possuem cota de 400 min/mês; jobs pesados (E2E/Docker) usam `changes:` rules seletivas e `manual` em feature branches para preservar a cota.
- **Tópicos Impactados:** `docs/architecture/08-environments-and-deploy.md`, `docs/architecture/09-cicd-and-engineering-tools.md`, `docs/architecture/11-finops-and-licensing.md`
