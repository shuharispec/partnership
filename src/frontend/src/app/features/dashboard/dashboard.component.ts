import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CapTableEvolutionRange,
  CapTableLedgerEntry,
  CapTableLedgerEventType,
  CapTableSummary
} from '../../core/models/cap-table.models';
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
  UiComboboxComponent,
  UiComboboxOption,
  UiDatePreset,
  UiDateRange,
  UiDatepickerComponent,
  UiDonutChartComponent,
  UiDonutSegment,
  UiEvolutionChartComponent,
  UiEvolutionPoint,
  UiInputComponent,
  UiSelectComponent,
  UiSelectOption,
  UiStatCardComponent,
  UiTabComponent,
  UiTableComponent,
  UiTablePageEvent,
  UiTableSort,
  UiTabsComponent,
  UiToastService
} from '../../shared/ui';
import {
  MOCK_CAP_TABLE_SUMMARY,
  MOCK_LEDGER_ENTRIES,
  buildMockEvolution,
  buildSafeLedgerCsv,
  filterMockLedger
} from './dashboard.mock';
import { LedgerDetailDrawerComponent } from './ledger-detail-drawer.component';

const EMPTY_SUMMARY: CapTableSummary = {
  totalAuthorized: 0,
  inTreasury: 0,
  distributed: 0,
  entries: []
};

const EVOLUTION_RANGES: readonly { label: string; value: CapTableEvolutionRange }[] = [
  { label: '30D', value: '30d' },
  { label: '90D', value: '90d' },
  { label: '12M', value: '12m' },
  { label: 'All', value: 'all' }
];

const EVENT_TYPE_OPTIONS: readonly UiSelectOption[] = [
  { label: 'All Events', value: 'All' },
  { label: 'Intake', value: 'Intake' },
  { label: 'Write-Off', value: 'WriteOff' },
  { label: 'Adhesion Allocation', value: 'AdhesionAllocation' },
  { label: 'Transfer', value: 'Transfer' },
  { label: 'Split', value: 'Split' }
];

const LEDGER_DATE_PRESETS: readonly UiDatePreset[] = [
  { label: 'Last 30 days', range: { start: '2026-11-11', end: '2026-12-11' } },
  { label: 'Last 90 days', range: { start: '2026-09-12', end: '2026-12-11' } },
  { label: 'Year to date', range: { start: '2026-01-01', end: '2026-12-11' } }
];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    LedgerDetailDrawerComponent,
    UiAlertComponent,
    UiBadgeComponent,
    UiBreadcrumbComponent,
    UiButtonComponent,
    UiCardComponent,
    UiCellDirective,
    UiColumnDirective,
    UiComboboxComponent,
    UiDatepickerComponent,
    UiDonutChartComponent,
    UiEvolutionChartComponent,
    UiInputComponent,
    UiSelectComponent,
    UiStatCardComponent,
    UiTabComponent,
    UiTableComponent,
    UiTabsComponent
  ],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <ui-breadcrumb
            [items]="[{ label: 'Partnership', link: '/dashboard' }, { label: 'Dashboard / Cap Table' }]"
          />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">Dashboard / Cap Table</h1>
          <p class="text-sm text-ink-muted mt-1">
            Consolidated equity composition, historical ownership evolution, and immutable movement ledger.
          </p>
        </div>

        <div class="flex flex-wrap items-end gap-2 shrink-0">
          <!-- Prototype-only state switcher (stripped during /dev before QABacklog) -->
          <div class="w-40">
            <ui-select
              label="Prototype State"
              ariaLabel="Prototype view state"
              [options]="viewStates"
              [ngModel]="mockState.state()"
              (ngModelChange)="onStateChange($event)"
            />
          </div>
          <ui-button variant="secondary" size="sm" [loading]="isLoading()" (clicked)="refreshAll()">
            Refresh
          </ui-button>
        </div>
      </header>

      @if (summaryError()) {
        <ui-alert
          tone="error"
          title="Unable to load Cap Table summary"
          [message]="summaryError()!"
          code="CAP_TABLE_500"
          actionLabel="Retry"
          (actionClicked)="retrySummary()"
        />
      }

      <!-- Persistent Executive KPI Strip -->
      <section aria-label="Executive Equity KPIs" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <ui-stat-card
          label="Total Authorized"
          [value]="kpiTotalAuthorized()"
          [loading]="isLoading()"
          tooltip="Total quotas authorized by the company"
        />
        <ui-stat-card
          label="In Treasury"
          [value]="kpiInTreasury()"
          tone="brand"
          [loading]="isLoading()"
          tooltip="Quotas currently held in company Treasury"
        />
        <ui-stat-card
          label="Distributed"
          [value]="kpiDistributed()"
          tone="active"
          [loading]="isLoading()"
          tooltip="Quotas allocated across Active and Elective partners"
        />
      </section>

      <!-- 2-Tab Workspace: Overview | Movement Ledger -->
      <ui-tabs [(selectedIndex)]="activeTab" variant="underline" [lazy]="true">
        <!-- TAB 1: OVERVIEW -->
        <ui-tab label="Overview">
          <div class="space-y-6">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div class="lg:col-span-5">
                <ui-card title="Equity Distribution" subtitle="Treasury vs. Shareholders" accent="primary">
                  <ui-donut-chart
                    [segments]="donutSegments()"
                    centerLabel="Quotas"
                    [centerValue]="kpiTotalAuthorized()"
                    [loading]="isLoading()"
                    emptyMessage="No quotas have been distributed yet."
                    ariaLabel="Equity distribution across Treasury and partners"
                  />
                </ui-card>
              </div>

              <div class="lg:col-span-7">
                <ui-card title="Cap Table — Shareholders" subtitle="Individual ownership breakdown" padding="none">
                  <div class="p-4 border-b border-edge flex items-center justify-between gap-3 bg-canvas/50">
                    <div class="w-full sm:w-72">
                      <ui-input
                        type="search"
                        placeholder="Search partner..."
                        ariaLabel="Search partner"
                        [ngModel]="shareholderSearch()"
                        (ngModelChange)="shareholderSearch.set($event)"
                      />
                    </div>
                    <span class="text-xs text-ink-muted tabular-nums shrink-0">
                      {{ filteredEntries().length }} partner(s)
                    </span>
                  </div>

                  <ui-table
                    [data]="filteredEntries()"
                    trackBy="partnerId"
                    [loading]="isLoading()"
                    [sort]="shareholderSort()"
                    (sortChange)="shareholderSort.set($event)"
                    emptyTitle="No shareholders found"
                    emptyDescription="No quotas are distributed or the current search filter returned no matches."
                  >
                    <ui-column key="partnerName" header="Partner" [sortable]="true">
                      <ng-template uiCell let-row>
                        <span class="font-medium text-ink">{{ row.partnerName }}</span>
                      </ng-template>
                    </ui-column>

                    <ui-column key="partnerType" header="Type">
                      <ng-template uiCell let-row>
                        <ui-badge [tone]="row.partnerType === 'Ativo' ? 'brand' : 'silver'">
                          {{ row.partnerType }}
                        </ui-badge>
                      </ng-template>
                    </ui-column>

                    <ui-column key="quotas" header="Quotas" [sortable]="true" [numeric]="true" align="end">
                      <ng-template uiCell let-row>
                        <span class="font-mono tabular-nums">{{ row.quotas.toLocaleString('en-US') }}</span>
                      </ng-template>
                    </ui-column>

                    <ui-column key="percentage" header="% Share" [sortable]="true" [numeric]="true" align="end">
                      <ng-template uiCell let-row>
                        <span class="font-mono tabular-nums">{{ row.percentage.toFixed(2) }}%</span>
                      </ng-template>
                    </ui-column>

                    <ui-column key="status" header="Status">
                      <ng-template uiCell let-row>
                        <ui-badge [tone]="row.status === 'Active' ? 'active' : 'pending'">
                          {{ row.status }}
                        </ui-badge>
                      </ng-template>
                    </ui-column>
                  </ui-table>
                </ui-card>
              </div>
            </div>

            <!-- Full-Width Historical Equity Evolution Chart -->
            <ui-card
              title="Historical Equity Evolution"
              subtitle="Daily end-of-day step-after balances across Authorized, Treasury, and Distributed quotas"
              accent="info"
            >
              <div card-actions class="flex items-center gap-1" role="group" aria-label="Select time window">
                @for (item of evolutionRanges; track item.value) {
                  <ui-button
                    [variant]="evolutionRange() === item.value ? 'primary' : 'secondary'"
                    size="sm"
                    (clicked)="evolutionRange.set(item.value)"
                  >
                    {{ item.label }}
                  </ui-button>
                }
              </div>

              <ui-evolution-chart
                [points]="evolutionPoints()"
                [loading]="isLoading()"
                [error]="evolutionError()"
                emptyMessage="No ledger movements recorded in the selected window."
                ariaLabel="Historical Cap Table equity evolution chart"
                (daySelected)="onEvolutionDaySelected($event)"
                (retryClicked)="retryEvolution()"
              />
            </ui-card>
          </div>
        </ui-tab>

        <!-- TAB 2: MOVEMENT LEDGER -->
        <ui-tab label="Movement Ledger" [badge]="ledgerBadgeCount()">
          <ui-card
            title="Cap Table Movement Ledger"
            subtitle="Append-only corporate share register ordered newest-first"
            padding="none"
            accent="primary"
          >
            <div card-actions class="flex items-center gap-2">
              @if (hasActiveLedgerFilters()) {
                <ui-button variant="ghost" size="sm" (clicked)="clearLedgerFilters()">
                  Clear Filters
                </ui-button>
              }
              <ui-button
                variant="secondary"
                size="sm"
                [disabled]="isLoading() || filteredLedger().length === 0"
                (clicked)="exportFilteredLedgerCsv()"
                tooltip="Export all matching filtered rows (up to 1,000)"
              >
                Export CSV ({{ filteredLedger().length }})
              </ui-button>
            </div>

            <!-- Ledger Filter Bar -->
            <div class="p-4 border-b border-edge bg-canvas/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <ui-select
                label="Event Type"
                ariaLabel="Filter by event type"
                [options]="eventTypeOptions"
                [ngModel]="ledgerEventType()"
                (ngModelChange)="onLedgerEventTypeChange($event)"
              />

              <ui-combobox
                label="Partner"
                placeholder="All partners"
                ariaLabel="Filter by partner"
                [options]="partnerFilterOptions()"
                [clearable]="true"
                [ngModel]="ledgerPartnerId()"
                (ngModelChange)="onLedgerPartnerChange($event)"
              />

              <ui-datepicker
                label="Date Range (UTC)"
                mode="range"
                ariaLabel="Filter by date range"
                [presets]="ledgerDatePresets"
                [clearable]="true"
                [ngModel]="ledgerDateRange()"
                (ngModelChange)="onLedgerDateRangeChange($event)"
              />

              <ui-input
                label="Search"
                type="search"
                placeholder="Partner, actor, reference, notes..."
                ariaLabel="Search ledger entries"
                [ngModel]="ledgerSearch()"
                (ngModelChange)="onLedgerSearchChange($event)"
              />
            </div>

            <!-- Paginated Movement Ledger Table -->
            <ui-table
              [data]="pagedLedger()"
              trackBy="id"
              [loading]="isLoading()"
              [error]="ledgerError()"
              [page]="ledgerPage()"
              [pageSize]="ledgerPageSize()"
              [totalCount]="filteredLedger().length"
              [pageSizeOptions]="[5, 10, 20]"
              (pageChange)="onLedgerPageChange($event)"
              (rowClick)="selectedLedgerEntry.set($event)"
              (retryClicked)="retryLedger()"
              emptyTitle="No ledger movements found"
              emptyDescription="No equity movements match the current filters."
            >
              <ui-column key="occurredAt" header="Recorded (UTC)">
                <ng-template uiCell let-row>
                  <div class="space-y-0.5">
                    <div class="font-mono text-xs text-ink">{{ formatShortTimestamp(row.occurredAt) }}</div>
                    @if (row.effectiveDate) {
                      <div class="text-[11px] text-ink-muted">Eff: {{ row.effectiveDate }}</div>
                    }
                  </div>
                </ng-template>
              </ui-column>

              <ui-column key="eventType" header="Event">
                <ng-template uiCell let-row>
                  <ui-badge [tone]="eventBadgeTone(row.eventType)">
                    {{ eventLabel(row.eventType) }}
                  </ui-badge>
                </ng-template>
              </ui-column>

              <ui-column key="partnerName" header="Partner / Target">
                <ng-template uiCell let-row>
                  <span class="font-medium text-ink">{{ row.partnerName ?? 'Company Treasury' }}</span>
                </ng-template>
              </ui-column>

              <ui-column key="quantity" header="Quantity" [numeric]="true" align="end">
                <ng-template uiCell let-row>
                  <span class="font-mono tabular-nums font-semibold text-ink">
                    {{ signedQuantity(row) }}
                  </span>
                </ng-template>
              </ui-column>

              <ui-column key="inTreasuryAfter" header="Treasury After" [numeric]="true" align="end">
                <ng-template uiCell let-row>
                  <span class="font-mono tabular-nums text-ink-secondary">
                    {{ row.inTreasuryAfter.toLocaleString('en-US') }}
                  </span>
                </ng-template>
              </ui-column>

              <ui-column key="distributedAfter" header="Distributed After" [numeric]="true" align="end">
                <ng-template uiCell let-row>
                  <span class="font-mono tabular-nums text-ink-secondary">
                    {{ row.distributedAfter.toLocaleString('en-US') }}
                  </span>
                </ng-template>
              </ui-column>

              <ui-column key="actorDisplayName" header="Actor">
                <ng-template uiCell let-row>
                  <span class="text-ink-secondary">{{ row.actorDisplayName }}</span>
                </ng-template>
              </ui-column>

              <ui-column key="actions" header="" align="end">
                <ng-template uiCell let-row>
                  <ui-button
                    variant="ghost"
                    size="sm"
                    (clicked)="$event.stopPropagation(); selectedLedgerEntry.set(row)"
                  >
                    Details
                  </ui-button>
                </ng-template>
              </ui-column>
            </ui-table>
          </ui-card>
        </ui-tab>
      </ui-tabs>

      <!-- Audit Detail Slide-Over Drawer -->
      <app-ledger-detail-drawer
        [entry]="selectedLedgerEntry()"
        (closed)="selectedLedgerEntry.set(null)"
      />
    </div>
  `
})
export class DashboardComponent {
  readonly mockState = inject(MockStateService);
  private readonly toast = inject(UiToastService);

  readonly viewStates = PROTOTYPE_VIEW_STATES;
  readonly evolutionRanges = EVOLUTION_RANGES;
  readonly eventTypeOptions = EVENT_TYPE_OPTIONS;
  readonly ledgerDatePresets = LEDGER_DATE_PRESETS;

  // Navigation & Overview State
  readonly activeTab = signal(0);
  readonly shareholderSearch = signal('');
  readonly shareholderSort = signal<UiTableSort>({ active: 'quotas', direction: 'desc' });
  readonly evolutionRange = signal<CapTableEvolutionRange>('90d');

  // Movement Ledger Filter & Pagination State
  readonly ledgerEventType = signal<CapTableLedgerEventType | 'All'>('All');
  readonly ledgerPartnerId = signal<string | null>(null);
  readonly ledgerDateRange = signal<UiDateRange | null>(null);
  readonly ledgerSearch = signal('');
  readonly ledgerPage = signal(1);
  readonly ledgerPageSize = signal(5);
  readonly selectedLedgerEntry = signal<CapTableLedgerEntry | null>(null);

  // Isolated per-widget error overrides (demonstrates independent resilience)
  readonly evolutionErrorOverride = signal<string | null>(null);
  readonly ledgerErrorOverride = signal<string | null>(null);

  readonly isLoading = computed(() => this.mockState.state() === 'loading');

  readonly summaryError = computed(() =>
    this.mockState.state() === 'error'
      ? 'The Cap Table API returned 503 Service Unavailable. Please retry.'
      : null
  );

  readonly evolutionError = computed(() =>
    this.evolutionErrorOverride() ??
    (this.mockState.state() === 'error'
      ? 'Failed to fetch historical equity evolution series.'
      : null)
  );

  readonly ledgerError = computed(() =>
    this.ledgerErrorOverride() ??
    (this.mockState.state() === 'error'
      ? 'Failed to load Cap Table movement ledger.'
      : null)
  );

  readonly summary = computed<CapTableSummary>(() =>
    this.mockState.state() === 'filled' ? MOCK_CAP_TABLE_SUMMARY : EMPTY_SUMMARY
  );

  readonly ledgerSource = computed<readonly CapTableLedgerEntry[]>(() =>
    this.mockState.state() === 'filled' ? MOCK_LEDGER_ENTRIES : []
  );

  readonly kpiTotalAuthorized = computed(() =>
    this.summary().totalAuthorized.toLocaleString('en-US')
  );
  readonly kpiInTreasury = computed(() =>
    this.summary().inTreasury.toLocaleString('en-US')
  );
  readonly kpiDistributed = computed(() =>
    this.summary().distributed.toLocaleString('en-US')
  );

  readonly donutSegments = computed<readonly UiDonutSegment[]>(() => {
    const data = this.summary();
    if (data.entries.length === 0) return [];

    const ativos = data.entries
      .filter((e) => e.partnerType === 'Ativo')
      .reduce((acc, e) => acc + e.quotas, 0);
    const eletivos = data.entries
      .filter((e) => e.partnerType === 'Eletivo')
      .reduce((acc, e) => acc + e.quotas, 0);

    return [
      { label: 'Treasury', value: data.inTreasury, color: '#213946' },
      { label: 'Active Partners', value: ativos, color: '#2F7D12' },
      { label: 'Elective Partners', value: eletivos, color: '#FFBB00' }
    ];
  });

  readonly filteredEntries = computed(() => {
    const term = this.shareholderSearch().trim().toLowerCase();
    const currentSort = this.shareholderSort();
    let rows = this.summary().entries;

    if (term) {
      rows = rows.filter((r) => r.partnerName.toLowerCase().includes(term));
    }

    return [...rows].sort((a, b) => {
      const dir = currentSort.direction === 'asc' ? 1 : -1;
      if (currentSort.active === 'partnerName') {
        return a.partnerName.localeCompare(b.partnerName) * dir;
      }
      if (currentSort.active === 'percentage') {
        return (a.percentage - b.percentage) * dir;
      }
      return (a.quotas - b.quotas) * dir;
    });
  });

  readonly evolutionPoints = computed<readonly UiEvolutionPoint[]>(() =>
    buildMockEvolution(this.ledgerSource(), this.evolutionRange())
  );

  readonly partnerFilterOptions = computed<readonly UiComboboxOption<string>[]>(() =>
    MOCK_CAP_TABLE_SUMMARY.entries.map((e) => ({
      label: e.partnerName,
      value: e.partnerId,
      description: `${e.partnerType} · ${e.quotas.toLocaleString('en-US')} quotas`
    }))
  );

  readonly filteredLedger = computed(() => {
    const range = this.ledgerDateRange();
    return filterMockLedger(this.ledgerSource(), {
      eventType: this.ledgerEventType(),
      partnerId: this.ledgerPartnerId(),
      from: range?.start ?? null,
      to: range?.end ?? null,
      search: this.ledgerSearch()
    });
  });

  readonly pagedLedger = computed(() => {
    const all = this.filteredLedger();
    const size = this.ledgerPageSize();
    const page = Math.min(this.ledgerPage(), Math.max(1, Math.ceil(all.length / size)));
    const start = (page - 1) * size;
    return all.slice(start, start + size);
  });

  readonly ledgerBadgeCount = computed(() =>
    this.mockState.state() === 'filled' ? this.filteredLedger().length : null
  );

  readonly hasActiveLedgerFilters = computed(() => {
    const range = this.ledgerDateRange();
    return (
      this.ledgerEventType() !== 'All' ||
      this.ledgerPartnerId() !== null ||
      Boolean(range?.start || range?.end) ||
      this.ledgerSearch().trim().length > 0
    );
  });

  onStateChange(next: string): void {
    this.evolutionErrorOverride.set(null);
    this.ledgerErrorOverride.set(null);
    this.mockState.setState(next as PrototypeViewState);
  }

  refreshAll(): void {
    this.evolutionErrorOverride.set(null);
    this.ledgerErrorOverride.set(null);
    if (this.mockState.state() === 'error') {
      this.mockState.setState('filled');
    }
    this.toast.info('Cap Table & ledger refreshed.');
  }

  retrySummary(): void {
    this.mockState.setState('filled');
  }

  retryEvolution(): void {
    this.evolutionErrorOverride.set(null);
    if (this.mockState.state() === 'error') {
      this.mockState.setState('filled');
    }
  }

  retryLedger(): void {
    this.ledgerErrorOverride.set(null);
    if (this.mockState.state() === 'error') {
      this.mockState.setState('filled');
    }
  }

  onEvolutionDaySelected(point: UiEvolutionPoint): void {
    this.ledgerEventType.set('All');
    this.ledgerPartnerId.set(null);
    this.ledgerSearch.set('');
    this.ledgerDateRange.set({ start: point.date, end: point.date });
    this.ledgerPage.set(1);
    this.activeTab.set(1);
    this.toast.info(`Filtered Movement Ledger to ${point.date}.`);
  }

  onLedgerEventTypeChange(value: string): void {
    this.ledgerEventType.set((value || 'All') as CapTableLedgerEventType | 'All');
    this.ledgerPage.set(1);
  }

  onLedgerPartnerChange(value: string | null): void {
    this.ledgerPartnerId.set(value || null);
    this.ledgerPage.set(1);
  }

  onLedgerDateRangeChange(value: UiDateRange | null): void {
    this.ledgerDateRange.set(value);
    this.ledgerPage.set(1);
  }

  onLedgerSearchChange(value: string): void {
    this.ledgerSearch.set(value ?? '');
    this.ledgerPage.set(1);
  }

  onLedgerPageChange(event: UiTablePageEvent): void {
    this.ledgerPage.set(event.page);
    this.ledgerPageSize.set(event.pageSize);
  }

  clearLedgerFilters(): void {
    this.ledgerEventType.set('All');
    this.ledgerPartnerId.set(null);
    this.ledgerDateRange.set(null);
    this.ledgerSearch.set('');
    this.ledgerPage.set(1);
  }

  exportFilteredLedgerCsv(): void {
    const rows = this.filteredLedger();
    if (rows.length === 0 || typeof document === 'undefined') return;

    const csv = buildSafeLedgerCsv(rows, 1000);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cap-table-ledger-2026-12-11.csv`;
    a.click();
    URL.revokeObjectURL(url);

    this.toast.success(`Exported ${Math.min(rows.length, 1000)} ledger row(s) to CSV.`);
  }

  eventBadgeTone(type: CapTableLedgerEventType): UiBadgeTone {
    switch (type) {
      case 'Intake':
        return 'active';
      case 'WriteOff':
        return 'danger';
      case 'AdhesionAllocation':
        return 'brand';
      case 'Transfer':
        return 'gold';
      case 'Split':
        return 'silver';
    }
  }

  eventLabel(type: CapTableLedgerEventType): string {
    switch (type) {
      case 'AdhesionAllocation':
        return 'Adhesion Allocation';
      case 'WriteOff':
        return 'Write-Off';
      default:
        return type;
    }
  }

  signedQuantity(row: CapTableLedgerEntry): string {
    const qty = row.quantity.toLocaleString('en-US');
    if (row.eventType === 'Intake') return `+${qty}`;
    if (row.eventType === 'WriteOff') return `-${qty}`;
    return qty;
  }

  formatShortTimestamp(iso: string): string {
    return iso.slice(0, 16).replace('T', ' ');
  }
}
