# Spec — Issue #30: Campaign Detail & Adhesion Simulator

## 1. Overview
Campaign detail and quota adhesion simulator screen (`/campaigns/:id`) for the Partnership Portfolio MVP. Allows a **Partner** to review an `Active` campaign's terms, simulate a quota purchase (seeing total investment, incremental ownership `%`, and projected total ownership `%`), and submit an adhesion request (`Pending`).

**Approach:** **UI-First (`Prototype`)** — build and validate the Angular UI with `MockStateService` and isolated mock data before implementing the `.NET` Adhesion API.

---

## 2. Data Contract (Frontend ↔ API)

```typescript
export type AdhesionStatus = 'Pending' | 'Approved' | 'Rejected';

export interface AdhesionRequest {
  id: string;
  campaignId: string;
  partnerId: string;
  partnerName: string;
  requestedQuotas: number;
  unitPrice: number;
  totalAmount: number;
  status: AdhesionStatus;
  rejectionReason?: string;
  createdAt: string; // ISO timestamp
}

export interface CampaignDetailSimulation {
  campaign: Campaign; // from issue-29
  companyTotalAuthorized: number;
  partnerCurrentQuotas: number;
  hasPendingRequest: boolean;
  existingPendingRequest?: AdhesionRequest;
}
```

### Calculation Rules
* `totalAmount = requestedQuotas * campaign.unitPrice`
* `incrementalOwnershipPct = (requestedQuotas / companyTotalAuthorized) * 100` (rounded to 2 decimal places)
* `projectedTotalOwnershipPct = ((partnerCurrentQuotas + requestedQuotas) / companyTotalAuthorized) * 100` (rounded to 2 decimal places)

### Business Rules
* **Active Campaign Only:** The adhesion simulator and submission action are enabled **only** when `campaign.status === 'Active'` and `campaign.remainingQuotas > 0`. For `Draft` or `Closed` campaigns, display a read-only status banner and keep the simulator disabled.
* **Quota Bounds:** `requestedQuotas` must be an integer between `1` and `campaign.remainingQuotas`. Submitting `<= 0` or `> remainingQuotas` is blocked with inline validation feedback.
* **Block Duplicate Pending Requests:** A Partner cannot submit a new adhesion request for a campaign if they already have an open `Pending` request for that same campaign (`hasPendingRequest === true`). Display an informational banner showing the existing pending request and disable submission.
* **Initial Status:** Newly submitted requests are created with `status: 'Pending'` and do **not** decrement `remainingQuotas` or update the Cap Table until approved in the Approval Queue (Issue #31).

---

## 3. Simplex DSL Prototype (`/campaigns/:id`)

```simplex
Screen CampaignDetail (/campaigns/:id) {
  Layout: AppShell(sidebar: active="Campaigns", topbar: title="Campaign Detail")

  Header {
    UiBreadcrumb(["Partnership", "Campaigns", campaign.name])
    Title(campaign.name)
    UiBadge(status=campaign.status)
    UiButton(variant="secondary", action="backToCampaigns") { "Back to Campaigns" }
  }

  When(campaign.status !== "Active") {
    UiAlert(tone="warning") { "This campaign is not active. Simulation and adhesion requests are unavailable." }
  }

  When(hasPendingRequest) {
    UiAlert(tone="info") { "You already have a Pending adhesion request for this campaign." }
  }

  Row(gap=md, cols=[7, 5]) {
    UiCard(title="Campaign Terms & Availability") {
      MetricRow {
        Metric(label="Unit Price", value=formatCurrency(campaign.unitPrice))
        Metric(label="Available Quotas", value="${campaign.remainingQuotas} / ${campaign.totalQuotas}")
      }
      MetricRow {
        Metric(label="Period", value="${campaign.startDate} – ${campaign.endDate}")
        Metric(label="Vesting / Lock-up", value="${campaign.vestingMonths}m / ${campaign.lockUpMonths}m")
      }
      UiProgress(value=campaign.totalQuotas - campaign.remainingQuotas, max=campaign.totalQuotas)
    }

    UiCard(title="Adhesion Simulator") {
      UiInput(
        label="Quotas to Acquire",
        type="number",
        min=1,
        max=campaign.remainingQuotas,
        disabled=(campaign.status !== "Active" || hasPendingRequest),
        required
      )
      SummaryBox {
        Row { Label("Total Investment") Value(formatCurrency(totalAmount)) }
        Row { Label("Incremental Ownership") Value("${incrementalOwnershipPct}%") }
        Row { Label("Projected Total Ownership") Value("${projectedTotalOwnershipPct}%") }
      }
      UiButton(
        variant="primary",
        disabled=(!formValid || campaign.status !== "Active" || hasPendingRequest),
        action="confirmAndSubmitAdhesion"
      ) { "Request Adhesion" }
    }
  }
}
```

---

## 4. UI States (`MockStateService`)
* **Loading:** Skeleton blocks for campaign terms card and simulator card.
* **Empty / Not Found:** `ui-empty-state` when `:id` does not match any campaign, with CTA `"Back to Campaigns"`.
* **Error:** `ui-alert` (`tone="error"`) with `"Retry"` action.
* **Filled (`Active`):** Interactive simulator updating total investment, incremental `%`, and projected total `%` in real time.
* **Blocked (`Pending` exists or `Draft`/`Closed`):** Informational/warning `ui-alert` banner with disabled submission button.

---

## 5. Acceptance Criteria (Prototype)
* Route `/campaigns/:id` is accessible from the `View Details` action on `/campaigns`.
* Simulator computes `totalAmount`, `incrementalOwnershipPct`, and `projectedTotalOwnershipPct` in real time as `requestedQuotas` changes.
* Validation prevents `requestedQuotas < 1` or `requestedQuotas > campaign.remainingQuotas`.
* Submitting a valid request triggers `UiConfirmService`, creates a `Pending` request in `MockStateService`, shows `UiToastService` success feedback, and immediately blocks duplicate submission.
* `Draft` and `Closed` campaigns render read-only terms with a warning banner and disabled simulator.
