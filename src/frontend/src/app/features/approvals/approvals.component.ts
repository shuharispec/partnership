import { Dialog } from '@angular/cdk/dialog';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdhesionQueueItem, AdhesionStatus } from '../../core/models/approval.models';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { parseApiError } from '../../core/utils/api-error.util';
import {
  UiAlertComponent,
  UiBadgeComponent,
  UiBadgeTone,
  UiBreadcrumbComponent,
  UiButtonComponent,
  UiCardComponent,
  UiCellDirective,
  UiColumnDirective,
  UiConfirmService,
  UiInputComponent,
  UiSelectComponent,
  UiSelectOption,
  UiStatCardComponent,
  UiTableComponent,
  UiToastService,
  UiTooltipDirective
} from '../../shared/ui';
import { RejectAdhesionDialogComponent } from './reject-adhesion-dialog.component';

type StatusFilterValue = 'All' | AdhesionStatus;

@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [
    FormsModule,
    UiAlertComponent,
    UiBadgeComponent,
    UiBreadcrumbComponent,
    UiButtonComponent,
    UiCardComponent,
    UiCellDirective,
    UiColumnDirective,
    UiInputComponent,
    UiSelectComponent,
    UiStatCardComponent,
    UiTableComponent,
    UiTooltipDirective
  ],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <ui-breadcrumb
            [items]="[{ label: 'Partnership', link: '/dashboard' }, { label: 'Approvals' }]"
          />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">Approval Queue</h1>
          <p class="text-sm text-ink-muted mt-1">
            Review, approve, or reject partner quota adhesion requests before updating campaign balance and Cap Table.
          </p>
        </div>

        <ui-button
          variant="secondary"
          size="sm"
          [loading]="isLoading()"
          tooltip="Reload adhesion requests from the server"
          (clicked)="loadQueue()"
        >
          Refresh
        </ui-button>
      </header>

      @if (errorMessage()) {
        <ui-alert
          tone="error"
          title="Failed to load approval queue"
          [message]="errorMessage()!"
          code="APPROVALS_API_ERROR"
          actionLabel="Retry"
          (actionClicked)="loadQueue()"
        />
      }

      <section aria-label="Approval Queue Summary" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ui-stat-card
          label="Pending Approvals"
          [value]="pendingCount()"
          tone="pending"
          [loading]="isLoading()"
          tooltip="Adhesion requests awaiting Admin review"
        />
        <ui-stat-card
          label="Pending Quotas"
          [value]="pendingQuotasFormatted()"
          tone="brand"
          [loading]="isLoading()"
          tooltip="Total quotas requested across all pending items"
        />
        <ui-stat-card
          label="Pending Investment"
          [value]="pendingAmountFormatted()"
          [loading]="isLoading()"
          tooltip="Aggregate financial volume awaiting approval"
        />
        <ui-stat-card
          label="Approved Requests"
          [value]="approvedCount()"
          tone="active"
          [loading]="isLoading()"
          tooltip="Adhesion requests already settled into Cap Table"
        />
      </section>

      <ui-card padding="none">
        <div class="p-4 border-b border-edge flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between bg-canvas/50 rounded-t-xl">
          <div class="flex flex-col sm:flex-row gap-3 flex-1">
            <div class="w-full sm:w-72">
              <ui-input
                type="search"
                placeholder="Search partner or campaign..."
                ariaLabel="Search partner or campaign"
                [ngModel]="searchTerm()"
                (ngModelChange)="searchTerm.set($event)"
              />
            </div>
            <div class="w-full sm:w-44">
              <ui-select
                ariaLabel="Filter by status"
                [options]="statusFilterOptions"
                [ngModel]="statusFilter()"
                (ngModelChange)="onStatusFilterChange($event)"
              />
            </div>
            <div class="w-full sm:w-60">
              <ui-select
                ariaLabel="Filter by campaign"
                [options]="campaignFilterOptions()"
                [ngModel]="campaignFilter()"
                (ngModelChange)="campaignFilter.set($event)"
              />
            </div>
          </div>

          <span class="text-xs text-ink-muted tabular-nums shrink-0">
            {{ filteredItems().length }} request(s)
          </span>
        </div>

        <ui-table
          [data]="filteredItems()"
          trackBy="id"
          [loading]="isLoading()"
          emptyTitle="No adhesion requests found"
          emptyDescription="There are no requests matching the selected filters."
        >
          <ui-column key="partnerName" header="Partner" [sortable]="true">
            <ng-template uiCell let-row>
              <div>
                <p class="font-semibold text-ink">{{ row.partnerName }}</p>
                <p class="text-[11px] font-mono text-ink-muted">{{ row.partnerId }}</p>
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="campaignName" header="Campaign" [sortable]="true">
            <ng-template uiCell let-row>
              <div class="space-y-0.5">
                <p class="font-medium text-ink">{{ row.campaignName }}</p>
                <div class="flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <span class="font-mono tabular-nums">
                    Rem: {{ row.campaignRemainingQuotas.toLocaleString('en-US') }}
                  </span>
                  @if (row.campaignStatus !== 'Active') {
                    <ui-badge tone="neutral" tooltip="Closed campaigns cannot accept new approvals">
                      {{ row.campaignStatus }}
                    </ui-badge>
                  }
                </div>
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="requestedQuotas" header="Requested Quotas" [numeric]="true" align="end" [sortable]="true">
            <ng-template uiCell let-row>
              <div class="inline-flex flex-col items-end gap-1">
                <span class="font-mono tabular-nums font-medium text-ink">
                  {{ row.requestedQuotas.toLocaleString('en-US') }}
                </span>
                @if (hasInsufficientBalance(row)) {
                  <ui-badge
                    tone="danger"
                    tooltip="Requested quotas exceed remaining campaign balance"
                  >
                    Insufficient balance
                  </ui-badge>
                }
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="totalAmount" header="Total Amount" [numeric]="true" align="end" [sortable]="true">
            <ng-template uiCell let-row>
              <div class="text-right">
                <p class="font-mono tabular-nums font-medium text-ink">
                  {{ formatCurrency(row.totalAmount) }}
                </p>
                <p class="text-[11px] font-mono tabular-nums text-ink-muted">
                  {{ formatCurrency(row.unitPrice) }} / quota
                </p>
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="status" header="Status">
            <ng-template uiCell let-row>
              <div class="space-y-1">
                <ui-badge [tone]="statusBadgeTone(row.status)">
                  {{ row.status }}
                </ui-badge>
                @if (row.status === 'Rejected' && row.rejectionReason) {
                  <p
                    class="text-[11px] text-ink-muted max-w-[200px] truncate cursor-help"
                    uiTooltip
                    [tooltip]="row.rejectionReason"
                    tooltipPosition="top"
                  >
                    {{ row.rejectionReason }}
                  </p>
                }
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="createdAt" header="Submitted">
            <ng-template uiCell let-row>
              <span class="font-mono text-xs tabular-nums text-ink-secondary">
                {{ formatDate(row.createdAt) }}
              </span>
            </ng-template>
          </ui-column>

          <ui-column key="actions" header="Actions" align="end">
            <ng-template uiCell let-row>
              @if (row.status === 'Pending') {
                <div class="inline-flex items-center justify-end gap-2">
                  <ui-button
                    variant="primary"
                    size="sm"
                    [disabled]="!canApprove(row) || busyId() === row.id"
                    [loading]="busyId() === row.id"
                    [tooltip]="approveTooltip(row)"
                    (clicked)="approveRequest(row)"
                  >
                    Approve
                  </ui-button>
                  <ui-button
                    variant="danger"
                    size="sm"
                    [disabled]="busyId() === row.id"
                    tooltip="Reject request with mandatory justification"
                    (clicked)="rejectRequest(row)"
                  >
                    Reject
                  </ui-button>
                </div>
              } @else {
                <span class="text-xs text-ink-muted">
                  {{ formatDate(row.updatedAt) }}
                </span>
              }
            </ng-template>
          </ui-column>
        </ui-table>
      </ui-card>
    </div>
  `
})
export class ApprovalsComponent implements OnInit {
  private readonly api = inject(ApprovalApiService);
  private readonly confirm = inject(UiConfirmService);
  private readonly toast = inject(UiToastService);
  private readonly dialog = inject(Dialog);

  readonly statusFilterOptions: readonly UiSelectOption[] = [
    { label: 'Pending', value: 'Pending' },
    { label: 'Approved', value: 'Approved' },
    { label: 'Rejected', value: 'Rejected' },
    { label: 'All statuses', value: 'All' }
  ];

  readonly items = signal<readonly AdhesionQueueItem[]>([]);
  readonly pendingCount = signal(0);
  readonly approvedCount = signal(0);
  readonly pendingQuotas = signal(0);
  readonly pendingAmount = signal(0);

  readonly isLoading = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly searchTerm = signal('');
  readonly statusFilter = signal<StatusFilterValue>('Pending');
  readonly campaignFilter = signal<string>('All');

  readonly campaignFilterOptions = computed<readonly UiSelectOption[]>(() => {
    const seen = new Map<string, string>();
    for (const item of this.items()) {
      seen.set(item.campaignId, item.campaignName);
    }
    return [
      { label: 'All campaigns', value: 'All' },
      ...Array.from(seen.entries()).map(([value, label]) => ({ label, value }))
    ];
  });

  readonly pendingQuotasFormatted = computed(() =>
    this.pendingQuotas().toLocaleString('en-US')
  );

  readonly pendingAmountFormatted = computed(() =>
    this.formatCurrency(this.pendingAmount())
  );

  readonly filteredItems = computed<readonly AdhesionQueueItem[]>(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();
    const campaignId = this.campaignFilter();

    return [...this.items()].filter((item) => {
      if (status !== 'All' && item.status !== status) {
        return false;
      }
      if (campaignId !== 'All' && item.campaignId !== campaignId) {
        return false;
      }
      if (query) {
        const matchesPartner = item.partnerName.toLowerCase().includes(query);
        const matchesCampaign = item.campaignName.toLowerCase().includes(query);
        if (!matchesPartner && !matchesCampaign) {
          return false;
        }
      }
      return true;
    });
  });

  ngOnInit(): void {
    this.loadQueue();
  }

  loadQueue(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.api.getQueue('All').subscribe({
      next: (summary) => {
        this.items.set(summary.items);
        this.pendingCount.set(summary.pendingCount);
        this.approvedCount.set(summary.approvedCount);
        this.pendingQuotas.set(summary.pendingQuotas);
        this.pendingAmount.set(summary.pendingAmount);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(parseApiError(err).message);
        this.isLoading.set(false);
      }
    });
  }

  onStatusFilterChange(next: string): void {
    this.statusFilter.set(next as StatusFilterValue);
  }

  hasInsufficientBalance(item: AdhesionQueueItem): boolean {
    return item.status === 'Pending' && item.requestedQuotas > item.campaignRemainingQuotas;
  }

  canApprove(item: AdhesionQueueItem): boolean {
    return (
      item.status === 'Pending' &&
      item.campaignStatus === 'Active' &&
      item.requestedQuotas <= item.campaignRemainingQuotas
    );
  }

  approveTooltip(item: AdhesionQueueItem): string {
    if (item.campaignStatus !== 'Active') {
      return 'Only requests from Active campaigns can be approved';
    }
    if (item.requestedQuotas > item.campaignRemainingQuotas) {
      return `Insufficient campaign balance (${item.campaignRemainingQuotas.toLocaleString('en-US')} remaining)`;
    }
    return 'Approve request, debit campaign balance, and update Cap Table';
  }

  statusBadgeTone(status: AdhesionStatus): UiBadgeTone {
    switch (status) {
      case 'Approved':
        return 'active';
      case 'Rejected':
        return 'danger';
      case 'Pending':
      default:
        return 'pending';
    }
  }

  async approveRequest(item: AdhesionQueueItem): Promise<void> {
    if (!this.canApprove(item)) {
      return;
    }

    const accepted = await this.confirm.confirm({
      title: 'Approve adhesion request?',
      message: `Approve ${item.requestedQuotas.toLocaleString('en-US')} quotas (${this.formatCurrency(item.totalAmount)}) for ${item.partnerName} in "${item.campaignName}"? This will debit the campaign balance and update the Cap Table.`,
      confirmLabel: 'Approve Adhesion',
      cancelLabel: 'Cancel'
    });

    if (!accepted) {
      return;
    }

    this.busyId.set(item.id);
    this.api.approve(item.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(
          `Approved ${item.requestedQuotas.toLocaleString('en-US')} quotas for ${item.partnerName}. Cap Table updated.`
        );
        this.loadQueue();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(parseApiError(err).message);
      }
    });
  }

  async rejectRequest(item: AdhesionQueueItem): Promise<void> {
    const ref = this.dialog.open<string | null, AdhesionQueueItem>(RejectAdhesionDialogComponent, {
      data: item,
      hasBackdrop: true,
      backdropClass: ['fixed', 'inset-0', 'bg-ink/40', 'backdrop-blur-[1px]'],
      panelClass: ['w-full', 'max-w-md', 'mx-4']
    });

    const reason = await firstValueFrom(ref.closed);
    if (!reason) {
      return;
    }

    this.busyId.set(item.id);
    this.api.reject(item.id, reason).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(`Rejected adhesion request for ${item.partnerName}.`);
        this.loadQueue();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(parseApiError(err).message);
      }
    });
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  }

  formatDate(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(new Date(iso));
  }
}
