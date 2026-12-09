# Domain: Quota Subscription Campaigns

- **Domain:** `campaigns`
- **Status:** `Active`
- **Last Synced Story:** `#31`

## 1. Domain Overview
Manages the end-to-end lifecycle of equity quota subscription campaigns: from Admin creation and publication against available company treasury quotas, through Partner evaluation and interactive adhesion simulation, up to adhesion request submission and Admin approval/rejection with atomic Cap Table settlement.

## 2. Shared Actors, Entities & Cross-Cutting Rules
- **Actors:**
  - **`Admin` (`AdminOnly`):** Creates, edits (`Draft`), publishes (`Active`), and closes (`Closed`) campaigns; views all campaigns and details.
  - **`Partner` (`PartnerOrAdmin` + `partner_id` claim):** Views campaigns, simulates quota acquisitions on `Active` campaigns, and submits `Pending` adhesion requests.
- **Shared Entities (`src/Partnership.Domain/Campaigns/`):** `Campaign` (`Draft | Active | Closed`), `AdhesionRequest` (`Pending | Approved | Rejected`), linked to `CompanyEquity` and `Partner`.
- **Cross-Cutting Rules:**
  - Campaigns can never offer more quotas than `availableInTreasury` (`CompanyEquity.TotalAuthorized - Distributed - ReservedByActiveCampaigns`).
  - Campaign status transitions are strictly one-way: `Draft -> Active -> Closed`.
  - Submitting an `AdhesionRequest` creates a `Pending` record and does **not** decrement `remainingQuotas` or alter the Cap Table until approved.

## 3. Capabilities Map
| Capability | Spec File | Summary |
| :--- | :--- | :--- |
| **Campaign Management** | [`management.md`](./management.md) | Listing, filtering, creating, editing (`Draft`), publishing (`Active`), and closing (`Closed`) campaigns (`/campaigns`). |
| **Detail & Adhesion Simulator** | [`adhesion-simulator.md`](./adhesion-simulator.md) | Campaign terms view, real-time ownership/investment simulator, and `Pending` adhesion request submission (`/campaigns/:id`). |
| **Adhesion Approval Queue** | [`approval-queue.md`](./approval-queue.md) | Admin queue to review, approve (atomic campaign debit + Cap Table update), or reject `Pending` adhesion requests (`/approvals`). |
