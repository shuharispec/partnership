---
id: ADR-004
title: "Topologia de Quatro Ambientes (Dev, Staging, PreProd, Prod) e Promoção a Custo Zero"
status: accepted
date: "2026-12-02"
deciders: ["TechLead", "DevOps"]
supersedes: null
---

# ADR-004: Topologia de Quatro Ambientes (Dev, Staging, PreProd, Prod) e Promoção a Custo Zero

## Contexto
Para simular um ciclo de entrega corporativo real — alinhado ao pipeline Kanban de 17 estágios (`Development/QA` → `StagingValidation` → `PreProdValidation` → `Closed`) — o **Partnership** precisa de quatro ambientes implantados distintos (**`Dev`**, **`Staging`**, **`PreProd`** e **`Prod`**) além do ambiente **`Local`**, mantendo estrita conformidade com **100% FOSS** e **custo `\$0`**.

## Decisão
1. **Definir 4 ambientes implantados (`Dev`, `Staging`, `PreProd`, `Prod`) + `Local`, alinhados a Feature-Branch Promotion (`dev` + `main = Staging`):**
   - **`Local`:** Desenvolvimento e testes unitários/E2E na branch `feature/<id>-*` (cortada de `main` limpo) via Docker Compose.
   - **`Dev` (`ASPNETCORE_ENVIRONMENT=Development`):** Disparado por `deploy:dev` na branch `dev`, promovendo código integrado para `QABacklog` enquanto mantém `feature/<id>-*` viva para promoção seletiva. Bugs pré-release de QA saem de `feature/<id>-*`, fazem merge de volta nela e reintegram em `dev`.
   - **`Staging` (`ASPNETCORE_ENVIRONMENT=Staging`):** Disparado por `deploy:staging` em `main` após merge seletivo de branches `Done` via `/release staging <ids>`, usando banco isolado `partnership_staging`, removendo branches promovidas e sincronizando `main → dev`.
   - **`PreProd` (`ASPNETCORE_ENVIRONMENT=PreProd`):** Configuração com paridade de produção (sem seed de usuários demo e sem OpenAPI/Scalar), com duas entradas: tags RC (`vX.Y.Z-rc.N` em `main`) ou fast-lane urgente (`hotfix/<id>-*` a partir da última tag `vX.Y.Z`, com back-merge obrigatório em `main` e `dev`).
   - **`Prod` (`ASPNETCORE_ENVIRONMENT=Production`):** Disparado por tags finais SemVer (`vX.Y.Z`), promovendo demandas `PreProdValidated` com a mesma imagem imutável, segredos rotacionados e `Auto-Migrate=false`.
2. **Garantir Build-Once, Promote-Everywhere:** A imagem Docker imutável (`sha-<commit>`) publicada no GitLab Container Registry é promovida entre `:dev`, `:staging`, `:preprod` e `:prod` via `docker buildx imagetools create` (zero rebuilds; apenas variáveis de ambiente variam).
3. **Manter hospedagem flexível a `\$0`:** Suporta stacks isolados via `scripts/deploy/env_up.py` (`partnership-dev`, `partnership-staging`, `partnership-preprod`, `partnership-prod`) com Cloudflare Tunnel opcional ou slots de PaaS gratuitos.

## Alternativas Consideradas
1. **Ambiente único de produção:** Simples, mas elimina gates realistas de release e métricas de Release Time.
2. **Quatro clusters cloud pagos:** Viola o princípio de custo `\$0`.
3. **Quatro ambientes isolados com imagens OCI imutáveis e Compose/Free-tier (Escolhida):** Paridade real a custo `\$0`.

## Consequências
- **Positivas:** Alinha infraestrutura, gates de CI/CD e Kanban de 17 estágios; preserva isolamento de bancos e imutabilidade de artefatos; mede com precisão o Release Time (`Done → Closed`).
- **Trade-offs / Riscos:** Tiers gratuitos de PaaS hibernam por ociosidade (cold starts aceitáveis para app de referência); múltiplos stacks locais exigem respeito ao orçamento `lite` (~250–350 MB/stack).
- **Tópicos Impactados:** `docs/architecture/07-cloud-and-infrastructure.md`, `docs/architecture/08-environments-and-deploy.md`, `docs/architecture/09-cicd-and-engineering-tools.md`
