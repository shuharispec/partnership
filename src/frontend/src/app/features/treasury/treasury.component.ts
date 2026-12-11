import { Dialog } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  QuotaLotDto,
  QuotaLotOwnerType,
  QuotaLotStatus,
  TreasuryIntakeRequest,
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
  TreasuryLotDetailResult
} from './treasury-lot-detail-dialog.component';
import {
  TreasuryWriteOffDialogComponent,
  TreasuryWriteOffDialogData
} from './treasury-write-off-dialog.component';
import {
  createInitialTreasuryMocks,
  MOCK_RESERVED_BY_ACTIVE_CAMPAIGNS
} from './treasury.mock';

type OwnerFilterValue = 'All' | QuotaLotOwnerType;
type StatusFilterValue = 'All' | QuotaLotStatus;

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
            Control authorized equity lots, register treasury intakes (aportes), and perform audited write-offs (baixas).
          </p>
        </div>

        <div class="flex flex-wrap items-end gap-2 shrink-0">
          <div class="w-40">
            <ui-select
              id="treasury-prototype-state"
              label="Prototype state"
              ariaLabel="Prototype view state"
              [options]="prototypeStateOptions"
              [ngModel]="mockState.state()"
              (ngModelChange)="onPrototypeStateChange($event)"
            />
          </div>
          <ui-button
            variant="secondary"
            size="sm"
            tooltip="Reset mocked quota lots to initial dataset"
            (clicked)="resetMockData()"
          >
            Reset Mock
          </ui-button>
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

      @if (isError()) {
        <ui-alert
          tone="error"
          title="Failed to load Treasury lots"
          message="Could not fetch quota lots from the server. Check your connection and try again."
          code="TREASURY_API_ERROR"
          actionLabel="Retry"
          (actionClicked)="retryLoad()"
        />
      }

      <section aria-label="Treasury Equity Summary" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ui-stat-card
          label="Total Authorized"
          [value]="totalAuthorizedFormatted()"
          tone="brand"
          [loading]="isLoading()"
          tooltip="Sum of totalQuotas across all active/exhausted lots"
        />
        <ui-stat-card
          label="In Treasury"
          [value]="inTreasuryFormatted()"
          tone="active"
          [loading]="isLoading()"
          tooltip="Total quotas currently held in Treasury lots"
        />
        <ui-stat-card
          label="Distributed"
          [value]="distributedFormatted()"
          [loading]="isLoading()"
          tooltip="Total quotas allocated across Partner lots"
        />
        <ui-stat-card
          label="Reserved"
          [value]="reservedFormatted()"
          tone="pending"
          [loading]="isLoading()"
          tooltip="Quotas reserved by active campaigns or locked"
        />
      </section>

      @if (isEmpty()) {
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
              placeholder="Partner, origin, or notes..."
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
                @if (lot.ownerType === 'Treasury') {
                  <ui-badge tone="brand">Treasury</ui-badge>
                } @else {
                  <div class="flex flex-col">
                    <span class="font-medium text-ink">{{ lot.partnerName || 'Partner' }}</span>
                    <span class="text-[11px] text-ink-muted">Partner Lot</span>
                  </div>
                }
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
                    tooltip="Inspect lot breakdown and write-off notes"
                    (clicked)="openDetailDialog(lot)"
                  >
                    View
                  </ui-button>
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
  private readonly toast = inject(UiToastService);

  private readonly lots = signal<QuotaLotDto[]>(createInitialTreasuryMocks());
  private nextLotSequence = 6;

  readonly searchTerm = signal('');
  readonly ownerFilter = signal<OwnerFilterValue>('All');
  readonly statusFilter = signal<StatusFilterValue>('All');

  readonly prototypeStateOptions: readonly UiSelectOption[] = PROTOTYPE_VIEW_STATES.map((s) => ({
    value: s,
    label: s.charAt(0).toUpperCase() + s.slice(1)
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
  readonly isError = computed(() => this.mockState.state() === 'error');
  readonly isEmpty = computed(
    () => this.mockState.state() === 'empty' || (this.mockState.state() === 'filled' && this.lots().length === 0)
  );

  readonly activeLots = computed(() =>
    this.mockState.state() === 'filled' ? this.lots() : []
  );

  readonly totalAuthorized = computed(() =>
    this.activeLots()
      .filter((l) => l.status !== 'Cancelled')
      .reduce((acc, l) => acc + l.totalQuotas, 0)
  );

  readonly inTreasury = computed(() =>
    this.activeLots()
      .filter((l) => l.ownerType === 'Treasury' && l.status !== 'Cancelled')
      .reduce((acc, l) => acc + l.totalQuotas, 0)
  );

  readonly distributed = computed(() =>
    this.activeLots()
      .filter((l) => l.ownerType === 'Partner' && l.status !== 'Cancelled')
      .reduce((acc, l) => acc + l.totalQuotas, 0)
  );

  readonly reserved = computed(() =>
    this.activeLots()
      .filter((l) => l.status !== 'Cancelled')
      .reduce((acc, l) => acc + l.inNegotiationQuotas + l.lockedQuotas, 0)
  );

  readonly totalTreasuryAvailable = computed(() =>
    this.activeLots()
      .filter((l) => l.ownerType === 'Treasury' && l.status === 'Active')
      .reduce((acc, l) => acc + l.availableQuotas, 0)
  );

  readonly unreservedTreasuryQuotas = computed(() =>
    Math.max(0, this.totalTreasuryAvailable() - MOCK_RESERVED_BY_ACTIVE_CAMPAIGNS)
  );

  readonly totalAuthorizedFormatted = computed(() =>
    this.mockState.state() === 'empty' ? '0' : this.totalAuthorized().toLocaleString('en-US')
  );
  readonly inTreasuryFormatted = computed(() =>
    this.mockState.state() === 'empty' ? '0' : this.inTreasury().toLocaleString('en-US')
  );
  readonly distributedFormatted = computed(() =>
    this.mockState.state() === 'empty' ? '0' : this.distributed().toLocaleString('en-US')
  );
  readonly reservedFormatted = computed(() =>
    this.mockState.state() === 'empty' ? '0' : this.reserved().toLocaleString('en-US')
  );

  readonly filteredLots = computed<QuotaLotDto[]>(() => {
    if (this.mockState.state() !== 'filled') {
      return [];
    }
    const term = this.searchTerm().trim().toLowerCase();
    const owner = this.ownerFilter();
    const status = this.statusFilter();

    return this.lots().filter((lot) => {
      if (owner !== 'All' && lot.ownerType !== owner) {
        return false;
      }
      if (status !== 'All' && lot.status !== status) {
        return false;
      }
      if (!term) {
        return true;
      }
      const haystack = `${lot.id} ${lot.partnerName ?? ''} ${lot.origin} ${lot.notes ?? ''}`.toLowerCase();
      return haystack.includes(term);
    });
  });

  onPrototypeStateChange(next: PrototypeViewState): void {
    this.mockState.setState(next);
  }

  resetMockData(): void {
    this.lots.set(createInitialTreasuryMocks());
    this.nextLotSequence = 6;
    this.searchTerm.set('');
    this.ownerFilter.set('All');
    this.statusFilter.set('All');
    this.mockState.setState('filled');
    this.toast.info('Treasury mock dataset reset.');
  }

  retryLoad(): void {
    this.mockState.setState('filled');
    this.toast.success('Treasury lots reloaded.');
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

    const nowIso = new Date().toISOString();
    const newLot: QuotaLotDto = {
      id: `lot-${String(this.nextLotSequence++).padStart(3, '0')}`,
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
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.lots.update((current) => [newLot, ...current]);
    if (this.mockState.state() === 'empty') {
      this.mockState.setState('filled');
    }
    this.toast.success(
      `Registered intake of ${result.totalQuotas.toLocaleString('en-US')} quotas (${newLot.id}).`
    );
  }

  async openDetailDialog(lot: QuotaLotDto): Promise<void> {
    const ref = this.dialog.open<TreasuryLotDetailResult | null, QuotaLotDto>(
      TreasuryLotDetailDialogComponent,
      { data: lot }
    );
    const result = await firstValueFrom(ref.closed);
    if (result?.action === 'write-off') {
      await this.openWriteOffDialog(lot);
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
          unreservedTreasuryQuotas: this.unreservedTreasuryQuotas()
        }
      }
    );
    const result = await firstValueFrom(ref.closed);
    if (!result) {
      return;
    }

    const nowIso = new Date().toISOString();
    const entry = `[${nowIso}] Write-off -${result.quantity}: ${result.reason}`;

    this.lots.update((current) =>
      current.map((item) => {
        if (item.id !== lot.id) {
          return item;
        }
        const nextTotal = item.totalQuotas - result.quantity;
        const nextAvailable = item.availableQuotas - result.quantity;
        const nextNotes = item.notes ? `${item.notes}\n${entry}` : entry;
        return {
          ...item,
          totalQuotas: nextTotal,
          availableQuotas: nextAvailable,
          status: nextTotal === 0 ? 'Cancelled' : item.status,
          notes: nextNotes,
          updatedAt: nowIso
        };
      })
    );

    this.toast.success(
      `Written off ${result.quantity.toLocaleString('en-US')} quotas from ${lot.id}.`
    );
  }
}
