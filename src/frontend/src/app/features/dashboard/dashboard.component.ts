import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiErrorTranslatorService } from '../../core/i18n/api-error-translator.service';
import { LanguageService } from '../../core/i18n/language.service';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import {
  CapTableEvolutionRange,
  CapTableLedgerEntry,
  CapTableLedgerEventType,
  CapTableLedgerFilter,
  CapTableSummary
} from '../../core/models/cap-table.models';
import { CapTableApiService } from '../../core/services/cap-table-api.service';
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

function buildDatePresets(): readonly UiDatePreset[] {
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const minusDays = (days: number) => {
    const d = new Date(today.getTime());
    d.setUTCDate(d.getUTCDate() - days);
    return fmt(d);
  };
  const todayStr = fmt(today);
  const yearStart = `${today.getUTCFullYear()}-01-01`;

  return [
    { label: 'Last 30 days', range: { start: minusDays(30), end: todayStr } },
    { label: 'Last 90 days', range: { start: minusDays(90), end: todayStr } },
    { label: 'Year to date', range: { start: yearStart, end: todayStr } }
  ];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoPipe,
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
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">{{ 'dashboard.title' | transloco }}</h1>
          <p class="text-sm text-ink-muted mt-1">
            {{ 'dashboard.subtitle' | transloco }}
          </p>
        </div>

        <ui-button
          variant="secondary"
          size="sm"
          [loading]="summaryLoading() || evolutionLoading() || ledgerLoading()"
          (clicked)="refreshAll()"
        >
          {{ 'common.refresh' | transloco }}
        </ui-button>
      </header>

      @if (summaryError()) {
        <ui-alert
          tone="error"
          [title]="'dashboard.summaryErrorTitle' | transloco"
          [message]="summaryError()!"
          code="CAP_TABLE_500"
          [actionLabel]="'common.retry' | transloco"
          (actionClicked)="loadSummary()"
        />
      }

      <!-- Persistent Executive KPI Strip -->
      <section [attr.aria-label]="'dashboard.kpiAria' | transloco" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <ui-stat-card
          [label]="'dashboard.kpi.totalAuthorized' | transloco"
          [value]="kpiTotalAuthorized()"
          [loading]="summaryLoading()"
          [tooltip]="'dashboard.kpi.totalAuthorizedTooltip' | transloco"
        />
        <ui-stat-card
          [label]="'dashboard.kpi.inTreasury' | transloco"
          [value]="kpiInTreasury()"
          tone="brand"
          [loading]="summaryLoading()"
          [tooltip]="'dashboard.kpi.inTreasuryTooltip' | transloco"
        />
        <ui-stat-card
          [label]="'dashboard.kpi.distributed' | transloco"
          [value]="kpiDistributed()"
          tone="active"
          [loading]="summaryLoading()"
          [tooltip]="'dashboard.kpi.distributedTooltip' | transloco"
        />
      </section>

      <!-- 2-Tab Workspace: Overview | Movement Ledger -->
      <ui-tabs [selectedIndex]="activeTab()" (selectedIndexChange)="onTabChange($event)" variant="underline" [lazy]="true">
        <!-- TAB 1: OVERVIEW -->
        <ui-tab [label]="'dashboard.tabs.overview' | transloco">
          <div class="space-y-6">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div class="lg:col-span-5">
                <ui-card [title]="'dashboard.overview.distributionTitle' | transloco" [subtitle]="'dashboard.overview.distributionSubtitle' | transloco" accent="primary">
                  <ui-donut-chart
                    [segments]="donutSegments()"
                    [centerLabel]="'dashboard.overview.donutCenterLabel' | transloco"
                    [centerValue]="kpiTotalAuthorized()"
                    [loading]="summaryLoading()"
                    [emptyMessage]="'dashboard.overview.donutEmpty' | transloco"
                    [ariaLabel]="'dashboard.overview.donutAria' | transloco"
                  />
                </ui-card>
              </div>

              <div class="lg:col-span-7">
                <ui-card [title]="'dashboard.overview.shareholdersTitle' | transloco" [subtitle]="'dashboard.overview.shareholdersSubtitle' | transloco" padding="none">
                  <div class="p-4 border-b border-edge flex items-center justify-between gap-3 bg-canvas/50">
                    <div class="w-full sm:w-72">
                      <ui-input
                        type="search"
                        [placeholder]="'dashboard.overview.searchPlaceholder' | transloco"
                        [ariaLabel]="'dashboard.overview.searchAria' | transloco"
                        [ngModel]="shareholderSearch()"
                        (ngModelChange)="shareholderSearch.set($event)"
                      />
                    </div>
                    <span class="text-xs text-ink-muted tabular-nums shrink-0">
                      {{ 'dashboard.overview.partnersCount' | transloco: { count: filteredEntries().length } }}
                    </span>
                  </div>

                  <ui-table
                    [data]="filteredEntries()"
                    trackBy="partnerId"
                    [loading]="summaryLoading()"
                    [sort]="shareholderSort()"
                    (sortChange)="shareholderSort.set($event)"
                    [emptyTitle]="'dashboard.overview.emptyTitle' | transloco"
                    [emptyDescription]="'dashboard.overview.emptyDescription' | transloco"
                  >
                    <ui-column key="partnerName" [header]="'dashboard.table.shareholder' | transloco" [sortable]="true">
                      <ng-template uiCell let-row>
                        <span class="font-medium text-ink">{{ row.partnerName }}</span>
                      </ng-template>
                    </ui-column>

                    <ui-column key="partnerType" [header]="'dashboard.table.type' | transloco">
                      <ng-template uiCell let-row>
                        <ui-badge [tone]="row.partnerType === 'Ativo' ? 'brand' : 'silver'">
                          {{ row.partnerType }}
                        </ui-badge>
                      </ng-template>
                    </ui-column>

                    <ui-column key="quotas" [header]="'dashboard.table.quotas' | transloco" [sortable]="true" [numeric]="true" align="end">
                      <ng-template uiCell let-row>
                        <span class="font-mono tabular-nums">{{ fmt.formatNumber(row.quotas) }}</span>
                      </ng-template>
                    </ui-column>

                    <ui-column key="percentage" [header]="'dashboard.table.ownership' | transloco" [sortable]="true" [numeric]="true" align="end">
                      <ng-template uiCell let-row>
                        <span class="font-mono tabular-nums">{{ fmt.formatPercent(row.percentage) }}</span>
                      </ng-template>
                    </ui-column>

                    <ui-column key="status" [header]="'common.status' | transloco">
                      <ng-template uiCell let-row>
                        <ui-badge [tone]="row.status === 'Active' ? 'active' : 'pending'">
                          {{ ('enums.partnerStatus.' + row.status) | transloco }}
                        </ui-badge>
                      </ng-template>
                    </ui-column>
                  </ui-table>
                </ui-card>
              </div>
            </div>

            <!-- Full-Width Historical Equity Evolution Chart -->
            <ui-card
              [title]="'dashboard.evolution.title' | transloco"
              [subtitle]="'dashboard.evolution.subtitle' | transloco"
              accent="info"
            >
              <div card-actions class="flex items-center gap-1" role="group" [attr.aria-label]="'dashboard.evolution.windowAria' | transloco">
                @for (item of evolutionRanges(); track item.value) {
                  <ui-button
                    [variant]="evolutionRange() === item.value ? 'primary' : 'secondary'"
                    size="sm"
                    (clicked)="onEvolutionRangeChange(item.value)"
                  >
                    {{ item.label }}
                  </ui-button>
                }
              </div>

              <ui-evolution-chart
                [points]="evolutionPoints()"
                [loading]="evolutionLoading()"
                [error]="evolutionError()"
                [emptyMessage]="'dashboard.evolution.empty' | transloco"
                [ariaLabel]="'dashboard.evolution.aria' | transloco"
                (daySelected)="onEvolutionDaySelected($event)"
                (retryClicked)="loadEvolution()"
              />
            </ui-card>
          </div>
        </ui-tab>

        <!-- TAB 2: MOVEMENT LEDGER -->
        <ui-tab [label]="'dashboard.tabs.ledger' | transloco" [badge]="ledgerHasLoaded() ? ledgerTotalCount() : null">
          <ui-card
            [title]="'dashboard.ledger.title' | transloco"
            [subtitle]="'dashboard.ledger.subtitle' | transloco"
            padding="none"
            accent="primary"
          >
            <div card-actions class="flex items-center gap-2">
              @if (hasActiveLedgerFilters()) {
                <ui-button variant="ghost" size="sm" (clicked)="clearLedgerFilters()">
                  {{ 'dashboard.ledger.clearFilters' | transloco }}
                </ui-button>
              }
              <ui-button
                variant="secondary"
                size="sm"
                [loading]="isExporting()"
                [disabled]="ledgerLoading() || ledgerTotalCount() === 0"
                (clicked)="exportFilteredLedgerCsv()"
                [tooltip]="'dashboard.ledger.exportTooltip' | transloco"
              >
                {{ 'common.exportCsv' | transloco }}
              </ui-button>
            </div>

            <!-- Ledger Filter Bar -->
            <div class="p-4 border-b border-edge bg-canvas/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <ui-select
                [label]="'dashboard.ledger.eventType' | transloco"
                [ariaLabel]="'dashboard.ledger.eventTypeAria' | transloco"
                [options]="eventTypeOptions()"
                [ngModel]="ledgerEventType()"
                (ngModelChange)="onLedgerEventTypeChange($event)"
              />

              <ui-combobox
                [label]="'dashboard.ledger.partner' | transloco"
                [placeholder]="'dashboard.ledger.allPartners' | transloco"
                [ariaLabel]="'dashboard.ledger.partnerAria' | transloco"
                [options]="partnerFilterOptions()"
                [clearable]="true"
                [ngModel]="ledgerPartnerId()"
                (ngModelChange)="onLedgerPartnerChange($event)"
              />

              <ui-datepicker
                [label]="'dashboard.ledger.dateRange' | transloco"
                mode="range"
                [ariaLabel]="'dashboard.ledger.dateRangeAria' | transloco"
                [presets]="ledgerDatePresets()"
                [clearable]="true"
                [ngModel]="ledgerDateRange()"
                (ngModelChange)="onLedgerDateRangeChange($event)"
              />

              <ui-input
                [label]="'common.search' | transloco"
                type="search"
                [placeholder]="'dashboard.ledger.searchPlaceholder' | transloco"
                [ariaLabel]="'dashboard.ledger.searchAria' | transloco"
                [ngModel]="ledgerSearch()"
                (ngModelChange)="onLedgerSearchChange($event)"
              />
            </div>

            <!-- Paginated Movement Ledger Table -->
            <ui-table
              [data]="ledgerItems()"
              trackBy="id"
              [loading]="ledgerLoading()"
              [error]="ledgerError()"
              [page]="ledgerPage()"
              [pageSize]="ledgerPageSize()"
              [totalCount]="ledgerTotalCount()"
              [pageSizeOptions]="[10, 20, 50]"
              (pageChange)="onLedgerPageChange($event)"
              (rowClick)="selectedLedgerEntry.set($event)"
              (retryClicked)="loadLedger()"
              [emptyTitle]="'dashboard.ledger.emptyTitle' | transloco"
              [emptyDescription]="'dashboard.ledger.emptyDescription' | transloco"
            >
              <ui-column key="occurredAt" [header]="'dashboard.ledger.colRecorded' | transloco">
                <ng-template uiCell let-row>
                  <div class="space-y-0.5">
                    <div class="font-mono text-xs text-ink">{{ formatShortTimestamp(row.occurredAt) }}</div>
                    @if (row.effectiveDate) {
                      <div class="text-[11px] text-ink-muted">{{ 'dashboard.ledger.effPrefix' | transloco }} {{ fmt.formatDate(row.effectiveDate) }}</div>
                    }
                  </div>
                </ng-template>
              </ui-column>

              <ui-column key="eventType" [header]="'dashboard.ledger.colEvent' | transloco">
                <ng-template uiCell let-row>
                  <ui-badge [tone]="eventBadgeTone(row.eventType)">
                    {{ ('enums.ledgerEventType.' + row.eventType) | transloco }}
                  </ui-badge>
                </ng-template>
              </ui-column>

              <ui-column key="partnerName" [header]="'dashboard.ledger.colPartner' | transloco">
                <ng-template uiCell let-row>
                  <span class="font-medium text-ink">{{ row.partnerName ?? ('dashboard.ledger.companyTreasury' | transloco) }}</span>
                </ng-template>
              </ui-column>

              <ui-column key="quantity" [header]="'dashboard.ledger.colQuantity' | transloco" [numeric]="true" align="end">
                <ng-template uiCell let-row>
                  <span class="font-mono tabular-nums font-semibold text-ink">
                    {{ signedQuantity(row) }}
                  </span>
                </ng-template>
              </ui-column>

              <ui-column key="inTreasuryAfter" [header]="'dashboard.ledger.colTreasuryAfter' | transloco" [numeric]="true" align="end">
                <ng-template uiCell let-row>
                  <span class="font-mono tabular-nums text-ink-secondary">
                    {{ fmt.formatNumber(row.inTreasuryAfter) }}
                  </span>
                </ng-template>
              </ui-column>

              <ui-column key="distributedAfter" [header]="'dashboard.ledger.colDistributedAfter' | transloco" [numeric]="true" align="end">
                <ng-template uiCell let-row>
                  <span class="font-mono tabular-nums text-ink-secondary">
                    {{ fmt.formatNumber(row.distributedAfter) }}
                  </span>
                </ng-template>
              </ui-column>

              <ui-column key="actorDisplayName" [header]="'dashboard.ledger.colActor' | transloco">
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
                    {{ 'common.details' | transloco }}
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
export class DashboardComponent implements OnInit {
  private readonly apiErrors = inject(ApiErrorTranslatorService);
  readonly fmt = inject(LocaleFormatService);
  private readonly capTableApi = inject(CapTableApiService);
  private readonly toast = inject(UiToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly lang = inject(LanguageService);

  readonly evolutionRanges = computed<readonly { label: string; value: CapTableEvolutionRange }[]>(() => {
    this.lang.translationTick();
    return [
      { label: '30D', value: '30d' },
      { label: '90D', value: '90d' },
      { label: '12M', value: '12m' },
      { label: this.transloco.translate('dashboard.evolution.allRange'), value: 'all' }
    ];
  });

  readonly eventTypeOptions = computed<readonly UiSelectOption[]>(() => {
    this.lang.translationTick();
    return [
      { label: this.transloco.translate('dashboard.ledger.allEvents'), value: 'All' },
      { label: this.transloco.translate('enums.ledgerEventType.Intake'), value: 'Intake' },
      { label: this.transloco.translate('enums.ledgerEventType.WriteOff'), value: 'WriteOff' },
      { label: this.transloco.translate('enums.ledgerEventType.AdhesionAllocation'), value: 'AdhesionAllocation' },
      { label: this.transloco.translate('enums.ledgerEventType.Transfer'), value: 'Transfer' },
      { label: this.transloco.translate('enums.ledgerEventType.Split'), value: 'Split' }
    ];
  });

  readonly ledgerDatePresets = computed<readonly UiDatePreset[]>(() => {
    this.lang.translationTick();
    const base = buildDatePresets();
    return [
      { label: this.transloco.translate('dashboard.ledger.preset30d'), range: base[0].range },
      { label: this.transloco.translate('dashboard.ledger.preset90d'), range: base[1].range },
      { label: this.transloco.translate('dashboard.ledger.presetYtd'), range: base[2].range }
    ];
  });

  // Navigation & Overview State
  readonly activeTab = signal(0);
  readonly shareholderSearch = signal('');
  readonly shareholderSort = signal<UiTableSort>({ active: 'quotas', direction: 'desc' });
  readonly evolutionRange = signal<CapTableEvolutionRange>('90d');

  // Isolated Summary State
  readonly summaryLoading = signal(false);
  readonly summaryError = signal<string | null>(null);
  readonly apiSummary = signal<CapTableSummary | null>(null);

  // Isolated Evolution Chart State
  readonly evolutionLoading = signal(false);
  readonly evolutionError = signal<string | null>(null);
  readonly evolutionPoints = signal<readonly UiEvolutionPoint[]>([]);

  // Isolated Movement Ledger State (lazy-loaded)
  readonly ledgerHasLoaded = signal(false);
  readonly ledgerLoading = signal(false);
  readonly ledgerError = signal<string | null>(null);
  readonly ledgerItems = signal<readonly CapTableLedgerEntry[]>([]);
  readonly ledgerTotalCount = signal(0);
  readonly ledgerEventType = signal<CapTableLedgerEventType | 'All'>('All');
  readonly ledgerPartnerId = signal<string | null>(null);
  readonly ledgerDateRange = signal<UiDateRange | null>(null);
  readonly ledgerSearch = signal('');
  readonly ledgerPage = signal(1);
  readonly ledgerPageSize = signal(20);
  readonly isExporting = signal(false);
  readonly selectedLedgerEntry = signal<CapTableLedgerEntry | null>(null);

  readonly summary = computed(() => this.apiSummary() ?? EMPTY_SUMMARY);

  readonly kpiTotalAuthorized = computed(() =>
    this.fmt.formatNumber(this.summary().totalAuthorized)
  );
  readonly kpiInTreasury = computed(() =>
    this.fmt.formatNumber(this.summary().inTreasury)
  );
  readonly kpiDistributed = computed(() =>
    this.fmt.formatNumber(this.summary().distributed)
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

  readonly partnerFilterOptions = computed<readonly UiComboboxOption<string>[]>(() =>
    this.summary().entries.map((e) => ({
      label: e.partnerName,
      value: e.partnerId,
      description: `${e.partnerType} · ${this.fmt.formatNumber(e.quotas)} quotas`
    }))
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

  ngOnInit(): void {
    this.loadSummary();
    this.loadEvolution();
  }

  refreshAll(): void {
    this.loadSummary();
    this.loadEvolution();
    if (this.activeTab() === 1 || this.ledgerHasLoaded()) {
      this.loadLedger();
    }
  }

  loadSummary(): void {
    this.summaryLoading.set(true);
    this.summaryError.set(null);

    this.capTableApi.getSummary().subscribe({
      next: (data) => {
        this.apiSummary.set(data);
        this.summaryLoading.set(false);
      },
      error: (err) => {
        const parsed = this.apiErrors.parse(err);
        this.summaryError.set(parsed.message || 'Failed to load Cap Table summary.');
        this.summaryLoading.set(false);
      }
    });
  }

  loadEvolution(): void {
    this.evolutionLoading.set(true);
    this.evolutionError.set(null);

    this.capTableApi.getEvolution(this.evolutionRange()).subscribe({
      next: (res) => {
        this.evolutionPoints.set(res.points);
        this.evolutionLoading.set(false);
      },
      error: (err) => {
        const parsed = this.apiErrors.parse(err);
        this.evolutionError.set(parsed.message || 'Failed to load historical equity evolution.');
        this.evolutionLoading.set(false);
      }
    });
  }

  loadLedger(): void {
    this.ledgerLoading.set(true);
    this.ledgerError.set(null);

    this.capTableApi
      .getLedger(this.currentLedgerFilter(), this.ledgerPage(), this.ledgerPageSize())
      .subscribe({
        next: (res) => {
          this.ledgerItems.set(res.items);
          this.ledgerTotalCount.set(res.totalCount);
          this.ledgerHasLoaded.set(true);
          this.ledgerLoading.set(false);
        },
        error: (err) => {
          const parsed = this.apiErrors.parse(err);
          this.ledgerError.set(parsed.message || 'Failed to load Cap Table movement ledger.');
          this.ledgerLoading.set(false);
        }
      });
  }

  onTabChange(index: number): void {
    this.activeTab.set(index);
    if (index === 1 && !this.ledgerHasLoaded() && !this.ledgerLoading()) {
      this.loadLedger();
    }
  }

  onEvolutionRangeChange(range: CapTableEvolutionRange): void {
    if (this.evolutionRange() === range) return;
    this.evolutionRange.set(range);
    this.loadEvolution();
  }

  onEvolutionDaySelected(point: UiEvolutionPoint): void {
    this.ledgerEventType.set('All');
    this.ledgerPartnerId.set(null);
    this.ledgerSearch.set('');
    this.ledgerDateRange.set({ start: point.date, end: point.date });
    this.ledgerPage.set(1);
    this.activeTab.set(1);
    this.loadLedger();
    this.toast.info(`Filtered Movement Ledger to ${point.date}.`);
  }

  onLedgerEventTypeChange(value: string): void {
    this.ledgerEventType.set((value || 'All') as CapTableLedgerEventType | 'All');
    this.ledgerPage.set(1);
    this.loadLedger();
  }

  onLedgerPartnerChange(value: string | null): void {
    this.ledgerPartnerId.set(value || null);
    this.ledgerPage.set(1);
    this.loadLedger();
  }

  onLedgerDateRangeChange(value: UiDateRange | null): void {
    this.ledgerDateRange.set(value);
    this.ledgerPage.set(1);
    this.loadLedger();
  }

  onLedgerSearchChange(value: string): void {
    this.ledgerSearch.set(value ?? '');
    this.ledgerPage.set(1);
    this.loadLedger();
  }

  onLedgerPageChange(event: UiTablePageEvent): void {
    this.ledgerPage.set(event.page);
    this.ledgerPageSize.set(event.pageSize);
    this.loadLedger();
  }

  clearLedgerFilters(): void {
    this.ledgerEventType.set('All');
    this.ledgerPartnerId.set(null);
    this.ledgerDateRange.set(null);
    this.ledgerSearch.set('');
    this.ledgerPage.set(1);
    this.loadLedger();
  }

  exportFilteredLedgerCsv(): void {
    if (this.isExporting()) return;
    this.isExporting.set(true);

    this.capTableApi.exportLedgerCsv(this.currentLedgerFilter()).subscribe({
      next: (response) => {
        this.isExporting.set(false);
        const blob = response.body;
        if (!blob || typeof document === 'undefined') return;

        const truncated = response.headers.get('X-Export-Truncated') === 'true';
        const today = new Date().toISOString().slice(0, 10);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cap-table-ledger-${today}.csv`;
        a.click();
        URL.revokeObjectURL(url);

        if (truncated) {
          this.toast.warning('Exported first 1,000 matching rows. Narrow filters to export all.');
        } else {
          this.toast.success('Movement Ledger exported to CSV.');
        }
      },
      error: (err) => {
        this.isExporting.set(false);
        const parsed = this.apiErrors.parse(err);
        this.toast.error(parsed.message || 'Failed to export Movement Ledger CSV.');
      }
    });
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
    const qty = this.fmt.formatNumber(row.quantity);
    if (row.eventType === 'Intake') return `+${qty}`;
    if (row.eventType === 'WriteOff') return `-${qty}`;
    return qty;
  }

  formatShortTimestamp(iso: string): string {
    return iso.slice(0, 16).replace('T', ' ');
  }

  private currentLedgerFilter(): CapTableLedgerFilter {
    const range = this.ledgerDateRange();
    return {
      eventType: this.ledgerEventType(),
      partnerId: this.ledgerPartnerId(),
      from: range?.start ?? null,
      to: range?.end ?? null,
      search: this.ledgerSearch()
    };
  }
}
