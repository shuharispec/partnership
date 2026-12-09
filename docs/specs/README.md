# Refinement Specifications (Transient Deltas)

Transient refinement specifications for complex issues live in this directory following the Git-Driven Branch-Prefix Lifecycle (`docs/delivery-process.md`):

- **Branch:** `refin/<issue-id>-<slug>`
- **Spec File:** `docs/specs/issue-<issue-id>.md`
- **Optional Prototyping Flag:** Include `needs-prototype: true` in the spec if UI/HTML prototyping (`ProtBacklog` -> `Prototype`) is required before `DevBacklog`.

## Relationship to Living Feature Specs (`docs/features/`)

- **`docs/specs/issue-<id>.md` is a transient Delta scratchpad** created during `Refin` for complex stories so upstream refinement never mutates `docs/features/` on `main` prematurely.
- During `Development` (on `feature/<id>-<slug>` or `fix/<id>-<slug>`), run `/refin sync <id>` to consolidate the implemented behavior into `docs/features/` and remove `docs/specs/issue-<id>.md` (Git history preserves it permanently).
