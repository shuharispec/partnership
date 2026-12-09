---
type: project
created: 2026-12-05
updated: 2026-12-05
---

# PartnerShip Project Conventions

## Working Language
- **Working Language:** `en` (**English**)
- All User Stories (Connextra narrative + Delta + BDD Gherkin `Given / When / Then`), Living Feature Specs (`docs/features/`), GitLab Kanban issues, transient refinement specs (`docs/specs/issue-<id>.md`), code, commits, and documentation must be written in **English**.

## Kanban Provider & Story Standards
- **Kanban Provider:** GitLab Free (`wladimir_l_com/partnership`, Project ID `89630503`)
- **Living Feature Specs ("Photo"):** Permanent current behavior lives in `docs/features/` (elastic 2-level hierarchy). Never mutate `docs/features/` during `Refin`/`Prototype` on `main`; consolidate deltas on delivery branches via `/refin sync <id>` and inspect environments via `/refin photo` (`dev`=`main`, `staging`=`env/staging`, `preprod`=`v*-rc.*`, `prod`=`v*`).
- **Functional / Business Stories ("Delta"):** Follow `.gitlab/issue_templates/Feature.md` (Connextra + Target Feature Spec + `Delta on Current Behavior` + BDD Gherkin + Business Rules + Out of Scope).
- **Technical Stories / Chores:** Follow `.gitlab/issue_templates/Chore.md` (`Objective` + `Motivation / Impact` + `Checklist`).
- **Delivery Process:** Follow `docs/delivery-process.md` (17-stage Kanban flow + Git-Driven Branch-Prefix Lifecycle).
