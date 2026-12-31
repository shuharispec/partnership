---
type: project
created: 2026-12-05
updated: 2026-12-31
---

# PartnerShip Project Conventions

## Working Language
- **Working Language:** `pt-BR`
- Project-generated User Stories (Connextra + Delta + BDD Gherkin `Dado que / Quando / Então`), Living Feature Specs (`docs/features/`), and Kanban issues may be written in **pt-BR**, while code, technical identifiers, and Conventional Commits remain in **English**.

## Kanban Provider & Story Standards
- **Kanban Provider:** GitLab Free (`shuharispec/partnership`, Project ID `89630503`), CI profile `KANBAN_PROFILE=app` (`KANBAN_DEV_BRANCH=dev`).
- **DevOps Feature-Branch Promotion (`dev` + `main = Staging`):** Cut `feature|fix|chore/<id>-*` from clean `main` (never `dev`). Integrate into `dev` (`deploy:dev` -> `QABacklog`) while keeping the delivery branch alive during QA. Selectively promote `Done` branches into `main` (`deploy:staging` -> `StagingBacklog`) via `/release staging <ids>`, delete promoted branches, and sync `main -> dev`. Pre-release QA bugs cut `fix/<bug>` off `feature/<parent>` and close directly on retest; emergency Prod hotfixes cut `hotfix/<id>` off latest `vX.Y.Z` tag and back-merge into `main` and `dev`.
- **Living Feature Specs ("Photo"):** Permanent current behavior lives in `docs/features/` (elastic 2-level hierarchy, no inline `Related Stories` footer; history via `git log`). Never mutate `docs/features/` during `Refin`/`Prototype`; consolidate deltas during `/dev finish <id>` via `/refin sync <id>` (`fix/*`/`hotfix/*` only if business behavior changes) and inspect environments via `/photo` (`dev`=`origin/dev`, `staging`=`origin/main`, `preprod`=`v*-rc.*`, `prod`=`v*.*.*`).
- **Functional / Business Stories ("Delta"):** Follow `.gitlab/issue_templates/Feature.md` (Connextra + Target Feature Spec + `Delta on Current Behavior` + BDD Gherkin + Business Rules + Out of Scope).
- **Technical Stories / Chores:** Follow `.gitlab/issue_templates/Chore.md` (`Objective` + `Motivation / Impact` + `Checklist`).
- **Kit Mode:** `plugin` (ShuhariSpec `1.2.1` consumed via global plugin; zero kit replication).
- **Living Platform Architecture:** Canonical platform docs & ADRs live exclusively in `docs/architecture/` (`architecture.md`, topics `01`–`11`, `adr/ADR-001`..`ADR-005`), with live `PUBLIC-URLS` synced into `README.md` and `docs/architecture/08-environments-and-deploy.md`.
- **Delivery Process:** Follow `docs/delivery-process.md` and ShuhariSpec symmetric stage commands (`/idea`, `/refin`, `/photo`, `/proto`, `/dev`, `/qa`, `/release`, `/flow`).
