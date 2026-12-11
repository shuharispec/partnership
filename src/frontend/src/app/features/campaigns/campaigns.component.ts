import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  Campaign,
  CampaignLotAllocationInput,
  CampaignStatus
} from '../../core/models/campaign.models';
import { QuotaLotDto } from '../../core/models/treasury.models';
import { AuthService } from '../../core/services/auth.service';
import { CampaignApiService } from '../../core/services/campaign-api.service';
import { parseApiError } from '../../core/utils/api-error.util';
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
import {
  MOCK_PROTO_CAMPAIGNS,
  MOCK_PROTO_TREASURY_LOTS,
  buildBoundLotsFromInputs,
  computeAvailableForUnbound,
  computeLotFreeQuotas,
  validateLotAllocations
} from './campaign-lot-binding.mock';

@Component({
  selector: 'app-campaigns',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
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
          <ui-breadcrumb [items]="[{ label: 'Partnership', link: '/dashboard' }, { label: 'Campaigns' }]" />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">Campaigns</h1>
          <p class="text-sm text-ink-muted mt-1">
            Create, manage, and publish quota subscription campaigns within treasury limits.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="w-44">
            <ui-select
              id="campaigns-proto-state"
              ariaLabel="Prototype view state"
              [options]="protoStateOptions"
              [ngModel]="mockState.state()"
              (ngModelChange)="onProtoStateChange($event)"
              tooltip="Issue #44 Prototype state switcher (strip before QABacklog)"
            />
          </div>
          @if (auth.isAdmin()) {
            <ui-button variant="primary" (clicked)="openCreateDrawer()">
              + New Campaign
            </ui-button>
          }
        </div>
      </header>

      @if (errorMessage()) {
        <ui-alert
          tone="error"
          title="Failed to load campaigns"
          [message]="errorMessage()!"
          code="CAMPAIGNS_API_ERROR"
          actionLabel="Retry"
          (actionClicked)="loadCampaigns()"
        />
      }

      <section aria-label="Campaigns Summary" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <ui-stat-card
          label="Total Campaigns"
          [value]="campaigns().length"
          [loading]="isLoading()"
        />
        <ui-stat-card
          label="Active Campaigns"
          [value]="activeCount()"
          tone="active"
          [loading]="isLoading()"
        />
        <ui-stat-card
          label="Treasury Available"
          [value]="treasuryAvailableFormatted()"
          tone="brand"
          [loading]="isLoading()"
          tooltip="Remaining unreserved quotas available in treasury"
        />
      </section>

      <ui-card padding="none">
        <div class="p-4 border-b border-edge flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-canvas/50 rounded-t-xl">
          <div class="flex flex-col sm:flex-row gap-3 flex-1">
            <div class="w-full sm:w-72">
              <ui-input
                type="search"
                placeholder="Search campaigns..."
                ariaLabel="Search campaigns"
                [ngModel]="searchTerm()"
                (ngModelChange)="searchTerm.set($event)"
              />
            </div>
            <div class="w-full sm:w-44">
              <ui-select
                ariaLabel="Filter by status"
                [options]="statusFilterOptions"
                [ngModel]="statusFilter()"
                (ngModelChange)="statusFilter.set($event)"
              />
            </div>
          </div>

          <span class="text-xs text-ink-muted tabular-nums shrink-0">
            {{ filteredCampaigns().length }} campaign(s)
          </span>
        </div>

        <ui-table
          [data]="filteredCampaigns()"
          trackBy="id"
          [loading]="isLoading()"
          emptyTitle="No campaigns found"
          emptyDescription="Create a new Draft campaign or adjust your filters."
        >
          <ui-column key="name" header="Campaign" [sortable]="true">
            <ng-template uiCell let-row>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <p class="font-semibold text-ink">{{ row.name }}</p>
                  @if (row.isLotBound && (row.boundLotCount ?? 0) > 0) {
                    <ui-badge
                      tone="brand"
                      tooltip="Campaign settles against specific bound Treasury lots"
                    >
                      {{ row.boundLotCount }} lot{{ row.boundLotCount === 1 ? '' : 's' }} bound
                    </ui-badge>
                  } @else {
                    <ui-badge
                      tone="neutral"
                      tooltip="Unbound campaign — settles FIFO against unreserved Treasury lots"
                    >
                      Unbound
                    </ui-badge>
                  }
                </div>
                <p class="text-[11px] text-ink-muted">
                  Vesting {{ row.vestingMonths }}m · Lock-up {{ row.lockUpMonths }}m
                </p>
              </div>
            </ng-template>
          </ui-column>

          <ui-column key="startDate" header="Period">
            <ng-template uiCell let-row>
              <span class="font-mono text-xs text-ink-secondary">
                {{ row.startDate }} → {{ row.endDate }}
              </span>
            </ng-template>
          </ui-column>

          <ui-column key="remainingQuotas" header="Quotas (Rem / Total)" [numeric]="true" align="end">
            <ng-template uiCell let-row>
              <span class="font-mono tabular-nums">
                {{ row.remainingQuotas.toLocaleString('en-US') }} / {{ row.totalQuotas.toLocaleString('en-US') }}
              </span>
            </ng-template>
          </ui-column>

          <ui-column key="unitPrice" header="Unit Price" [numeric]="true" align="end">
            <ng-template uiCell let-row>
              <span class="font-mono tabular-nums">
                R$ {{ row.unitPrice.toFixed(2) }}
              </span>
            </ng-template>
          </ui-column>

          <ui-column key="status" header="Status">
            <ng-template uiCell let-row>
              <ui-badge [tone]="statusTone(row.status)">
                {{ row.status }}
              </ui-badge>
            </ng-template>
          </ui-column>

          <ui-column key="actions" header="Actions" align="end">
            <ng-template uiCell let-row>
              <div class="flex items-center justify-end gap-2">
                <ui-button variant="ghost" size="sm" (clicked)="viewDetails(row)">
                  View Details
                </ui-button>
                @if (auth.isAdmin()) {
                  @if (row.status === 'Draft') {
                    <ui-button variant="secondary" size="sm" (clicked)="openEditDrawer(row)">
                      Edit
                    </ui-button>
                    <ui-button variant="primary" size="sm" (clicked)="publishCampaign(row)">
                      Publish
                    </ui-button>
                  } @else if (row.status === 'Active') {
                    <ui-button variant="danger" size="sm" (clicked)="closeCampaign(row)">
                      Close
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
          [title]="editingId() ? 'Edit Draft Campaign' : 'New Campaign'"
          subtitle="Configure campaign terms. Quota allocation cannot exceed treasury availability."
          (closed)="closeDrawer()"
        >
          <form [formGroup]="form" (ngSubmit)="saveDraft()" class="p-6 space-y-4">
            @if (formError()) {
              <ui-alert tone="error" [message]="formError()!" />
            }

            <ui-input
              id="campaign-name"
              label="Campaign Name"
              formControlName="name"
              placeholder="e.g. 2027 H1 Partnership Expansion"
              [errors]="getFieldErrors('name')"
            />

            <ui-datepicker
              id="campaign-period"
              label="Campaign Period"
              mode="range"
              formControlName="period"
              [errors]="getFieldErrors('period')"
            />

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ui-input
                id="campaign-quotas"
                label="Total Quotas"
                type="number"
                [min]="1"
                formControlName="totalQuotas"
                [hint]="'Max available: ' + treasuryAvailableFormatted()"
                [errors]="getFieldErrors('totalQuotas')"
              />
              <ui-input
                id="campaign-price"
                label="Unit Price (R$)"
                mask="currency"
                formControlName="unitPrice"
                [errors]="getFieldErrors('unitPrice')"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ui-input
                id="campaign-vesting"
                label="Vesting (months)"
                type="number"
                [min]="0"
                formControlName="vestingMonths"
              />
              <ui-input
                id="campaign-lockup"
                label="Lock-up (months)"
                type="number"
                [min]="0"
                formControlName="lockUpMonths"
              />
            </div>

            <section
              aria-label="Treasury Lot Binding"
              class="rounded-control border border-edge bg-canvas-subtle p-4 space-y-3"
            >
              <div class="flex items-start justify-between gap-3">
                <div>
                  <h3 class="text-sm font-semibold text-ink">Bind Treasury Lots (Optional)</h3>
                  <p class="text-xs text-ink-muted mt-0.5">
                    Reserve specific Active Treasury lots for this Draft. Unbound campaigns settle FIFO.
                  </p>
                </div>
                <ui-switch
                  id="campaign-bind-lots-toggle"
                  label="Bind lots"
                  size="sm"
                  [ngModel]="bindLotsEnabled()"
                  [ngModelOptions]="{ standalone: true }"
                  (ngModelChange)="onToggleBindLots($event)"
                />
              </div>

              @if (bindLotsEnabled()) {
                <div class="space-y-2">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-ink-secondary font-medium">Allocation Progress</span>
                    <span class="font-mono tabular-nums font-semibold text-ink">
                      {{ totalBoundAllocated().toLocaleString('en-US') }} /
                      {{ currentTotalQuotas().toLocaleString('en-US') }} quotas
                    </span>
                  </div>
                  <ui-progress
                    label="Bound lot allocation"
                    [value]="totalBoundAllocated()"
                    [max]="currentTotalQuotas() || 1"
                    [tone]="allocationProgressTone()"
                    size="sm"
                  />
                </div>

                @if (lotAllocationValidation().message; as allocMsg) {
                  <ui-alert
                    tone="warning"
                    [message]="allocMsg"
                    [code]="lotAllocationValidation().code ?? undefined"
                  />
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
                          {{ lot.origin === 'CapitalIncrease' ? 'Capital Increase' : lot.origin }} ·
                          Acquired {{ lot.acquisitionDate }} ·
                          <span class="font-mono tabular-nums font-semibold text-status-active">
                            {{ free.toLocaleString('en-US') }} free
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
                    tooltip="Clear all lot allocations and revert to unbound mode"
                    (clicked)="clearLotBindings()"
                  >
                    Clear / Unbind All
                  </ui-button>
                </div>
              }
            </section>

            <div class="flex justify-end gap-2 pt-4 border-t border-edge">
              <ui-button variant="secondary" (clicked)="closeDrawer()">
                Cancel
              </ui-button>
              <ui-button variant="primary" type="submit" [loading]="saving()">
                Save Draft
              </ui-button>
            </div>
          </form>
        </ui-drawer>
      }
    </div>
  `
})
export class CampaignsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  private readonly campaignApi = inject(CampaignApiService);
  protected readonly mockState = inject(MockStateService);
  private readonly confirm = inject(UiConfirmService);
  private readonly toast = inject(UiToastService);

  readonly protoStateOptions = PROTOTYPE_VIEW_STATES.map((s) => ({
    label: `State: ${s.charAt(0).toUpperCase() + s.slice(1)}`,
    value: s
  }));

  readonly statusFilterOptions = [
    { label: 'All Statuses', value: 'All' },
    { label: 'Draft', value: 'Draft' },
    { label: 'Active', value: 'Active' },
    { label: 'Closed', value: 'Closed' }
  ];

  readonly campaigns = signal<Campaign[]>([]);
  readonly treasuryLots = signal<readonly QuotaLotDto[]>(MOCK_PROTO_TREASURY_LOTS);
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
    this.availableInTreasury().toLocaleString('en-US')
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

  readonly lotAllocationValidation = computed(() =>
    validateLotAllocations(
      this.currentTotalQuotas(),
      this.lotAllocationInputs(),
      this.treasuryLots(),
      this.campaigns(),
      this.editingId()
    )
  );

  readonly allocationProgressTone = computed<'active' | 'pending' | 'danger'>(() => {
    const total = this.currentTotalQuotas();
    const allocated = this.totalBoundAllocated();
    if (allocated === total && total > 0 && this.lotAllocationValidation().valid) {
      return 'active';
    }
    if (allocated > total || this.lotAllocationValidation().code === 'campaign.lot_insufficient_free') {
      return 'danger';
    }
    return 'pending';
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
      this.campaigns.set([]);
      this.availableInTreasury.set(0);
      this.errorMessage.set('Simulated API error: unable to fetch campaigns and lot reservations.');
      return;
    }
    if (state === 'empty') {
      this.isLoading.set(false);
      this.errorMessage.set(null);
      this.campaigns.set([]);
      this.availableInTreasury.set(computeAvailableForUnbound(this.treasuryLots(), []));
      return;
    }
    this.isLoading.set(false);
    this.errorMessage.set(null);
    const seeded = MOCK_PROTO_CAMPAIGNS.map((c) => ({ ...c }));
    this.campaigns.set(seeded);
    this.availableInTreasury.set(computeAvailableForUnbound(this.treasuryLots(), seeded));
  }

  lotFreeForDrawer(lot: QuotaLotDto): number {
    return computeLotFreeQuotas(lot, this.campaigns(), this.editingId());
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
        const parsed = parseApiError(err);
        this.errorMessage.set(parsed.message || 'Could not retrieve subscription campaigns.');
        this.isLoading.set(false);
      }
    });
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
    const validation = validateLotAllocations(
      totalQuotas,
      allocations,
      this.treasuryLots(),
      this.campaigns(),
      this.editingId()
    );
    if (!validation.valid) {
      this.formError.set(validation.message ?? 'Invalid lot allocation.');
      return;
    }

    const boundLots = buildBoundLotsFromInputs(allocations, this.treasuryLots());
    const id = this.editingId();
    const updatedCampaign: Campaign = {
      id: id ?? `cmp-draft-${Date.now()}`,
      name: val.name!.trim(),
      startDate: period.start,
      endDate: period.end,
      totalQuotas,
      remainingQuotas: totalQuotas,
      unitPrice: Number(val.unitPrice),
      vestingMonths: Number(val.vestingMonths ?? 0),
      lockUpMonths: Number(val.lockUpMonths ?? 0),
      status: 'Draft',
      isLotBound: boundLots.length > 0,
      boundLotCount: boundLots.length,
      boundLots
    };

    const nextList = id
      ? this.campaigns().map((c) => (c.id === id ? updatedCampaign : c))
      : [updatedCampaign, ...this.campaigns()];

    this.campaigns.set(nextList);
    this.availableInTreasury.set(computeAvailableForUnbound(this.treasuryLots(), nextList));
    this.toast.success(
      id
        ? boundLots.length > 0
          ? `Draft updated with ${boundLots.length} bound Treasury lot(s).`
          : 'Draft updated in unbound mode (all lot reservations released).'
        : 'Draft campaign created.'
    );
    this.closeDrawer();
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
        const parsed = parseApiError(err);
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
        const parsed = parseApiError(err);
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
