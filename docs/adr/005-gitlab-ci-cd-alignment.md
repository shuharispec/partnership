# ADR-005: Standardize CI/CD on GitLab CI & GitLab Container Registry

## Status
Accepted

## Context
Early planning documents (`architecture.md` and `docs/management.md`) referenced **GitHub Actions** and **GitHub Container Registry (`ghcr.io`)**, while the active repository, 17-stage Kanban Issue Board (`ADR-003`), Merge Requests, and automated `kanban:sync` pipeline live on **GitLab Free** (`wladimir_l_com/partnership`).

Splitting repository hosting/Kanban on GitLab and CI/CD on GitHub creates unnecessary mirroring friction, duplicate secrets, and disconnected MR/pipeline gates.

## Decision
1. **Standardize CI/CD on GitLab CI (`.gitlab-ci.yml`)** for all build, unit/integration test, vulnerability/license scan, Docker image build, E2E, and Kanban sync jobs.
2. **Publish container images to GitLab Container Registry (`registry.gitlab.com/wladimir_l_com/partnership`)** on SemVer release tags (`vX.Y.Z-rc.N`, `vX.Y.Z`), free on GitLab Free.
3. **Keep pipelines zero-secret for core build/test stages** so contributors and forks run build/test checks out of the box (only `kanban:sync` uses an optional masked `KANBAN_BOT_TOKEN` with `allow_failure: true`).

## Consequences

### Positive
- Single platform (`GitLab Free`) unifies Git, Merge Requests, 17-stage Kanban, CI/CD pipelines, and Container Registry at `$0`.
- MR quality gates and `kanban:sync` automation run natively inside the same `.gitlab-ci.yml`.
- Eliminates dual-platform mirroring overhead.

### Negative / Trade-offs
- GitLab Free shared runners include a monthly compute-minute quota (400 min/month on SaaS Free); heavy `Testcontainers`/Playwright jobs should run selectively (on MRs to `main`, `main` pushes, and release tags) to stay comfortably within quota.
