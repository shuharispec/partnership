import { Dialog } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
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
import { PartnerApiService } from '../../core/services/partner-api.service';
import { TreasuryService } from '../../core/services/treasury.service';
import {
  MockStateService,
  PROTOTYPE_VIEW_STATES,
  PrototypeViewState
} from '../../shared/services/mock-state.service';
import {
  MOCK_PROTO_CAMPAIGNS,
  MOCK_PROTO_TREASURY_LOTS,
  buildMockTreasurySummary,
  enrichLotsWithReservations
} from '../campaigns/campaign-lot-binding.mock';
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
          <div class="w-44">
            <ui-select
              id="treasury-proto-state"
              ariaLabel="Prototype view state"
              [options]="protoStateOptions"
              [ngModel]="mockState.state()"
              (ngModelChange)="onProtoStateChange($event)"
              tooltip="Issue #44 Prototype state switcher (strip before QABacklog)"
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
          code="TREASURY_API_ERROR"
          actionLabel="Retry"
          (actionClicked)="loadLots()"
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

      @if (!isLoading() && !errorMessage() && lots().length === 0 && ownerFilter() === 'All' && statusFilter() === 'All') {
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
              (ngModelChange)="onOwnerFilterChange($event)"
            />
            <ui-select
              id="treasury-status-filter"
              label="Status"
              [options]="statusFilterOptions"
              [ngModel]="statusFilter()"
              (ngModelChange)="onStatusFilterChange($event)"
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
                    @if ((lot.reservedByCampaigns ?? 0) > 0) {
                      · {{ (lot.reservedByCampaigns ?? 0).toLocaleString('en-US') }} cmp res
                    }
                    @if (lot.lockedQuotas > 0) {
                      · {{ lot.lockedQuotas.toLocaleString('en-US') }} lock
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
                <ui-badge [tone]="statusTone(lot.status)">
                  {{ lot.status === 'Exhausted' ? 'Depleted' : lot.status }}
                </ui-badge>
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
export class TreasuryComponent implements OnInit {
  private readonly treasuryService = inject(TreasuryService);
  private readonly partnerApi = inject(PartnerApiService);
  protected readonly mockState = inject(MockStateService);
  private readonly dialog = inject(Dialog);
  private readonly confirm = inject(UiConfirmService);
  private readonly toast = inject(UiToastService);

  readonly protoStateOptions = PROTOTYPE_VIEW_STATES.map((s) => ({
    label: `State: ${s.charAt(0).toUpperCase() + s.slice(1)}`,
    value: s
  }));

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
    this.applyPrototypeState(this.mockState.state());
  }

  onProtoStateChange(next: PrototypeViewState): void {
    this.mockState.setState(next);
    this.applyPrototypeState(next);
  }

  private applyPrototypeState(state: PrototypeViewState): void {
    if (state === 'loading') {
      this.isLoading.set(true);
      this.errorMessage.set(null);
      return;
    }
    if (state === 'error') {
      this.isLoading.set(false);
      this.lots.set([]);
      this.summary.set(EMPTY_SUMMARY);
      this.errorMessage.set('Simulated API error: unable to fetch Treasury lots and campaign reservations.');
      return;
    }
    if (state === 'empty') {
      this.isLoading.set(false);
      this.errorMessage.set(null);
      this.lots.set([]);
      this.summary.set(EMPTY_SUMMARY);
      return;
    }

    this.isLoading.set(false);
    this.errorMessage.set(null);
    const enriched = enrichLotsWithReservations(MOCK_PROTO_TREASURY_LOTS, MOCK_PROTO_CAMPAIGNS);
    const owner = this.ownerFilter();
    const status = this.statusFilter();
    const filtered = enriched.filter((lot) => {
      const matchOwner = owner === 'All' || lot.ownerType === owner;
      const matchStatus = status === 'All' || lot.status === status;
      return matchOwner && matchStatus;
    });
    this.lots.set(filtered);
    this.summary.set(buildMockTreasurySummary(enriched, MOCK_PROTO_CAMPAIGNS));
  }

  async loadLots(): Promise<void> {
    this.applyPrototypeState(this.mockState.state());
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

    try {
      const created = await firstValueFrom(this.treasuryService.registerIntake(result));
      this.toast.success(
        `Registered intake of ${created.totalQuotas.toLocaleString('en-US')} quotas.`
      );
      await this.loadLots();
    } catch (err) {
      this.toast.error(this.extractErrorMessage(err, 'Failed to register Treasury intake.'));
    }
  }

  async openDetailDialog(lot: QuotaLotDto): Promise<void> {
    const detailed = lot;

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
        ? `Reassign all ${result.quantity.toLocaleString('en-US')} quotas of ${lot.id} to ${targetLabel}?`
        : `Split ${result.quantity.toLocaleString('en-US')} quotas from ${lot.id} into a new child lot for ${targetLabel}?`,
      confirmLabel: isFull ? 'Transfer Lot' : 'Split & Transfer'
    });

    if (!confirmed) {
      return;
    }

    try {
      const outcome = await firstValueFrom(this.treasuryService.transfer(lot.id, result));
      this.toast.success(
        outcome.eventType === 'Transfer'
          ? `Transferred ${result.quantity.toLocaleString('en-US')} quotas to ${targetLabel}.`
          : `Split ${result.quantity.toLocaleString('en-US')} quotas into child lot ${outcome.targetLot.id} for ${targetLabel}.`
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
        `Written off ${result.quantity.toLocaleString('en-US')} quotas.`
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
