import { Dialog } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
import {
  MockStateService,
  PROTOTYPE_VIEW_STATES,
  PrototypeViewState
} from '../../shared/services/mock-state.service';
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
  TreasuryTransferDialogComponent,
  TreasuryTransferDialogData
} from './treasury-transfer-dialog.component';
import {
  TreasuryWriteOffDialogComponent,
  TreasuryWriteOffDialogData
} from './treasury-write-off-dialog.component';
import {
  MOCK_ACTIVE_CAMPAIGN_RESERVED,
  MOCK_TREASURY_PARTNERS,
  applyMockLotTransfer,
  computeTreasurySummary,
  createInitialMockTreasuryLots,
  getChildLots
} from './treasury.mock';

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
            [items]="[{ label: 'Partnership', link: '/dashboard' }, { label: 'Treasury' }]"
          />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">
            Treasury &amp; Quota Lots
          </h1>
          <p class="text-sm text-ink-muted mt-1">
            Control authorized equity lots, register treasury intakes, transfer or split lots, and perform audited write-offs.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <!-- Prototype-only state switcher (strip before QABacklog) -->
          <div class="w-40">
            <ui-select
              id="treasury-proto-state"
              ariaLabel="Prototype View State"
              [options]="protoStateOptions"
              [ngModel]="mockState.state()"
              (ngModelChange)="onProtoStateChange($event)"
            />
          </div>
          <ui-button
            variant="primary"
            size="sm"
            tooltip="Register a new Treasury quota intake (aporte)"
            (clicked)="openIntakeDialog()"
          >
            + New Intake
          </ui-button>
        </div>
      </header>

      @if (errorMessage()) {
        <ui-alert
          tone="error"
          title="Failed to load Treasury lots"
          [message]="errorMessage()!"
          code="treasury.load_failed"
          actionLabel="Retry"
          (actionClicked)="retryLoad()"
        />
      }

      <section aria-label="Treasury Equity Summary" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ui-stat-card
          label="Total Authorized"
          [value]="summary().totalAuthorized.toLocaleString('en-US')"
          tone="brand"
          [loading]="isLoading()"
          tooltip="Sum of totalQuotas across all active/exhausted lots"
        />
        <ui-stat-card
          label="In Treasury"
          [value]="summary().inTreasury.toLocaleString('en-US')"
          tone="active"
          [loading]="isLoading()"
          tooltip="Total quotas currently held in Treasury lots"
        />
        <ui-stat-card
          label="Distributed"
          [value]="summary().distributed.toLocaleString('en-US')"
          [loading]="isLoading()"
          tooltip="Total quotas allocated across Partner lots"
        />
        <ui-stat-card
          label="Reserved"
          [value]="summary().reserved.toLocaleString('en-US')"
          tone="pending"
          [loading]="isLoading()"
          tooltip="Quotas reserved by active campaigns or locked"
        />
      </section>

      @if (!isLoading() && !errorMessage() && activeLots().length === 0 && ownerFilter() === 'All' && statusFilter() === 'All') {
        <ui-card>
          <ui-empty-state
            title="No quota lots registered yet"
            description="Register your first Treasury quota intake (aporte) to initialize authorized equity stock."
            actionLabel="+ New Intake"
            (actionClicked)="openIntakeDialog()"
          />
        </ui-card>
      } @else {
        <ui-card title="Quota Lots" subtitle="Filter by owner type, status, or search by partner, origin, or notes">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <ui-input
              id="treasury-search"
              type="search"
              label="Search"
              placeholder="Lot ID, partner, origin, or notes..."
              [ngModel]="searchTerm()"
              (ngModelChange)="searchTerm.set($event)"
            />
            <ui-select
              id="treasury-owner-filter"
              label="Owner Type"
              [options]="ownerFilterOptions"
              [ngModel]="ownerFilter()"
              (ngModelChange)="ownerFilter.set($event)"
            />
            <ui-select
              id="treasury-status-filter"
              label="Status"
              [options]="statusFilterOptions"
              [ngModel]="statusFilter()"
              (ngModelChange)="statusFilter.set($event)"
            />
          </div>

          <ui-table
            [data]="filteredLots()"
            trackBy="id"
            [loading]="isLoading()"
            emptyTitle="No matching quota lots"
            emptyDescription="Adjust your filters or register a new Treasury intake."
            [pageSize]="10"
          >
            <ui-column key="ownerType" header="Owner" [sortable]="true">
              <ng-template uiCell let-lot>
                <div class="flex flex-col gap-0.5">
                  <div class="flex items-center gap-1.5">
                    @if (lot.ownerType === 'Treasury') {
                      <ui-badge tone="brand">Treasury</ui-badge>
                    } @else {
                      <span class="font-medium text-ink">{{ lot.partnerName || 'Partner' }}</span>
                    }
                    @if (lot.parentLotId) {
                      <ui-badge
                        tone="silver"
                        [tooltip]="'Split from parent lot ' + lot.parentLotId"
                      >
                        Split
                      </ui-badge>
                    }
                  </div>
                  <span class="font-mono text-[11px] text-ink-muted">{{ lot.id }}</span>
                </div>
              </ng-template>
            </ui-column>

            <ui-column key="origin" header="Origin" [sortable]="true">
              <ng-template uiCell let-lot>
                <span class="text-sm text-ink">{{ formatOrigin(lot.origin) }}</span>
              </ng-template>
            </ui-column>

            <ui-column key="acquisitionDate" header="Acquisition Date" [sortable]="true">
              <ng-template uiCell let-lot>
                <span class="font-mono text-xs text-ink-secondary">{{ lot.acquisitionDate }}</span>
              </ng-template>
            </ui-column>

            <ui-column key="totalQuotas" header="Quotas" [numeric]="true" align="end" [sortable]="true">
              <ng-template uiCell let-lot>
                <div class="text-right">
                  <span class="font-mono tabular-nums font-semibold text-ink">
                    {{ lot.totalQuotas.toLocaleString('en-US') }}
                  </span>
                  <span class="block text-[11px] text-ink-muted font-mono tabular-nums">
                    {{ lot.availableQuotas.toLocaleString('en-US') }} avail
                    @if (lot.lockedQuotas > 0) {
                      · {{ lot.lockedQuotas.toLocaleString('en-US') }} lock
                    }
                    @if (lot.inNegotiationQuotas > 0) {
                      · {{ lot.inNegotiationQuotas.toLocaleString('en-US') }} res
                    }
                  </span>
                </div>
              </ng-template>
            </ui-column>

            <ui-column key="unitAccountingValue" header="Unit Value" [numeric]="true" align="end" [sortable]="true">
              <ng-template uiCell let-lot>
                <span class="font-mono tabular-nums text-xs text-ink">
                  {{ formatCurrency(lot.unitAccountingValue) }}
                </span>
              </ng-template>
            </ui-column>

            <ui-column key="status" header="Status" [sortable]="true">
              <ng-template uiCell let-lot>
                <ui-badge [tone]="statusTone(lot.status)">{{ lot.status }}</ui-badge>
              </ng-template>
            </ui-column>

            <ui-column key="actions" header="Actions" align="end">
              <ng-template uiCell let-lot>
                <div class="flex items-center justify-end gap-2">
                  <ui-button
                    variant="secondary"
                    size="sm"
                    tooltip="Inspect lot breakdown, lineage, and audit history"
                    (clicked)="openDetailDialog(lot)"
                  >
                    View
                  </ui-button>
                  @if (canTransfer(lot)) {
                    <ui-button
                      variant="primary"
                      size="sm"
                      tooltip="Transfer or split available quotas from this lot"
                      (clicked)="openTransferDialog(lot)"
                    >
                      Transfer
                    </ui-button>
                  }
                  @if (canWriteOff(lot)) {
                    <ui-button
                      variant="danger"
                      size="sm"
                      tooltip="Cancel available quotas from this Treasury lot"
                      (clicked)="openWriteOffDialog(lot)"
                    >
                      Write-Off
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
export class TreasuryComponent {
  readonly mockState = inject(MockStateService);
  private readonly dialog = inject(Dialog);
  private readonly confirm = inject(UiConfirmService);
  private readonly toast = inject(UiToastService);

  private readonly mockLots = signal<QuotaLotDto[]>(createInitialMockTreasuryLots());

  readonly searchTerm = signal('');
  readonly ownerFilter = signal<OwnerFilterValue>('All');
  readonly statusFilter = signal<StatusFilterValue>('All');

  readonly protoStateOptions: readonly UiSelectOption[] = PROTOTYPE_VIEW_STATES.map((state) => ({
    value: state,
    label: `State: ${state}`
  }));

  readonly ownerFilterOptions: readonly UiSelectOption[] = [
    { value: 'All', label: 'All Owners' },
    { value: 'Treasury', label: 'Treasury' },
    { value: 'Partner', label: 'Partner' }
  ];

  readonly statusFilterOptions: readonly UiSelectOption[] = [
    { value: 'All', label: 'All Statuses' },
    { value: 'Active', label: 'Active' },
    { value: 'Exhausted', label: 'Exhausted' },
    { value: 'Cancelled', label: 'Cancelled' }
  ];

  readonly isLoading = computed(() => this.mockState.state() === 'loading');

  readonly errorMessage = computed<string | null>(() =>
    this.mockState.state() === 'error'
      ? 'Could not fetch quota lots from the server (simulated prototype error).'
      : null
  );

  readonly activeLots = computed<QuotaLotDto[]>(() =>
    this.mockState.state() === 'filled' ? this.mockLots() : []
  );

  readonly summary = computed<TreasurySummaryDto>(() => {
    if (this.mockState.state() !== 'filled') {
      return EMPTY_SUMMARY;
    }
    return computeTreasurySummary(this.mockLots(), MOCK_ACTIVE_CAMPAIGN_RESERVED);
  });

  readonly filteredLots = computed<QuotaLotDto[]>(() => {
    const owner = this.ownerFilter();
    const status = this.statusFilter();
    const term = this.searchTerm().trim().toLowerCase();

    return this.activeLots().filter((lot) => {
      if (owner !== 'All' && lot.ownerType !== owner) {
        return false;
      }
      if (status !== 'All' && lot.status !== status) {
        return false;
      }
      if (!term) {
        return true;
      }
      const haystack = `${lot.id} ${lot.partnerName ?? ''} ${lot.origin} ${lot.notes ?? ''} ${lot.parentLotId ?? ''}`.toLowerCase();
      return haystack.includes(term);
    });
  });

  onProtoStateChange(next: PrototypeViewState): void {
    this.mockState.setState(next);
  }

  retryLoad(): void {
    this.mockState.setState('filled');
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
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  async openIntakeDialog(): Promise<void> {
    const ref = this.dialog.open<TreasuryIntakeRequest | null>(TreasuryIntakeDialogComponent, {
      disableClose: false
    });
    const result = await firstValueFrom(ref.closed);
    if (!result) {
      return;
    }

    const now = new Date().toISOString();
    const nextLot: QuotaLotDto = {
      id: `LOT-TRS-${String(this.mockLots().length + 1).padStart(3, '0')}`,
      ownerType: 'Treasury',
      partnerId: null,
      partnerName: null,
      totalQuotas: result.totalQuotas,
      availableQuotas: result.totalQuotas,
      lockedQuotas: 0,
      inNegotiationQuotas: 0,
      unitAccountingValue: result.unitAccountingValue,
      acquisitionDate: result.acquisitionDate,
      origin: result.origin,
      status: 'Active',
      notes: result.notes,
      parentLotId: null,
      createdAt: now,
      updatedAt: now
    };

    this.mockLots.update((lots) => [nextLot, ...lots]);
    this.mockState.setState('filled');
    this.toast.success(`Registered intake of ${nextLot.totalQuotas.toLocaleString('en-US')} quotas.`);
  }

  async openDetailDialog(lot: QuotaLotDto): Promise<void> {
    const allLots = this.mockLots();
    const parentLot = lot.parentLotId ? allLots.find((l) => l.id === lot.parentLotId) ?? null : null;
    const childLots = getChildLots(allLots, lot.id);

    const ref = this.dialog.open<TreasuryLotDetailResult | null, TreasuryLotDetailDialogData>(
      TreasuryLotDetailDialogComponent,
      { data: { lot, parentLot, childLots } }
    );
    const result = await firstValueFrom(ref.closed);
    if (!result) {
      return;
    }

    if (result.action === 'write-off') {
      await this.openWriteOffDialog(lot);
    } else if (result.action === 'transfer') {
      await this.openTransferDialog(lot);
    } else if (result.action === 'inspect') {
      const target = this.mockLots().find((l) => l.id === result.lotId);
      if (target) {
        await this.openDetailDialog(target);
      }
    }
  }

  async openTransferDialog(lot: QuotaLotDto): Promise<void> {
    if (!this.canTransfer(lot)) {
      return;
    }

    const ref = this.dialog.open<LotTransferRequest | null, TreasuryTransferDialogData>(
      TreasuryTransferDialogComponent,
      {
        data: {
          lot,
          partners: MOCK_TREASURY_PARTNERS,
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
        : MOCK_TREASURY_PARTNERS.find((p) => p.id === result.targetPartnerId)?.name ?? 'Partner';

    const confirmed = await this.confirm.confirm({
      title: isFull ? 'Confirm Full Lot Transfer?' : 'Confirm Partial Lot Split?',
      message: isFull
        ? `Reassign all ${result.quantity.toLocaleString('en-US')} quotas of ${lot.id} to ${targetLabel}?`
        : `Split ${result.quantity.toLocaleString('en-US')} quotas from ${lot.id} into a new child lot for ${targetLabel}?`,
      confirmLabel: isFull ? 'Transfer Lot' : 'Split & Transfer'
    });

    if (!confirmed) {
      return;
    }

    const outcome = applyMockLotTransfer(
      this.mockLots(),
      lot.id,
      result,
      MOCK_TREASURY_PARTNERS,
      this.summary().unreservedTreasury
    );

    if (!outcome.ok) {
      this.toast.error(`${outcome.message} (${outcome.code})`);
      return;
    }

    this.mockLots.set(outcome.lots);
    this.toast.success(
      outcome.eventType === 'Transfer'
        ? `Transferred ${lot.id} (${result.quantity.toLocaleString('en-US')} quotas) to ${targetLabel}.`
        : `Split ${result.quantity.toLocaleString('en-US')} quotas from ${lot.id} into child lot ${outcome.targetLot.id} for ${targetLabel}.`
    );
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

    const now = new Date().toISOString();
    this.mockLots.update((lots) =>
      lots.map((item) => {
        if (item.id !== lot.id) {
          return item;
        }
        const remainingTotal = item.totalQuotas - result.quantity;
        const entry = `[${now}] Write-off -${result.quantity}: ${result.reason}`;
        return {
          ...item,
          totalQuotas: remainingTotal,
          availableQuotas: item.availableQuotas - result.quantity,
          status: remainingTotal === 0 ? 'Cancelled' : item.status,
          notes: item.notes ? `${item.notes}\n${entry}` : entry,
          updatedAt: now
        };
      })
    );
    this.toast.success(`Written off ${result.quantity.toLocaleString('en-US')} quotas.`);
  }
}
