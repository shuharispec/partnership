import { Dialog } from '@angular/cdk/dialog';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ApiErrorTranslatorService } from '../../core/i18n/api-error-translator.service';
import { LanguageService } from '../../core/i18n/language.service';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { AdhesionQueueItem, AdhesionStatus } from '../../core/models/approval.models';
import { ApprovalApiService } from '../../core/services/approval-api.service';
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
    TranslocoPipe,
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
            [items]="[{ label: 'Partnership', link: '/dashboard' }, { label: ('approvals.breadcrumb' | transloco) }]"
          />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">{{ 'approvals.title' | transloco }}</h1>
          <p class="text-sm text-ink-muted mt-1">
            {{ 'approvals.subtitle' | transloco }}
          </p>
        </div>

        <ui-button
          variant="secondary"
          size="sm"
          [loading]="isLoading()"
          [tooltip]="'approvals.refreshTooltip' | transloco"
          (clicked)="loadQueue()"
        >
          {{ 'common.refresh' | transloco }}
        </ui-button>
      </header>

      @if (errorMessage()) {
        <ui-alert
          tone="error"
          [title]="'approvals.loadErrorTitle' | transloco"
          [message]="errorMessage()!"
          code="APPROVALS_API_ERROR"
          [actionLabel]="'common.retry' | transloco"
          (actionClicked)="loadQueue()"
        />
      }

      <section [attr.aria-label]="'approvals.summaryAria' | transloco" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ui-stat-card
          [label]="'approvals.kpi.pendingApprovals' | transloco"
          [value]="pendingCount()"
          tone="pending"
          [loading]="isLoading()"
          [tooltip]="'approvals.kpi.pendingApprovalsTooltip' | transloco"
        />
        <ui-stat-card
          [label]="'approvals.kpi.pendingQuotas' | transloco"
          [value]="pendingQuotasFormatted()"
          tone="brand"
          [loading]="isLoading()"
          [tooltip]="'approvals.kpi.pendingQuotasTooltip' | transloco"
        />
        <ui-stat-card
          [label]="'approvals.kpi.pendingInvestment' | transloco"
          [value]="pendingAmountFormatted()"
          [loading]="isLoading()"
          [tooltip]="'approvals.kpi.pendingInvestmentTooltip' | transloco"
        />
        <ui-stat-card
          [label]="'approvals.kpi.approvedRequests' | transloco"
          [value]="approvedCount()"
          tone="active"
          [loading]="isLoading()"
          [tooltip]="'approvals.kpi.approvedRequestsTooltip' | transloco"
        />
      </section>

      <ui-card padding="none">
        <div class="p-4 border-b border-edge flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between bg-canvas/50 rounded-t-xl">
          <div class="flex flex-col sm:flex-row gap-3 flex-1">
            <div class="w-full sm:w-72">
              <ui-input
                type="search"
                [placeholder]="'approvals.filters.searchPlaceholder' | transloco"
                [ariaLabel]="'approvals.filters.searchAria' | transloco"
                [ngModel]="searchTerm()"
                (ngModelChange)="searchTerm.set($event)"
              />
            </div>
            <div class="w-full sm:w-44">
              <ui-select
                [ariaLabel]="'approvals.filters.statusAria' | transloco"
                [options]="statusFilterOptions()"
                [ngModel]="statusFilter()"
                (ngModelChange)="onStatusFilterChange($event)"
              />
            </div>
            <div class="w-full sm:w-60">
              <ui-select
                [ariaLabel]="'approvals.filters.campaignAria' | transloco"
                [options]="campaignFilterOptions()"
                [ngModel]="campaignFilter()"
                (ngModelChange)="campaignFilter.set($event)"
              />
            </div>
          </div>

          <span class="text-xs text-ink-muted tabular-nums shrink-0">
            {{ 'approvals.filters.requestsCount' | transloco: { count: filteredItems().length } }}
          </span>
        </div>

        <ui-table
          [data]="filteredItems()"
          trackBy="id"
          [loading]="isLoading()"
          [emptyTitle]="'approvals.table.emptyTitle' | transloco"
          [emptyDescription]="'approvals.table.emptyDescription' | transloco"
        >
          <ui-column key="partnerName" [header]="'approvals.table.partner' | transloco" [sortable]="true">
            <ng-template uiCell let-row>
              <div>
                <p class="font-semibold text-ink">{{ row.partnerName }}</p>
                <p class="text-[11px] font-mono text-ink-muted">{{ row.partnerId }}</p>
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="campaignName" [header]="'approvals.table.campaign' | transloco" [sortable]="true">
            <ng-template uiCell let-row>
              <div class="space-y-0.5">
                <p class="font-medium text-ink">{{ row.campaignName }}</p>
                <div class="flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <span class="font-mono tabular-nums">
                    {{ 'approvals.table.remainingPrefix' | transloco }} {{ fmt.formatNumber(row.campaignRemainingQuotas) }}
                  </span>
                  @if (row.campaignStatus !== 'Active') {
                    <ui-badge tone="neutral" [tooltip]="'approvals.table.closedTooltip' | transloco">
                      {{ ('enums.campaignStatus.' + row.campaignStatus) | transloco }}
                    </ui-badge>
                  }
                </div>
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="requestedQuotas" [header]="'approvals.table.requestedQuotas' | transloco" [numeric]="true" align="end" [sortable]="true">
            <ng-template uiCell let-row>
              <div class="inline-flex flex-col items-end gap-1">
                <span class="font-mono tabular-nums font-medium text-ink">
                  {{ fmt.formatNumber(row.requestedQuotas) }}
                </span>
                @if (hasInsufficientBalance(row)) {
                  <ui-badge
                    tone="danger"
                    [tooltip]="'approvals.table.insufficientBalanceTooltip' | transloco"
                  >
                    {{ 'approvals.table.insufficientBalance' | transloco }}
                  </ui-badge>
                }
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="totalAmount" [header]="'approvals.table.totalAmount' | transloco" [numeric]="true" align="end" [sortable]="true">
            <ng-template uiCell let-row>
              <div class="text-right">
                <p class="font-mono tabular-nums font-medium text-ink">
                  {{ formatCurrency(row.totalAmount) }}
                </p>
                <p class="text-[11px] font-mono tabular-nums text-ink-muted">
                  {{ formatCurrency(row.unitPrice) }} {{ 'approvals.table.perQuota' | transloco }}
                </p>
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="status" [header]="'common.status' | transloco">
            <ng-template uiCell let-row>
              <div class="space-y-1">
                <ui-badge [tone]="statusBadgeTone(row.status)">
                  {{ ('enums.adhesionStatus.' + row.status) | transloco }}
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

          <ui-column key="createdAt" [header]="'approvals.table.submitted' | transloco">
            <ng-template uiCell let-row>
              <span class="font-mono text-xs tabular-nums text-ink-secondary">
                {{ formatDate(row.createdAt) }}
              </span>
            </ng-template>
          </ui-column>

          <ui-column key="actions" [header]="'common.actions' | transloco" align="end">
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
                    {{ 'approvals.actions.approve' | transloco }}
                  </ui-button>
                  <ui-button
                    variant="danger"
                    size="sm"
                    [disabled]="busyId() === row.id"
                    [tooltip]="'approvals.actions.rejectTooltip' | transloco"
                    (clicked)="rejectRequest(row)"
                  >
                    {{ 'approvals.actions.reject' | transloco }}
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
  private readonly transloco = inject(TranslocoService);
  private readonly apiErrors = inject(ApiErrorTranslatorService);
  private readonly lang = inject(LanguageService);
  readonly fmt = inject(LocaleFormatService);

  readonly statusFilterOptions = computed<readonly UiSelectOption[]>(() => {
    this.lang.translationTick();
    return [
      { label: this.transloco.translate('enums.adhesionStatus.Pending'), value: 'Pending' },
      { label: this.transloco.translate('enums.adhesionStatus.Approved'), value: 'Approved' },
      { label: this.transloco.translate('enums.adhesionStatus.Rejected'), value: 'Rejected' },
      { label: this.transloco.translate('approvals.filters.allStatuses'), value: 'All' }
    ];
  });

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
    this.lang.translationTick();
    const seen = new Map<string, string>();
    for (const item of this.items()) {
      seen.set(item.campaignId, item.campaignName);
    }
    return [
      { label: this.transloco.translate('approvals.filters.allCampaigns'), value: 'All' },
      ...Array.from(seen.entries()).map(([value, label]) => ({ label, value }))
    ];
  });

  readonly pendingQuotasFormatted = computed(() => {
    this.lang.translationTick();
    return this.fmt.formatNumber(this.pendingQuotas());
  });

  readonly pendingAmountFormatted = computed(() => {
    this.lang.translationTick();
    return this.formatCurrency(this.pendingAmount());
  });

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
        this.errorMessage.set(this.apiErrors.parse(err).message);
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
      return this.transloco.translate('approvals.actions.approveInactiveTooltip');
    }
    if (item.requestedQuotas > item.campaignRemainingQuotas) {
      return this.transloco.translate('approvals.actions.approveInsufficientTooltip', {
        remaining: this.fmt.formatNumber(item.campaignRemainingQuotas)
      });
    }
    return this.transloco.translate('approvals.actions.approveTooltip');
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
      title: this.transloco.translate('approvals.confirm.title'),
      message: this.transloco.translate('approvals.confirm.message', {
        quotas: this.fmt.formatNumber(item.requestedQuotas),
        amount: this.formatCurrency(item.totalAmount),
        partner: item.partnerName,
        campaign: item.campaignName
      }),
      confirmLabel: this.transloco.translate('approvals.confirm.confirmLabel'),
      cancelLabel: this.transloco.translate('common.cancel')
    });

    if (!accepted) {
      return;
    }

    this.busyId.set(item.id);
    this.api.approve(item.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(
          this.transloco.translate('approvals.toasts.approved', {
            quotas: this.fmt.formatNumber(item.requestedQuotas),
            partner: item.partnerName
          })
        );
        this.loadQueue();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(this.apiErrors.parse(err).message);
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
        this.toast.success(this.transloco.translate('approvals.toasts.rejected', { partner: item.partnerName }));
        this.loadQueue();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(this.apiErrors.parse(err).message);
      }
    });
  }

  formatCurrency(value: number): string {
    return this.fmt.formatCurrency(value);
  }

  formatDate(iso: string): string {
    return this.fmt.formatDate(iso);
  }
}
