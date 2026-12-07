# Spec — Issue #29: Campaigns (Listing, Creation & Publishing)

## 1. Overview
Campaign management screen (`/campaigns`) for the Partnership Portfolio MVP. Allows the Partnership Manager to list, filter, create, edit (`Draft`), publish (`Active`), and close (`Closed`) quota subscription campaigns.

**Approach:** **UI-First (`Prototype`)** — build and validate the Angular UI with `MockStateService` and isolated mock data before implementing the `.NET` Campaign API.

---

## 2. Data Contract (Frontend ↔ API)

```typescript
export type CampaignStatus = 'Draft' | 'Active' | 'Closed';

export interface Campaign {
  id: string;
  name: string;
  startDate: string; // ISO date YYYY-MM-DD
  endDate: string;   // ISO date YYYY-MM-DD
  totalQuotas: number;
  remainingQuotas: number;
  unitPrice: number;
  vestingMonths: number;
  lockUpMonths: number;
  status: CampaignStatus;
}
```

### Business Rules
* **Treasury Quota Validation:** Creating or publishing a campaign must ensure `totalQuotas <= availableInTreasury` (where `availableInTreasury` accounts for `CompanyEquity.TotalAuthorized - Distributed - ReservedByActiveCampaigns`).
* **Immutability After Publish:** Only `Draft` campaigns can be edited (`Name`, `Period`, `Total Quotas`, `Unit Price`, `Vesting`, `Lock-up`). Once published (`Active`), financial/quota parameters are locked and only the **Close** action is available.
* **Status Transitions:** `Draft` → `Active` → `Closed`.
* **Period Validation:** `endDate >= startDate` and `totalQuotas > 0` and `unitPrice > 0`.

---

## 3. Simplex DSL Prototype (`/campaigns`)

```simplex
Screen Campaigns (/campaigns) {
  Layout: AppShell(sidebar: active="Campaigns", topbar: title="Campaigns")

  Header {
    UiBreadcrumb(["Partnership", "Campaigns"])
    Title("Campaigns")
    UiButton(variant="primary", action="openCreateDrawer") { "+ New Campaign" }
  }

  Row(gap=md, cols=3) {
    UiStatCard(label="Total Campaigns", value=campaigns.length)
    UiStatCard(label="Active Campaigns", value=activeCount, tone="active")
    UiStatCard(label="Quotas Offered", value=totalOfferedQuotas, tone="brand")
  }

  UiCard(padding="none") {
    Toolbar {
      UiInput(type="search", placeholder="Search campaigns...")
      UiSelect(options=["All", "Draft", "Active", "Closed"])
    }
    UiTable(
      columns=["Name", "Period", "Quotas (Rem / Total)", "Unit Price", "Status", "Actions"],
      rows=filteredCampaigns
    )
  }

  UiDrawer(when="drawerOpen", title="Create / Edit Campaign") {
    UiInput(label="Campaign Name", required)
    UiDatepicker(label="Campaign Period", mode="range", required)
    Row(cols=2) {
      UiInput(label="Total Quotas", type="number", min=1, required)
      UiInput(label="Unit Price", mask="currency", required)
    }
    Row(cols=2) {
      UiInput(label="Vesting (months)", type="number", min=0)
      UiInput(label="Lock-up (months)", type="number", min=0)
    }
    Footer {
      UiButton(variant="secondary", action="closeDrawer") { "Cancel" }
      UiButton(variant="primary", type="submit") { "Save Draft" }
    }
  }
}
```

---

## 4. UI States (`MockStateService`)
* **Loading:** Skeleton rows in KPIs and `ui-table`.
* **Empty:** `ui-empty-state` with `"No campaigns found"` and CTA `"New Campaign"`.
* **Error:** `ui-alert` (`tone="error"`) with `"Retry"` action.
* **Filled:** Realistic mock campaigns across `Draft`, `Active`, and `Closed` statuses with live search & status filtering.

---

## 5. Acceptance Criteria (Prototype)
* Route `/campaigns` accessible and linked in `AppComponent` sidebar.
* Create/Edit `Draft` drawer validates required fields, period (`endDate >= startDate`), and treasury quota limit.
* **Publish** (`Draft` → `Active`) and **Close** (`Active` → `Closed`) actions require `UiConfirmService` confirmation and show `UiToastService` feedback.
* Once `Active`, the `Edit` action is disabled/hidden while `Close` and `View Details` remain available.
