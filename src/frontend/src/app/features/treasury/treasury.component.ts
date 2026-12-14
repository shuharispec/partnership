import { Dialog } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ApiErrorTranslatorService } from '../../core/i18n/api-error-translator.service';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { firstValueFrom } from 'rxjs';
import {
  LotTransferRequest,
  QuotaLotDto,
  QuotaLotOwnerType,
  QuotaLotStatus,
  TreasuryIntakeRequest,
  TreasurySummaryDto,
  TreasuryWriteOffRequest
} from '../../core/models/treasury.models';
import { PartnerApiService } from '../../core/services/partner-api.service';
import { TreasuryService } from '../../core/services/treasury.service';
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
  UiEmptyStateComponent,
  UiInputComponent,
  UiSelectComponent,
  UiSelectOption,
  UiStatCardComponent,
  UiTableComponent,
  UiToastService
} from '../../shared/ui';
import { TreasuryIntakeDialogComponent } from './treasury-intake-dialog.component';
import {
  TreasuryLotDetailDialogComponent,
  TreasuryLotDetailDialogData,
  TreasuryLotDetailResult
} from './treasury-lot-detail-dialog.component';
import {
  TransferPartnerOption,
  TreasuryTransferDialogComponent,
  TreasuryTransferDialogData
} from './treasury-transfer-dialog.component';
import {
  TreasuryWriteOffDialogComponent,
  TreasuryWriteOffDialogData
} from './treasury-write-off-dialog.component';

type OwnerFilterValue = 'All' | QuotaLotOwnerType;
type StatusFilterValue = 'All' | QuotaLotStatus;

const EMPTY_SUMMARY: TreasurySummaryDto = {
  totalAuthorized: 0,
  inTreasury: 0,
  distributed: 0,
  reserved: 0,
  unreservedTreasury: 0
};

@Component({
  selector: 'app-treasury',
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
    UiEmptyStateComponent,
    UiInputComponent,
    UiSelectComponent,
    UiStatCardComponent,
    UiTableComponent
  ],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <ui-breadcrumb
            [items]="[{ label: 'Partnership', link: '/dashboard' }, { label: ('treasury.breadcrumb' | transloco) }]"
          />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">
            {{ 'treasury.title' | transloco }}
          </h1>
          <p class="text-sm text-ink-muted mt-1">
            {{ 'treasury.subtitle' | transloco }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <ui-button
            variant="primary"
            size="sm"
            [tooltip]="'treasury.newIntakeTooltip' | transloco"
            (clicked)="openIntakeDialog()"
          >
            {{ 'treasury.newIntakeBtn' | transloco }}
          </ui-button>
        </div>
      </header>

      @if (errorMessage()) {
        <ui-alert
          tone="error"
          [title]="'treasury.loadErrorTitle' | transloco"
          [message]="errorMessage()!"
          code="TREASURY_API_ERROR"
          [actionLabel]="'common.retry' | transloco"
          (actionClicked)="loadLots()"
        />
      }

      <section [attr.aria-label]="'treasury.summaryAria' | transloco" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ui-stat-card
          [label]="'treasury.kpi.totalAuthorized' | transloco"
          [value]="fmt.formatNumber(summary().totalAuthorized)"
          tone="brand"
          [loading]="isLoading()"
          [tooltip]="'treasury.kpi.totalAuthorizedTooltip' | transloco"
        />
        <ui-stat-card
          [label]="'treasury.kpi.inTreasury' | transloco"
          [value]="fmt.formatNumber(summary().inTreasury)"
          tone="active"
          [loading]="isLoading()"
          [tooltip]="'treasury.kpi.inTreasuryTooltip' | transloco"
        />
        <ui-stat-card
          [label]="'treasury.kpi.distributed' | transloco"
          [value]="fmt.formatNumber(summary().distributed)"
          [loading]="isLoading()"
          [tooltip]="'treasury.kpi.distributedTooltip' | transloco"
        />
        <ui-stat-card
          [label]="'treasury.kpi.reserved' | transloco"
          [value]="fmt.formatNumber(summary().reserved)"
          tone="pending"
          [loading]="isLoading()"
          [tooltip]="'treasury.kpi.reservedTooltip' | transloco"
        />
      </section>

      @if (!isLoading() && !errorMessage() && lots().length === 0 && ownerFilter() === 'All' && statusFilter() === 'All') {
        <ui-card>
          <ui-empty-state
            [title]="'treasury.empty.initialTitle' | transloco"
            [description]="'treasury.empty.initialDescription' | transloco"
            [actionLabel]="'treasury.newIntakeBtn' | transloco"
            (actionClicked)="openIntakeDialog()"
          />
        </ui-card>
      } @else {
        <ui-card [title]="'treasury.card.title' | transloco" [subtitle]="'treasury.card.subtitle' | transloco">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <ui-input
              id="treasury-search"
              type="search"
              [label]="'common.search' | transloco"
              [placeholder]="'treasury.filters.searchPlaceholder' | transloco"
              [ngModel]="searchTerm()"
              (ngModelChange)="searchTerm.set($event)"
            />
            <ui-select
              id="treasury-owner-filter"
              [label]="'treasury.filters.ownerType' | transloco"
              [options]="ownerFilterOptions"
              [ngModel]="ownerFilter()"
              (ngModelChange)="onOwnerFilterChange($event)"
            />
            <ui-select
              id="treasury-status-filter"
              [label]="'common.status' | transloco"
              [options]="statusFilterOptions"
              [ngModel]="statusFilter()"
              (ngModelChange)="onStatusFilterChange($event)"
            />
          </div>

          <ui-table
            [data]="filteredLots()"
            trackBy="id"
            [loading]="isLoading()"
            [emptyTitle]="'treasury.empty.filteredTitle' | transloco"
            [emptyDescription]="'treasury.empty.filteredDescription' | transloco"
            [pageSize]="10"
          >
            <ui-column key="ownerType" [header]="'treasury.table.owner' | transloco" [sortable]="true">
              <ng-template uiCell let-lot>
                <div class="flex flex-col gap-0.5">
                  <div class="flex items-center gap-1.5">
                    @if (lot.ownerType === 'Treasury') {
                      <ui-badge tone="brand">{{ 'enums.lotOwnerType.Treasury' | transloco }}</ui-badge>
                    } @else {
                      <span class="font-medium text-ink">{{ lot.partnerName || ('enums.lotOwnerType.Partner' | transloco) }}</span>
                    }
                    @if (lot.parentLotId) {
                      <ui-badge
                        tone="silver"
                        [tooltip]="lot.parentLotId"
                      >
                        {{ 'treasury.table.splitBadge' | transloco }}
                      </ui-badge>
                    }
                  </div>
                  <span class="font-mono text-[11px] text-ink-muted">{{ lot.id }}</span>
                </div>
              </ng-template>
            </ui-column>

            <ui-column key="origin" [header]="'treasury.table.origin' | transloco" [sortable]="true">
              <ng-template uiCell let-lot>
                <span class="text-sm text-ink">{{ ('enums.lotOrigin.' + lot.origin) | transloco }}</span>
              </ng-template>
            </ui-column>

            <ui-column key="acquisitionDate" [header]="'treasury.table.acquisitionDate' | transloco" [sortable]="true">
              <ng-template uiCell let-lot>
                <span class="font-mono text-xs text-ink-secondary">{{ fmt.formatDate(lot.acquisitionDate) }}</span>
              </ng-template>
            </ui-column>

            <ui-column key="totalQuotas" [header]="'treasury.table.quotas' | transloco" [numeric]="true" align="end" [sortable]="true">
              <ng-template uiCell let-lot>
                <div class="text-right">
                  <span class="font-mono tabular-nums font-semibold text-ink">
                    {{ fmt.formatNumber(lot.totalQuotas) }}
                  </span>
                  <span class="block text-[11px] text-ink-muted font-mono tabular-nums">
                    {{ fmt.formatNumber(lot.availableQuotas) }} {{ 'treasury.table.availShort' | transloco }}
                    @if ((lot.reservedByCampaigns ?? 0) > 0) {
                      · {{ fmt.formatNumber((lot.reservedByCampaigns ?? 0)) }} {{ 'treasury.table.cmpResShort' | transloco }}
                    }
                    @if (lot.lockedQuotas > 0) {
                      · {{ fmt.formatNumber(lot.lockedQuotas) }} {{ 'treasury.table.lockShort' | transloco }}
                    }
                  </span>
                </div>
              </ng-template>
            </ui-column>

            <ui-column key="unitAccountingValue" [header]="'treasury.table.unitValue' | transloco" [numeric]="true" align="end" [sortable]="true">
              <ng-template uiCell let-lot>
                <span class="font-mono tabular-nums text-xs text-ink">
                  {{ formatCurrency(lot.unitAccountingValue) }}
                </span>
              </ng-template>
            </ui-column>

            <ui-column key="status" [header]="'common.status' | transloco" [sortable]="true">
              <ng-template uiCell let-lot>
                <ui-badge [tone]="statusTone(lot.status)">
                  {{ ('enums.lotStatus.' + lot.status) | transloco }}
                </ui-badge>
              </ng-template>
            </ui-column>

            <ui-column key="actions" [header]="'common.actions' | transloco" align="end">
              <ng-template uiCell let-lot>
                <div class="flex items-center justify-end gap-2">
                  <ui-button
                    variant="secondary"
                    size="sm"
                    [tooltip]="'treasury.table.viewTooltip' | transloco"
                    (clicked)="openDetailDialog(lot)"
                  >
                    {{ 'treasury.table.view' | transloco }}
                  </ui-button>
                  @if (canTransfer(lot)) {
                    <ui-button
                      variant="primary"
                      size="sm"
                      [tooltip]="'treasury.table.transferTooltip' | transloco"
                      (clicked)="openTransferDialog(lot)"
                    >
                      {{ 'treasury.table.transfer' | transloco }}
                    </ui-button>
                  }
                  @if (canWriteOff(lot)) {
                    <ui-button
                      variant="danger"
                      size="sm"
                      [tooltip]="'treasury.table.writeOffTooltip' | transloco"
                      (clicked)="openWriteOffDialog(lot)"
                    >
                      {{ 'treasury.table.writeOff' | transloco }}
                    </ui-button>
                  }
                </div>
              </ng-template>
            </ui-column>
          </ui-table>
        </ui-card>
      }
    </div>
  `
})
export class TreasuryComponent implements OnInit {
  readonly fmt = inject(LocaleFormatService);
  private readonly treasuryService = inject(TreasuryService);
  private readonly partnerApi = inject(PartnerApiService);
  private readonly dialog = inject(Dialog);
  private readonly confirm = inject(UiConfirmService);
  private readonly toast = inject(UiToastService);

  readonly lots = signal<QuotaLotDto[]>([]);
  readonly summary = signal<TreasurySummaryDto>(EMPTY_SUMMARY);
  readonly activePartners = signal<readonly TransferPartnerOption[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly searchTerm = signal('');
  readonly ownerFilter = signal<OwnerFilterValue>('All');
  readonly statusFilter = signal<StatusFilterValue>('All');

  readonly ownerFilterOptions: readonly UiSelectOption[] = [
    { value: 'All', label: 'All Owners' },
    { value: 'Treasury', label: 'Treasury' },
    { value: 'Partner', label: 'Partner' }
  ];

  readonly statusFilterOptions: readonly UiSelectOption[] = [
    { value: 'All', label: 'All Statuses' },
    { value: 'Active', label: 'Active' },
    { value: 'Exhausted', label: 'Depleted' },
    { value: 'Cancelled', label: 'Cancelled' }
  ];

  readonly filteredLots = computed<QuotaLotDto[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    if (!term) {
      return this.lots();
    }

    return this.lots().filter((lot) => {
      const haystack = `${lot.id} ${lot.partnerName ?? ''} ${lot.origin} ${lot.notes ?? ''} ${lot.parentLotId ?? ''}`.toLowerCase();
      return haystack.includes(term);
    });
  });

  ngOnInit(): void {
    void this.loadLots();
    void this.loadActivePartners();
  }

  async loadLots(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const owner = this.ownerFilter() === 'All' ? undefined : (this.ownerFilter() as QuotaLotOwnerType);
    const status = this.statusFilter() === 'All' ? undefined : (this.statusFilter() as QuotaLotStatus);

    try {
      const response = await firstValueFrom(this.treasuryService.getLots(owner, status));
      this.summary.set(response.summary);
      this.lots.set(response.lots);
    } catch (err) {
      this.errorMessage.set(this.extractErrorMessage(err, 'Could not fetch quota lots from the server.'));
    } finally {
      this.isLoading.set(false);
    }
  }

  private async loadActivePartners(): Promise<void> {
    try {
      const page = await firstValueFrom(this.partnerApi.list({ status: 'Active', pageSize: 100 }));
      this.activePartners.set(
        page.items.map((p) => ({ id: p.id, name: p.name, email: p.email }))
      );
    } catch {
      // Non-blocking: partner selector can retry when Transfer dialog opens.
    }
  }

  onOwnerFilterChange(next: OwnerFilterValue): void {
    this.ownerFilter.set(next);
    void this.loadLots();
  }

  onStatusFilterChange(next: StatusFilterValue): void {
    this.statusFilter.set(next);
    void this.loadLots();
  }

  canTransfer(lot: QuotaLotDto): boolean {
    return lot.status === 'Active' && lot.availableQuotas > 0;
  }

  canWriteOff(lot: QuotaLotDto): boolean {
    return lot.ownerType === 'Treasury' && lot.status === 'Active' && lot.availableQuotas > 0;
  }

  statusTone(status: QuotaLotStatus): UiBadgeTone {
    switch (status) {
      case 'Active':
        return 'active';
      case 'Exhausted':
        return 'pending';
      case 'Cancelled':
        return 'danger';
    }
  }

  formatOrigin(origin: string): string {
    return origin === 'CapitalIncrease' ? 'Capital Increase' : origin;
  }

  formatCurrency(value: number): string {
    return this.fmt.formatCurrency(value);
  }

  async openIntakeDialog(): Promise<void> {
    const ref = this.dialog.open<TreasuryIntakeRequest | null>(TreasuryIntakeDialogComponent, {
      disableClose: false
    });
    const result = await firstValueFrom(ref.closed);
    if (!result) {
      return;
    }

    try {
      const created = await firstValueFrom(this.treasuryService.registerIntake(result));
      this.toast.success(
        `Registered intake of ${this.fmt.formatNumber(created.totalQuotas)} quotas.`
      );
      await this.loadLots();
    } catch (err) {
      this.toast.error(this.extractErrorMessage(err, 'Failed to register Treasury intake.'));
    }
  }

  async openDetailDialog(lot: QuotaLotDto): Promise<void> {
    let detailed = lot;
    try {
      detailed = await firstValueFrom(this.treasuryService.getLotById(lot.id));
    } catch {
      // Fallback to already-loaded row if detail fetch fails transiently.
    }

    const allLots = this.lots();
    const parentLot = detailed.parentLotId
      ? allLots.find((l) => l.id === detailed.parentLotId) ?? null
      : null;
    const childIdSet = new Set(detailed.childLotIds ?? []);
    const childLots =
      childIdSet.size > 0
        ? allLots.filter((l) => childIdSet.has(l.id))
        : allLots.filter((l) => l.parentLotId === detailed.id);

    const ref = this.dialog.open<TreasuryLotDetailResult | null, TreasuryLotDetailDialogData>(
      TreasuryLotDetailDialogComponent,
      { data: { lot: detailed, parentLot, childLots } }
    );
    const result = await firstValueFrom(ref.closed);
    if (!result) {
      return;
    }

    if (result.action === 'write-off') {
      await this.openWriteOffDialog(detailed);
    } else if (result.action === 'transfer') {
      await this.openTransferDialog(detailed);
    } else if (result.action === 'inspect') {
      const target = this.lots().find((l) => l.id === result.lotId);
      if (target) {
        await this.openDetailDialog(target);
      } else {
        try {
          const fetched = await firstValueFrom(this.treasuryService.getLotById(result.lotId));
          await this.openDetailDialog(fetched);
        } catch (err) {
          this.toast.error(this.extractErrorMessage(err, 'Could not load linked quota lot.'));
        }
      }
    }
  }

  async openTransferDialog(lot: QuotaLotDto): Promise<void> {
    if (!this.canTransfer(lot)) {
      return;
    }

    if (this.activePartners().length === 0) {
      await this.loadActivePartners();
    }

    const ref = this.dialog.open<LotTransferRequest | null, TreasuryTransferDialogData>(
      TreasuryTransferDialogComponent,
      {
        data: {
          lot,
          partners: this.activePartners(),
          unreservedTreasuryQuotas: this.summary().unreservedTreasury
        }
      }
    );
    const result = await firstValueFrom(ref.closed);
    if (!result) {
      return;
    }

    const isFull = result.quantity === lot.totalQuotas;
    const targetLabel =
      result.targetOwnerType === 'Treasury'
        ? 'Treasury'
        : this.activePartners().find((p) => p.id === result.targetPartnerId)?.name ?? 'Partner';

    const confirmed = await this.confirm.confirm({
      title: isFull ? 'Confirm Full Lot Transfer?' : 'Confirm Partial Lot Split?',
      message: isFull
        ? `Reassign all ${this.fmt.formatNumber(result.quantity)} quotas of ${lot.id} to ${targetLabel}?`
        : `Split ${this.fmt.formatNumber(result.quantity)} quotas from ${lot.id} into a new child lot for ${targetLabel}?`,
      confirmLabel: isFull ? 'Transfer Lot' : 'Split & Transfer'
    });

    if (!confirmed) {
      return;
    }

    try {
      const outcome = await firstValueFrom(this.treasuryService.transfer(lot.id, result));
      this.toast.success(
        outcome.eventType === 'Transfer'
          ? `Transferred ${this.fmt.formatNumber(result.quantity)} quotas to ${targetLabel}.`
          : `Split ${this.fmt.formatNumber(result.quantity)} quotas into child lot ${outcome.targetLot.id} for ${targetLabel}.`
      );
      await this.loadLots();
    } catch (err) {
      this.toast.error(this.extractErrorMessage(err, 'Failed to transfer quota lot.'));
    }
  }

  async openWriteOffDialog(lot: QuotaLotDto): Promise<void> {
    if (!this.canWriteOff(lot)) {
      return;
    }
    const ref = this.dialog.open<TreasuryWriteOffRequest | null, TreasuryWriteOffDialogData>(
      TreasuryWriteOffDialogComponent,
      {
        data: {
          lot,
          unreservedTreasuryQuotas: this.summary().unreservedTreasury
        }
      }
    );
    const result = await firstValueFrom(ref.closed);
    if (!result) {
      return;
    }

    try {
      await firstValueFrom(this.treasuryService.writeOff(lot.id, result));
      this.toast.success(
        `Written off ${this.fmt.formatNumber(result.quantity)} quotas.`
      );
      await this.loadLots();
    } catch (err) {
      this.toast.error(this.extractErrorMessage(err, 'Failed to write off Treasury quotas.'));
    }
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const detail = err.error?.detail;
      if (typeof detail === 'string' && detail.trim().length > 0) {
        return detail;
      }
      const title = err.error?.title;
      if (typeof title === 'string' && title.trim().length > 0) {
        return title;
      }
    }
    return fallback;
  }
}
