import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ApiErrorTranslatorService } from '../../core/i18n/api-error-translator.service';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import {
  Campaign,
  CampaignLotAllocationInput,
  CampaignStatus
} from '../../core/models/campaign.models';
import { QuotaLotDto } from '../../core/models/treasury.models';
import { AuthService } from '../../core/services/auth.service';
import { CampaignApiService } from '../../core/services/campaign-api.service';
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
  UiDateRange,
  UiDatepickerComponent,
  UiDrawerComponent,
  UiInputComponent,
  UiProgressComponent,
  UiSelectComponent,
  UiStatCardComponent,
  UiSwitchComponent,
  UiTableComponent,
  UiToastService
} from '../../shared/ui';

@Component({
  selector: 'app-campaigns',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    TranslocoPipe,
    UiAlertComponent,
    UiBadgeComponent,
    UiBreadcrumbComponent,
    UiButtonComponent,
    UiCardComponent,
    UiCellDirective,
    UiColumnDirective,
    UiDatepickerComponent,
    UiDrawerComponent,
    UiInputComponent,
    UiProgressComponent,
    UiSelectComponent,
    UiStatCardComponent,
    UiSwitchComponent,
    UiTableComponent
  ],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <ui-breadcrumb [items]="[{ label: 'Partnership', link: '/dashboard' }, { label: ('campaigns.breadcrumb' | transloco) }]" />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">{{ 'campaigns.title' | transloco }}</h1>
          <p class="text-sm text-ink-muted mt-1">
            {{ 'campaigns.subtitle' | transloco }}
          </p>
        </div>

        @if (auth.isAdmin()) {
          <ui-button variant="primary" (clicked)="openCreateDrawer()">
            + {{ 'campaigns.newCampaign' | transloco }}
          </ui-button>
        }
      </header>

      @if (errorMessage()) {
        <ui-alert
          tone="error"
          [title]="'campaigns.loadErrorTitle' | transloco"
          [message]="errorMessage()!"
          code="CAMPAIGNS_API_ERROR"
          [actionLabel]="'common.retry' | transloco"
          (actionClicked)="loadCampaigns()"
        />
      }

      <section [attr.aria-label]="'campaigns.summaryAria' | transloco" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <ui-stat-card
          [label]="'campaigns.kpi.total' | transloco"
          [value]="campaigns().length"
          [loading]="isLoading()"
        />
        <ui-stat-card
          [label]="'campaigns.kpi.active' | transloco"
          [value]="activeCount()"
          tone="active"
          [loading]="isLoading()"
        />
        <ui-stat-card
          [label]="'campaigns.kpi.treasuryAvailable' | transloco"
          [value]="treasuryAvailableFormatted()"
          tone="brand"
          [loading]="isLoading()"
          [tooltip]="'campaigns.kpi.treasuryAvailableTooltip' | transloco"
        />
      </section>

      <ui-card padding="none">
        <div class="p-4 border-b border-edge flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-canvas/50 rounded-t-xl">
          <div class="flex flex-col sm:flex-row gap-3 flex-1">
            <div class="w-full sm:w-72">
              <ui-input
                type="search"
                [placeholder]="'campaigns.filters.searchPlaceholder' | transloco"
                [ariaLabel]="'campaigns.filters.searchAria' | transloco"
                [ngModel]="searchTerm()"
                (ngModelChange)="searchTerm.set($event)"
              />
            </div>
            <div class="w-full sm:w-44">
              <ui-select
                [ariaLabel]="'campaigns.filters.statusAria' | transloco"
                [options]="statusFilterOptions"
                [ngModel]="statusFilter()"
                (ngModelChange)="statusFilter.set($event)"
              />
            </div>
          </div>

          <span class="text-xs text-ink-muted tabular-nums shrink-0">
            {{ 'campaigns.filters.count' | transloco: { count: filteredCampaigns().length } }}
          </span>
        </div>

        <ui-table
          [data]="filteredCampaigns()"
          trackBy="id"
          [loading]="isLoading()"
          [emptyTitle]="'campaigns.table.emptyTitle' | transloco"
          [emptyDescription]="'campaigns.table.emptyDescription' | transloco"
        >
          <ui-column key="name" [header]="'campaigns.table.campaign' | transloco" [sortable]="true">
            <ng-template uiCell let-row>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <p class="font-semibold text-ink">{{ row.name }}</p>
                  @if (row.isLotBound && (row.boundLotCount ?? 0) > 0) {
                    <ui-badge
                      tone="brand"
                      [tooltip]="'campaigns.table.lotsBoundTooltip' | transloco"
                    >
                      {{ 'campaigns.table.lotsBound' | transloco: { count: row.boundLotCount } }}
                    </ui-badge>
                  } @else {
                    <ui-badge
                      tone="neutral"
                      [tooltip]="'campaigns.table.unboundTooltip' | transloco"
                    >
                      {{ 'campaigns.table.unbound' | transloco }}
                    </ui-badge>
                  }
                </div>
                <p class="text-[11px] text-ink-muted">
                  {{ 'campaigns.table.termsSummary' | transloco: { vesting: row.vestingMonths, lockup: row.lockUpMonths } }}
                </p>
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="startDate" [header]="'campaigns.table.period' | transloco">
            <ng-template uiCell let-row>
              <span class="font-mono text-xs text-ink-secondary">
                {{ fmt.formatDate(row.startDate) }} → {{ fmt.formatDate(row.endDate) }}
              </span>
            </ng-template>
          </ui-column>

          <ui-column key="remainingQuotas" [header]="'campaigns.table.quotas' | transloco" [numeric]="true" align="end">
            <ng-template uiCell let-row>
              <span class="font-mono tabular-nums">
                {{ fmt.formatNumber(row.remainingQuotas) }} / {{ fmt.formatNumber(row.totalQuotas) }}
              </span>
            </ng-template>
          </ui-column>

          <ui-column key="unitPrice" [header]="'campaigns.table.unitPrice' | transloco" [numeric]="true" align="end">
            <ng-template uiCell let-row>
              <span class="font-mono tabular-nums">
                {{ fmt.formatCurrency(row.unitPrice) }}
              </span>
            </ng-template>
          </ui-column>

          <ui-column key="status" [header]="'common.status' | transloco">
            <ng-template uiCell let-row>
              <ui-badge [tone]="statusTone(row.status)">
                {{ ('enums.campaignStatus.' + row.status) | transloco }}
              </ui-badge>
            </ng-template>
          </ui-column>

          <ui-column key="actions" [header]="'common.actions' | transloco" align="end">
            <ng-template uiCell let-row>
              <div class="flex items-center justify-end gap-2">
                <ui-button variant="ghost" size="sm" (clicked)="viewDetails(row)">
                  {{ 'campaigns.table.viewDetails' | transloco }}
                </ui-button>
                @if (auth.isAdmin()) {
                  @if (row.status === 'Draft') {
                    <ui-button variant="secondary" size="sm" (clicked)="openEditDrawer(row)">
                      {{ 'common.edit' | transloco }}
                    </ui-button>
                    <ui-button variant="primary" size="sm" (clicked)="publishCampaign(row)">
                      {{ 'campaigns.table.publish' | transloco }}
                    </ui-button>
                  } @else if (row.status === 'Active') {
                    <ui-button variant="danger" size="sm" (clicked)="closeCampaign(row)">
                      {{ 'campaigns.table.close' | transloco }}
                    </ui-button>
                  }
                }
              </div>
            </ng-template>
          </ui-column>
        </ui-table>
      </ui-card>

      @if (drawerOpen()) {
        <ui-drawer
          [title]="(editingId() ? 'campaigns.drawer.editTitle' : 'campaigns.drawer.newTitle') | transloco"
          [subtitle]="'campaigns.drawer.subtitle' | transloco"
          (closed)="closeDrawer()"
        >
          <form [formGroup]="form" (ngSubmit)="saveDraft()" class="p-6 space-y-4">
            @if (formError()) {
              <ui-alert tone="error" [message]="formError()!" />
            }

            <ui-input
              id="campaign-name"
              [label]="'campaigns.drawer.name' | transloco"
              formControlName="name"
              [placeholder]="'campaigns.drawer.namePlaceholder' | transloco"
              [errors]="getFieldErrors('name')"
            />

            <ui-datepicker
              id="campaign-period"
              [label]="'campaigns.drawer.period' | transloco"
              mode="range"
              formControlName="period"
              [errors]="getFieldErrors('period')"
            />

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ui-input
                id="campaign-quotas"
                [label]="'campaigns.drawer.totalQuotas' | transloco"
                type="number"
                [min]="1"
                formControlName="totalQuotas"
                [hint]="'campaigns.drawer.maxAvailable' | transloco: { max: treasuryAvailableFormatted() }"
                [errors]="getFieldErrors('totalQuotas')"
              />
              <ui-input
                id="campaign-price"
                [label]="'campaigns.drawer.unitPrice' | transloco"
                mask="currency"
                formControlName="unitPrice"
                [errors]="getFieldErrors('unitPrice')"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ui-input
                id="campaign-vesting"
                [label]="'campaigns.drawer.vestingMonths' | transloco"
                type="number"
                [min]="0"
                formControlName="vestingMonths"
              />
              <ui-input
                id="campaign-lockup"
                [label]="'campaigns.drawer.lockUpMonths' | transloco"
                type="number"
                [min]="0"
                formControlName="lockUpMonths"
              />
            </div>

            <section
              [attr.aria-label]="'campaigns.drawer.bindSectionAria' | transloco"
              class="rounded-control border border-edge bg-canvas-subtle p-4 space-y-3"
            >
              <div class="flex items-start justify-between gap-3">
                <div>
                  <h3 class="text-sm font-semibold text-ink">{{ 'campaigns.drawer.bindTitle' | transloco }}</h3>
                  <p class="text-xs text-ink-muted mt-0.5">
                    {{ 'campaigns.drawer.bindSubtitle' | transloco }}
                  </p>
                </div>
                <ui-switch
                  id="campaign-bind-lots-toggle"
                  [label]="'campaigns.drawer.bindToggle' | transloco"
                  size="sm"
                  [ngModel]="bindLotsEnabled()"
                  [ngModelOptions]="{ standalone: true }"
                  (ngModelChange)="onToggleBindLots($event)"
                />
              </div>

              @if (bindLotsEnabled()) {
                <div class="space-y-2">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-ink-secondary font-medium">{{ 'campaigns.drawer.allocationProgress' | transloco }}</span>
                    <span class="font-mono tabular-nums font-semibold text-ink">
                      {{ fmt.formatNumber(totalBoundAllocated()) }} /
                      {{ fmt.formatNumber(currentTotalQuotas()) }} {{ 'common.quotas' | transloco }}
                    </span>
                  </div>
                  <ui-progress
                    [label]="'campaigns.drawer.allocationBarLabel' | transloco"
                    [value]="totalBoundAllocated()"
                    [max]="currentTotalQuotas() || 1"
                    [tone]="allocationProgressTone()"
                    size="sm"
                  />
                </div>

                @if (lotAllocationError(); as allocMsg) {
                  <ui-alert tone="warning" [message]="allocMsg" />
                }

                <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
                  @for (lot of activeTreasuryLots(); track lot.id) {
                    @let free = lotFreeForDrawer(lot);
                    <div class="rounded-control border border-edge bg-surface p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div class="min-w-0">
                        <p class="font-mono text-xs font-semibold text-ink truncate">
                          {{ lot.id }}
                        </p>
                        <p class="text-[11px] text-ink-muted">
                          {{ ('enums.lotOrigin.' + lot.origin) | transloco }} ·
                          {{ 'campaigns.drawer.acquiredPrefix' | transloco }} {{ fmt.formatDate(lot.acquisitionDate) }} ·
                          <span class="font-mono tabular-nums font-semibold text-status-active">
                            {{ fmt.formatNumber(free) }} {{ 'campaigns.drawer.freeSuffix' | transloco }}
                          </span>
                        </p>
                      </div>
                      <div class="w-full sm:w-36 shrink-0">
                        <ui-input
                          [id]="'lot-alloc-' + lot.id"
                          type="number"
                          [min]="0"
                          [max]="free"
                          placeholder="0"
                          [ariaLabel]="'Allocate quotas from ' + lot.id"
                          [ngModel]="lotAllocationFor(lot.id)"
                          [ngModelOptions]="{ standalone: true }"
                          (ngModelChange)="onLotAllocationChange(lot.id, $event)"
                        />
                      </div>
                    </div>
                  }
                </div>

                <div class="flex justify-end">
                  <ui-button
                    variant="ghost"
                    size="sm"
                    [tooltip]="'campaigns.drawer.clearUnbindTooltip' | transloco"
                    (clicked)="clearLotBindings()"
                  >
                    {{ 'campaigns.drawer.clearUnbindAll' | transloco }}
                  </ui-button>
                </div>
              }
            </section>

            <div class="flex justify-end gap-2 pt-4 border-t border-edge">
              <ui-button variant="secondary" (clicked)="closeDrawer()">
                {{ 'common.cancel' | transloco }}
              </ui-button>
              <ui-button variant="primary" type="submit" [loading]="saving()">
                {{ 'campaigns.drawer.saveDraft' | transloco }}
              </ui-button>
            </div>
          </form>
        </ui-drawer>
      }
    </div>
  `
})
export class CampaignsComponent implements OnInit {
  private readonly apiErrors = inject(ApiErrorTranslatorService);
  readonly fmt = inject(LocaleFormatService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  private readonly campaignApi = inject(CampaignApiService);
  private readonly treasuryService = inject(TreasuryService);
  private readonly confirm = inject(UiConfirmService);
  private readonly toast = inject(UiToastService);

  readonly statusFilterOptions = [
    { label: 'All Statuses', value: 'All' },
    { label: 'Draft', value: 'Draft' },
    { label: 'Active', value: 'Active' },
    { label: 'Closed', value: 'Closed' }
  ];

  readonly campaigns = signal<Campaign[]>([]);
  readonly treasuryLots = signal<readonly QuotaLotDto[]>([]);
  readonly availableInTreasury = signal(0);
  readonly isLoading = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly searchTerm = signal('');
  readonly statusFilter = signal<'All' | CampaignStatus>('All');
  readonly drawerOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly formError = signal<string | null>(null);
  readonly bindLotsEnabled = signal(false);
  readonly lotAllocationsMap = signal<Record<string, number>>({});

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    period: [{ start: '2027-01-01', end: '2027-03-31' } as UiDateRange, [Validators.required]],
    totalQuotas: [5000, [Validators.required, Validators.min(1)]],
    unitPrice: [12.5, [Validators.required, Validators.min(0.01)]],
    vestingMonths: [36, [Validators.required, Validators.min(0)]],
    lockUpMonths: [12, [Validators.required, Validators.min(0)]]
  });

  readonly activeCount = computed(
    () => this.campaigns().filter((c) => c.status === 'Active').length
  );

  readonly treasuryAvailableFormatted = computed(() =>
    this.fmt.formatNumber(this.availableInTreasury())
  );

  readonly filteredCampaigns = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();

    return this.campaigns().filter((c) => {
      const matchesTerm = !term || c.name.toLowerCase().includes(term);
      const matchesStatus = status === 'All' || c.status === status;
      return matchesTerm && matchesStatus;
    });
  });

  readonly activeTreasuryLots = computed(() =>
    this.treasuryLots().filter((l) => l.ownerType === 'Treasury' && l.status === 'Active')
  );

  readonly currentTotalQuotas = computed(() => Number(this.form.get('totalQuotas')?.value ?? 0));

  readonly lotAllocationInputs = computed<CampaignLotAllocationInput[]>(() => {
    if (!this.bindLotsEnabled()) {
      return [];
    }
    const map = this.lotAllocationsMap();
    return Object.entries(map)
      .filter(([, qty]) => Number(qty) > 0)
      .map(([lotId, qty]) => ({ lotId, allocatedQuotas: Number(qty) }));
  });

  readonly totalBoundAllocated = computed(() =>
    this.lotAllocationInputs().reduce((sum, item) => sum + item.allocatedQuotas, 0)
  );

  readonly lotAllocationError = computed<string | null>(() => {
    const inputs = this.lotAllocationInputs();
    if (inputs.length === 0) return null;
    const total = this.currentTotalQuotas();
    const sum = this.totalBoundAllocated();
    if (sum !== total) {
      return `Bound lot allocations (${this.fmt.formatNumber(sum)}) must equal Total Quotas (${this.fmt.formatNumber(total)}).`;
    }
    return null;
  });

  readonly allocationProgressTone = computed<'active' | 'pending' | 'danger'>(() => {
    const total = this.currentTotalQuotas();
    const allocated = this.totalBoundAllocated();
    if (allocated === total && total > 0) {
      return 'active';
    }
    if (allocated > total) {
      return 'danger';
    }
    return 'pending';
  });

  ngOnInit(): void {
    this.loadCampaigns();
  }

  loadCampaigns(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.campaignApi.getCampaigns().subscribe({
      next: (res) => {
        this.campaigns.set(res.items);
        this.availableInTreasury.set(res.availableInTreasury);
        this.isLoading.set(false);
      },
      error: (err) => {
        const parsed = this.apiErrors.parse(err);
        this.errorMessage.set(parsed.message || 'Could not retrieve subscription campaigns.');
        this.isLoading.set(false);
      }
    });

    if (this.auth.isAdmin()) {
      this.treasuryService.getLots('Treasury', 'Active').subscribe({
        next: (res) => this.treasuryLots.set(res.lots),
        error: () => {
          // Non-blocking: lot picker will show empty if Treasury endpoint is unavailable.
        }
      });
    }
  }

  lotFreeForDrawer(lot: QuotaLotDto): number {
    return lot.freeQuotas ?? lot.availableQuotas;
  }

  lotAllocationFor(lotId: string): number {
    return this.lotAllocationsMap()[lotId] ?? 0;
  }

  onToggleBindLots(enabled: boolean): void {
    this.bindLotsEnabled.set(enabled);
    if (!enabled) {
      this.lotAllocationsMap.set({});
    }
  }

  onLotAllocationChange(lotId: string, rawValue: unknown): void {
    const parsed = Math.max(0, Math.floor(Number(rawValue) || 0));
    this.lotAllocationsMap.update((prev) => ({ ...prev, [lotId]: parsed }));
  }

  clearLotBindings(): void {
    this.lotAllocationsMap.set({});
    this.bindLotsEnabled.set(false);
  }

  viewDetails(campaign: Campaign): void {
    void this.router.navigate(['/campaigns', campaign.id]);
  }

  statusTone(status: CampaignStatus): UiBadgeTone {
    switch (status) {
      case 'Active':
        return 'active';
      case 'Draft':
        return 'pending';
      case 'Closed':
        return 'neutral';
    }
  }

  openCreateDrawer(): void {
    this.editingId.set(null);
    this.formError.set(null);
    this.bindLotsEnabled.set(false);
    this.lotAllocationsMap.set({});
    this.form.reset({
      name: '',
      period: { start: '2027-01-01', end: '2027-03-31' },
      totalQuotas: 5000,
      unitPrice: 12.5,
      vestingMonths: 36,
      lockUpMonths: 12
    });
    this.drawerOpen.set(true);
  }

  openEditDrawer(campaign: Campaign): void {
    if (campaign.status !== 'Draft') return;
    this.editingId.set(campaign.id);
    this.formError.set(null);
    const initialMap: Record<string, number> = {};
    for (const bound of campaign.boundLots ?? []) {
      initialMap[bound.lotId] = bound.allocatedQuotas;
    }
    this.lotAllocationsMap.set(initialMap);
    this.bindLotsEnabled.set((campaign.boundLots?.length ?? 0) > 0);
    this.form.reset({
      name: campaign.name,
      period: { start: campaign.startDate, end: campaign.endDate },
      totalQuotas: campaign.totalQuotas,
      unitPrice: campaign.unitPrice,
      vestingMonths: campaign.vestingMonths,
      lockUpMonths: campaign.lockUpMonths
    });
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editingId.set(null);
  }

  saveDraft(): void {
    this.form.markAllAsTouched();
    this.formError.set(null);

    if (this.form.invalid) return;

    const val = this.form.getRawValue();
    const period = val.period;
    if (!period?.start || !period?.end || period.end < period.start) {
      this.formError.set('End date must be on or after start date.');
      return;
    }

    const totalQuotas = Number(val.totalQuotas ?? 0);
    const allocations = this.lotAllocationInputs();
    if (allocations.length > 0) {
      const sum = allocations.reduce((s, a) => s + a.allocatedQuotas, 0);
      if (sum !== totalQuotas) {
        this.formError.set(
          `Bound lot allocations (${this.fmt.formatNumber(sum)}) must equal Total Quotas (${this.fmt.formatNumber(totalQuotas)}).`
        );
        return;
      }
    }

    const payload = {
      name: val.name!.trim(),
      startDate: period.start,
      endDate: period.end,
      totalQuotas,
      unitPrice: Number(val.unitPrice),
      vestingMonths: Number(val.vestingMonths ?? 0),
      lockUpMonths: Number(val.lockUpMonths ?? 0),
      lotAllocations: allocations
    };

    this.saving.set(true);
    const id = this.editingId();
    const request$ = id
      ? this.campaignApi.update(id, payload)
      : this.campaignApi.create(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(id ? 'Draft campaign updated.' : 'Draft campaign created.');
        this.closeDrawer();
        this.loadCampaigns();
      },
      error: (err) => {
        this.saving.set(false);
        const parsed = this.apiErrors.parse(err);
        this.formError.set(parsed.message || 'Failed to save campaign.');
      }
    });
  }

  async publishCampaign(campaign: Campaign): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'Publish Campaign',
      message: `Publishing "${campaign.name}" will lock its quota and price parameters. Continue?`,
      confirmLabel: 'Publish',
      tone: 'default'
    });

    if (!confirmed) return;

    this.campaignApi.publish(campaign.id).subscribe({
      next: () => {
        this.toast.success(`"${campaign.name}" is now Active.`);
        this.loadCampaigns();
      },
      error: (err) => {
        const parsed = this.apiErrors.parse(err);
        this.toast.error(parsed.message || 'Failed to publish campaign.');
      }
    });
  }

  async closeCampaign(campaign: Campaign): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'Close Campaign',
      message: `Closing "${campaign.name}" will stop new subscriptions. Continue?`,
      confirmLabel: 'Close Campaign',
      tone: 'danger'
    });

    if (!confirmed) return;

    this.campaignApi.close(campaign.id).subscribe({
      next: () => {
        this.toast.info(`"${campaign.name}" has been closed.`);
        this.loadCampaigns();
      },
      error: (err) => {
        const parsed = this.apiErrors.parse(err);
        this.toast.error(parsed.message || 'Failed to close campaign.');
      }
    });
  }

  getFieldErrors(field: 'name' | 'period' | 'totalQuotas' | 'unitPrice'): readonly string[] {
    const ctrl = this.form.get(field);
    if (!ctrl || !ctrl.touched || ctrl.valid) return [];
    if (ctrl.hasError('required')) return ['This field is required.'];
    if (ctrl.hasError('minlength')) return ['Must be at least 3 characters.'];
    if (ctrl.hasError('min')) return ['Value must be greater than zero.'];
    return ['Invalid value.'];
  }
}
