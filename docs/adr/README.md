# Architecture Decision Records (ADRs)

> **Parent:** [architecture.md](../../architecture.md)

This directory captures immutable records of significant architectural, tooling, and licensing decisions made in **Partnership**.

---

## Index

| ADR | Title | Status |
| :--- | :--- | :--- |
| [ADR-001](./001-foss-stack-and-license-policy.md) | 100% Permissive FOSS Stack & License Policy | Accepted |
| [ADR-002](./002-postgres-and-low-ram-containers.md) | PostgreSQL Alpine & Low-RAM Docker Compose Profiles | Accepted |
| [ADR-003](./003-gitlab-free-kanban-and-kpis.md) | GitLab Free 17-Stage Kanban & Standalone HTML KPI Dashboard | Accepted |
| [ADR-004](./004-environments-and-promotion-strategy.md) | Four-Environment Topology (`Dev`, `Staging`, `PreProd`, `Prod`) & `$0` Promotion Strategy | Accepted |
| [ADR-005](./005-gitlab-ci-cd-alignment.md) | Standardize CI/CD on GitLab CI & GitLab Container Registry | Accepted |

---

## ADR Template

When proposing a new decision, copy this template as `NNN-short-title.md`:

```markdown
# ADR-NNN: [Title]

## Status
Proposed | Accepted | Deprecated | Superseded by ADR-XXX

## Context
What problem or constraint prompted this decision?

## Decision
What did we decide to do?

## Consequences
### Positive
- ...

### Negative / Trade-offs
- ...
```
