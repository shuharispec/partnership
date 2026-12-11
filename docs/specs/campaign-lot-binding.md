# Refinement Spec — (New Issue, split from #39): Campaign Lot Binding & Lot-Backed Adhesion Settlement

> Rename to `docs/specs/issue-<id>.md` once the Kanban issue is created during `/refin finish 39`.

- **Parent / Dependency:** `#39` (requires `QuotaLot.ParentLotId` and `Split` primitive)
- **needs-prototype:** `true`
- **Fibonacci Estimate:** `sp:13` *(at the cap — reconciliation backfill may be split out if estimation grows)*
- **Target Living Feature Specs:** `docs/features/campaigns/management.md`, `docs/features/campaigns/approval-queue.md`, `docs/features/treasury.md`, `docs/features/cap-table.md`
- **Out of Scope:** Campaign types/rules engine and Vesting/Lock-up (`#40`), Partner self-service (`#41`), partial adhesion approval.

---

## 1. Locked Decisions (`/refin start 39`)

| Topic | Locked Decision |
| :--- | :--- |
| **Binding Optionality** | Optional. Campaigns without bound lots keep current aggregate Treasury validation (backward-compatible with existing campaigns and E2E). |
| **Per-Lot Allocation Cap** | Each binding stores `AllocatedQuotas`; `Σ AllocatedQuotas == campaign.TotalQuotas`. One large Treasury lot can be shared safely across multiple campaigns. |
| **Settlement on Approval** | Approving an adhesion on a bound campaign debits bound Treasury lot(s), creates `Partner` child lot(s) with `ParentLotId`, and links `SourceLotId` / `TargetLotId` on the `AdhesionAllocation` ledger entry. |
| **Prototype** | `needs-prototype: true` → route to `ProtBacklog`. |

## 2. Settlement & Reservation Decisions (Confirmed in `/refin plan 39`)

| Topic | Locked Decision | Rationale |
| :--- | :--- | :--- |
| **D1 — Unbound campaign settlement** | Unbound approvals **also** settle against Treasury lots, FIFO by `AcquisitionDate`, then `CreatedAt`, skipping capacity reserved by bound campaigns. | Today approvals never touch `QuotaLot`, so `/treasury` (lot-based) and `/dashboard` (Cap Table-based) already drift apart after any approval. |
| **D2 — Partner child lot values on adhesion** | `UnitAccountingValue = campaign.UnitPrice`, `AcquisitionDate = approval UTC date`, `Origin` inherited from source lot, `ParentLotId = source lot`. | The partner acquired at the campaign price on the approval date; lineage keeps the origin history. |
| **D3 — Reservation model** | Computed, not stored: `lotFree = AvailableQuotas − Σ (AllocatedQuotas − ConsumedQuotas)` over `Draft` + `Active` campaigns bound to the lot. No change to `QuotaLot` balance fields. | Keeps `BR-01` intact; drafts can't double-book a lot. |
| **D4 — Historical reconciliation** | Idempotent seeder step: for each partner where `CapTableEntry.Quotas > Σ Partner lot totals`, create a `Partner` lot (`Origin = Adjustment`) debiting Treasury lots FIFO. | Makes pre-existing approved adhesions lot-backed and transferable via `#39`. |

---

## 3. Domain Model Delta
- **New entity `CampaignLot`** (`campaign_lots`): `Id`, `CampaignId` (FK), `QuotaLotId` (FK, `ON DELETE RESTRICT`), `AllocatedQuotas` (`> 0`), `ConsumedQuotas` (`>= 0`, `<= AllocatedQuotas`), `CreatedAt`, `UpdatedAt`; unique `(campaign_id, quota_lot_id)`.
- **Invariant:** for bound campaigns, `Σ (AllocatedQuotas − ConsumedQuotas) == Campaign.RemainingQuotas`.
- **`Campaign`:** `ReplaceLotBindings(...)` allowed only in `Draft` (`campaign.not_draft`).

## 4. API Delta
- `POST /api/v1/campaigns` and `PUT /api/v1/campaigns/{id}` accept optional `lotAllocations: [{ lotId, allocatedQuotas }]` (replace semantics, `Draft` only).
- Validation (`422`): `campaign.lot_allocation_mismatch` (`Σ != totalQuotas`), `campaign.lot_not_treasury`, `campaign.lot_not_active`, `campaign.lot_insufficient_free`, duplicate `lotId` (`400`).
- `POST /api/v1/campaigns/{id}/publish` revalidates bound lot free capacity (excluding the campaign's own allocations).
- `GET /api/v1/campaigns/{id}` returns `boundLots[]` (`lotId`, `origin`, `acquisitionDate`, `allocated`, `consumed`, `remaining`).
- `POST /api/v1/adhesions/{id}/approve`: settles across bound lots (ordered by `AcquisitionDate`, `CreatedAt`), one `AdhesionAllocation` ledger entry per source-lot slice.
- `POST /api/v1/treasury/lots/{id}/write-off` and `/transfer`: additionally enforce `quantity <= lotFree` (`quotalot.reserved_by_campaign`).

## 5. UI Delta (Prototype First)
- `/campaigns` Draft drawer: optional **Bind treasury lots** section (`ui-table` of available Treasury lots with free capacity + per-row allocation input, live `Σ allocated / totalQuotas` indicator).
- Campaign detail: **Bound lots** panel (allocated / consumed / remaining).
- `/treasury` lot detail: **Campaign reservations** list.

## 6. Acceptance Criteria (Gherkin)
1. **Bind lots to Draft:** Given a `Draft` campaign (`totalQuotas = 1,000`) and Treasury lots with enough free capacity, When the Admin allocates `600` from lot A and `400` from lot B, Then the bindings persist and lot A/B free capacity drops accordingly.
2. **Allocation mismatch rejected:** When `Σ allocated != totalQuotas`, Then `422 campaign.lot_allocation_mismatch` and nothing persists.
3. **Approval settles against bound lots:** Given an `Active` bound campaign and a `Pending` adhesion of `700`, When approved, Then lot A is debited `600` and lot B `100`, two `Partner` child lots are created, two `AdhesionAllocation` ledger entries reference source/target lots, and Cap Table increases by `700` — atomically.
4. **Reserved capacity protected:** Given lot A has `200` reserved by an `Active` campaign, When an Admin tries to write off or transfer more than `lotFree`, Then `422 quotalot.reserved_by_campaign`.
5. **Unbound campaign unchanged for validation:** Given a campaign with no bound lots, Then create/publish validation uses aggregate Treasury availability exactly as today.
