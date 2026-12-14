import { Component, computed, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ApiErrorTranslatorService } from '../../core/i18n/api-error-translator.service';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AdhesionRequest,
  Campaign,
  CampaignDetail,
  CampaignStatus
} from '../../core/models/campaign.models';
import { AuthService } from '../../core/services/auth.service';
import { CampaignApiService } from '../../core/services/campaign-api.service';
import {
  UiAlertComponent,
  UiBadgeComponent,
  UiBadgeTone,
  UiBreadcrumbComponent,
  UiButtonComponent,
  UiCardComponent,
  UiConfirmService,
  UiEmptyStateComponent,
  UiInputComponent,
  UiProgressComponent,
  UiToastService
} from '../../shared/ui';

@Component({
  selector: 'app-campaign-detail',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoPipe,
    UiAlertComponent,
    UiBadgeComponent,
    UiBreadcrumbComponent,
    UiButtonComponent,
    UiCardComponent,
    UiEmptyStateComponent,
    UiInputComponent,
    UiProgressComponent
  ],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <ui-breadcrumb
            [items]="[
              { label: 'Partnership', link: '/dashboard' },
              { label: 'Campaigns', link: '/campaigns' },
              { label: campaign()?.name ?? 'Campaign Detail' }
            ]"
          />
          <div class="mt-1 flex flex-wrap items-center gap-3">
            <h1 class="text-2xl font-bold tracking-tight text-ink">
              {{ campaign()?.name ?? 'Campaign Detail' }}
            </h1>
            @if (campaign(); as current) {
              <ui-badge [tone]="statusTone(current.status)">
                {{ current.status }}
              </ui-badge>
            }
          </div>
          <p class="text-sm text-ink-muted mt-1">
            Review campaign terms, simulate quota acquisition, and submit an adhesion request.
          </p>
        </div>

        <ui-button variant="secondary" (clicked)="goBack()">
          Back to Campaigns
        </ui-button>
      </header>

      @if (isLoading()) {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-busy="true" aria-label="Loading campaign details">
          <div class="lg:col-span-7">
            <ui-card>
              <div class="space-y-4 animate-pulse">
                <div class="h-5 w-48 bg-edge rounded"></div>
                <div class="grid grid-cols-2 gap-4">
                  <div class="h-16 bg-edge/60 rounded-lg"></div>
                  <div class="h-16 bg-edge/60 rounded-lg"></div>
                  <div class="h-16 bg-edge/60 rounded-lg"></div>
                  <div class="h-16 bg-edge/60 rounded-lg"></div>
                </div>
                <div class="h-3 w-full bg-edge/60 rounded-full"></div>
              </div>
            </ui-card>
          </div>
          <div class="lg:col-span-5">
            <ui-card>
              <div class="space-y-4 animate-pulse">
                <div class="h-5 w-40 bg-edge rounded"></div>
                <div class="h-10 w-full bg-edge/60 rounded-lg"></div>
                <div class="h-28 w-full bg-edge/60 rounded-lg"></div>
                <div class="h-10 w-full bg-edge rounded-lg"></div>
              </div>
            </ui-card>
          </div>
        </div>
      } @else if (errorMessage()) {
        <ui-alert
          tone="error"
          [title]="'campaigns.detail.loadErrorTitle' | transloco"
          [message]="errorMessage()!"
          code="CAMPAIGN_DETAIL_API_ERROR"
          [actionLabel]="'common.retry' | transloco"
          (actionClicked)="loadDetail()"
        />
      } @else if (notFound() || !campaign()) {
        <ui-card>
          <ui-empty-state
            [title]="'campaigns.detail.notFoundTitle' | transloco"
            [description]="'campaigns.detail.notFoundDescription' | transloco"
            [actionLabel]="'campaigns.detail.backToCampaigns' | transloco"
            (actionClicked)="goBack()"
          />
        </ui-card>
      } @else {
        @let current = campaign()!;

        @if (current.status !== 'Active') {
          <ui-alert
            tone="warning"
            [title]="'campaigns.detail.inactiveTitle' | transloco"
            [message]="'campaigns.detail.inactiveMessage' | transloco: { status: (('enums.campaignStatus.' + current.status) | transloco) }"
          />
        } @else if (current.remainingQuotas <= 0) {
          <ui-alert
            tone="warning"
            [title]="'campaigns.detail.noQuotasTitle' | transloco"
            [message]="'campaigns.detail.noQuotasMessage' | transloco"
          />
        }

        @if (!auth.partnerId()) {
          <ui-alert
            tone="info"
            [title]="'campaigns.detail.partnerRequiredTitle' | transloco"
            [message]="'campaigns.detail.partnerRequiredMessage' | transloco"
          />
        }

        @if (existingPendingRequest(); as pending) {
          <ui-alert
            tone="info"
            [title]="'campaigns.detail.pendingRequestTitle' | transloco"
            [message]="'campaigns.detail.pendingRequestMessage' | transloco: { quotas: fmt.formatNumber(pending.requestedQuotas), amount: fmt.formatCurrency(pending.totalAmount) }"
          />
        }

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div class="lg:col-span-7 space-y-6">
            <ui-card>
              <div class="space-y-6">
                <div class="flex items-center justify-between gap-4 border-b border-edge pb-4">
                  <div>
                    <h2 class="text-base font-semibold text-ink">{{ 'campaigns.detail.termsTitle' | transloco }}</h2>
                    <p class="text-xs text-ink-muted mt-0.5">
                      {{ 'campaigns.detail.termsSubtitle' | transloco }}
                    </p>
                  </div>
                  <span class="font-mono text-xs text-ink-muted">ID: {{ current.id }}</span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="rounded-lg border border-edge bg-canvas/50 p-4">
                    <p class="text-xs font-medium text-ink-muted uppercase tracking-wider">{{ 'campaigns.detail.unitPrice' | transloco }}</p>
                    <p class="mt-1 text-xl font-bold font-mono tabular-nums text-ink">
                      {{ fmt.formatCurrency(current.unitPrice) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-edge bg-canvas/50 p-4">
                    <p class="text-xs font-medium text-ink-muted uppercase tracking-wider">{{ 'campaigns.detail.availableQuotas' | transloco }}</p>
                    <p class="mt-1 text-xl font-bold font-mono tabular-nums text-ink">
                      {{ fmt.formatNumber(current.remainingQuotas) }}
                      <span class="text-sm font-normal text-ink-muted">
                        / {{ fmt.formatNumber(current.totalQuotas) }}
                      </span>
                    </p>
                  </div>

                  <div class="rounded-lg border border-edge bg-canvas/50 p-4">
                    <p class="text-xs font-medium text-ink-muted uppercase tracking-wider">{{ 'campaigns.detail.offeringPeriod' | transloco }}</p>
                    <p class="mt-1 text-sm font-semibold font-mono text-ink">
                      {{ fmt.formatDate(current.startDate) }} → {{ fmt.formatDate(current.endDate) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-edge bg-canvas/50 p-4">
                    <p class="text-xs font-medium text-ink-muted uppercase tracking-wider">{{ 'campaigns.detail.vestingAndLockup' | transloco }}</p>
                    <p class="mt-1 text-sm font-semibold text-ink">
                      {{ 'campaigns.detail.vestingAndLockupValue' | transloco: { vesting: current.vestingMonths, lockup: current.lockUpMonths } }}
                    </p>
                  </div>
                </div>

                <div class="space-y-2 pt-2">
                  <ui-progress
                    [label]="'campaigns.detail.progressLabel' | transloco"
                    [value]="allocatedQuotas()"
                    [max]="current.totalQuotas"
                    [showValue]="true"
                    [tone]="current.status === 'Active' ? 'brand' : 'pending'"
                  />
                  <p class="text-xs text-ink-muted">
                    {{ 'campaigns.detail.progressSummary' | transloco: { allocated: fmt.formatNumber(allocatedQuotas()), total: fmt.formatNumber(current.totalQuotas) } }}
                  </p>
                </div>
              </div>
            </ui-card>

            <ui-card>
              <div class="space-y-4">
                <div class="flex items-center justify-between gap-3 border-b border-edge pb-3">
                  <div>
                    <h2 class="text-base font-semibold text-ink">{{ 'campaigns.detail.boundLotsTitle' | transloco }}</h2>
                    <p class="text-xs text-ink-muted mt-0.5">
                      {{ 'campaigns.detail.boundLotsSubtitle' | transloco }}
                    </p>
                  </div>
                  @if (boundLots().length > 0) {
                    <ui-badge tone="brand">
                      {{ 'campaigns.table.lotsBound' | transloco: { count: boundLots().length } }}
                    </ui-badge>
                  } @else {
                    <ui-badge tone="neutral">{{ 'campaigns.detail.unboundFifo' | transloco }}</ui-badge>
                  }
                </div>

                @if (boundLots().length > 0) {
                  <div class="space-y-2.5">
                    @for (lot of boundLots(); track lot.lotId) {
                      <div class="rounded-control border border-edge bg-canvas-subtle p-3 space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p class="font-mono text-xs font-semibold text-ink">{{ lot.lotId }}</p>
                            <p class="text-[11px] text-ink-muted">
                              {{ ('enums.lotOrigin.' + lot.origin) | transloco }} ·
                              {{ 'campaigns.drawer.acquiredPrefix' | transloco }} {{ fmt.formatDate(lot.acquisitionDate) }}
                            </p>
                          </div>
                          @if (auth.isAdmin()) {
                            <ui-button
                              variant="ghost"
                              size="sm"
                              [tooltip]="'campaigns.detail.inspectTreasuryTooltip' | transloco"
                              (clicked)="goToTreasury()"
                            >
                              {{ 'campaigns.detail.inspectTreasury' | transloco }}
                            </ui-button>
                          }
                        </div>

                        <div class="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span class="block text-ink-muted">{{ 'campaigns.detail.allocated' | transloco }}</span>
                            <strong class="font-mono tabular-nums text-ink">
                              {{ fmt.formatNumber(lot.allocatedQuotas) }}
                            </strong>
                          </div>
                          <div>
                            <span class="block text-ink-muted">{{ 'campaigns.detail.consumed' | transloco }}</span>
                            <strong class="font-mono tabular-nums text-ink">
                              {{ fmt.formatNumber(lot.consumedQuotas) }}
                            </strong>
                          </div>
                          <div>
                            <span class="block text-ink-muted">{{ 'campaigns.detail.remaining' | transloco }}</span>
                            <strong class="font-mono tabular-nums text-status-active">
                              {{ fmt.formatNumber(lot.remainingQuotas) }}
                            </strong>
                          </div>
                        </div>

                        <ui-progress
                          [label]="lot.lotId"
                          [value]="lot.consumedQuotas"
                          [max]="lot.allocatedQuotas || 1"
                          tone="brand"
                          size="sm"
                        />
                      </div>
                    }
                  </div>
                } @else {
                  <ui-alert
                    tone="info"
                    [message]="'campaigns.detail.unboundInfo' | transloco"
                  />
                }
              </div>
            </ui-card>

            <ui-card>
              <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 class="text-sm font-semibold text-ink">{{ 'campaigns.detail.currentPositionTitle' | transloco }}</h3>
                  <p class="text-xs text-ink-muted mt-0.5">
                    {{ 'campaigns.detail.currentPositionSubtitle' | transloco }}
                  </p>
                </div>
                <div class="text-left sm:text-right">
                  <p class="text-sm font-bold font-mono tabular-nums text-ink">
                    {{ fmt.formatNumber(partnerCurrentQuotas()) }} {{ 'common.quotas' | transloco }}
                  </p>
                  <p class="text-xs font-mono tabular-nums text-ink-muted">
                    {{ fmt.formatPercent(currentOwnershipPct()) }} {{ 'campaigns.detail.ofAuthorized' | transloco: { total: fmt.formatNumber(companyTotalAuthorized()) } }}
                  </p>
                </div>
              </div>
            </ui-card>
          </div>

          <div class="lg:col-span-5">
            <ui-card>
              <div class="space-y-5">
                <div class="border-b border-edge pb-4">
                  <h2 class="text-base font-semibold text-ink">{{ 'campaigns.detail.simulatorTitle' | transloco }}</h2>
                  <p class="text-xs text-ink-muted mt-0.5">
                    {{ 'campaigns.detail.simulatorSubtitle' | transloco }}
                  </p>
                </div>

                @if (submitError()) {
                  <ui-alert tone="error" [message]="submitError()!" />
                }

                <ui-input
                  id="adhesion-quotas"
                  [label]="'campaigns.detail.quotasToAcquire' | transloco"
                  type="number"
                  [min]="1"
                  [max]="current.remainingQuotas"
                  [step]="1"
                  [placeholder]="'campaigns.detail.quotasPlaceholder' | transloco"
                  [disabled]="!canSimulate() || submitting()"
                  [ngModel]="requestedQuotasInput()"
                  (ngModelChange)="onQuotasChange($event)"
                  [hint]="'campaigns.detail.quotasHint' | transloco: { max: fmt.formatNumber(current.remainingQuotas) }"
                  [errors]="quotaErrors()"
                />

                <div class="rounded-xl border border-edge bg-canvas/60 p-4 space-y-3">
                  <div class="flex items-center justify-between text-sm">
                    <span class="text-ink-muted">{{ 'campaigns.detail.totalInvestment' | transloco }}</span>
                    <span class="font-bold font-mono tabular-nums text-ink text-base">
                      {{ fmt.formatCurrency(totalAmount()) }}
                    </span>
                  </div>

                  <div class="border-t border-edge/70 pt-3 flex items-center justify-between text-sm">
                    <span class="text-ink-muted">{{ 'campaigns.detail.incrementalOwnership' | transloco }}</span>
                    <span class="font-semibold font-mono tabular-nums text-brand">
                      +{{ fmt.formatPercent(incrementalOwnershipPct()) }}
                    </span>
                  </div>

                  <div class="flex items-center justify-between text-sm">
                    <span class="text-ink-muted">{{ 'campaigns.detail.projectedOwnership' | transloco }}</span>
                    <span class="font-semibold font-mono tabular-nums text-ink">
                      {{ fmt.formatPercent(projectedTotalOwnershipPct()) }}
                    </span>
                  </div>
                </div>

                <ui-button
                  variant="primary"
                  [fullWidth]="true"
                  [loading]="submitting()"
                  [disabled]="!canSubmit() || submitting()"
                  [tooltip]="submitDisabledReason()"
                  (clicked)="submitAdhesion()"
                >
                  {{ 'campaigns.detail.requestQuotas' | transloco }}
                </ui-button>

                <p class="text-[11px] text-ink-muted leading-relaxed">
                  Submitting creates a <span class="font-semibold text-ink">Pending</span> request.
                  Campaign balance and Cap Table are updated only after Manager approval.
                </p>
              </div>
            </ui-card>
          </div>
        </div>
      }
    </div>
  `
})
export class CampaignDetailComponent {
  private readonly apiErrors = inject(ApiErrorTranslatorService);
  readonly fmt = inject(LocaleFormatService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  private readonly campaignApi = inject(CampaignApiService);
  private readonly confirm = inject(UiConfirmService);
  private readonly toast = inject(UiToastService);

  private readonly campaignId = signal<string>('');
  private readonly detail = signal<CampaignDetail | null>(null);

  readonly isLoading = signal(false);
  readonly submitting = signal(false);
  readonly notFound = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);
  readonly requestedQuotasInput = signal<string | number>(100);
  private readonly touched = signal(false);

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id') ?? '';
      this.campaignId.set(id);
      this.touched.set(false);
      this.submitError.set(null);
      if (id) {
        this.loadDetail();
      } else {
        this.notFound.set(true);
      }
    });
  }

  readonly campaign = computed<Campaign | null>(() => this.detail()?.campaign ?? null);
  readonly boundLots = computed(() => this.campaign()?.boundLots ?? []);
  readonly companyTotalAuthorized = computed(() => this.detail()?.companyTotalAuthorized ?? 0);
  readonly partnerCurrentQuotas = computed(() => this.detail()?.partnerCurrentQuotas ?? 0);
  readonly existingPendingRequest = computed<AdhesionRequest | null>(
    () => this.detail()?.existingPendingRequest ?? null
  );

  readonly allocatedQuotas = computed(() => {
    const current = this.campaign();
    if (!current) return 0;
    return Math.max(0, current.totalQuotas - current.remainingQuotas);
  });

  readonly canSimulate = computed(() => {
    const current = this.campaign();
    return (
      !!this.auth.partnerId() &&
      !!current &&
      current.status === 'Active' &&
      current.remainingQuotas > 0 &&
      !this.existingPendingRequest()
    );
  });

  readonly parsedQuotas = computed<number>(() => {
    const raw = this.requestedQuotasInput();
    if (raw === '' || raw === null || raw === undefined) return 0;
    const num = Number(raw);
    return Number.isFinite(num) ? num : 0;
  });

  readonly quotaErrors = computed<readonly string[]>(() => {
    if (!this.canSimulate() || !this.touched()) return [];
    const current = this.campaign();
    if (!current) return [];
    const qty = this.parsedQuotas();
    if (!Number.isInteger(qty) || qty < 1) {
      return ['Enter a whole number of at least 1 quota.'];
    }
    if (qty > current.remainingQuotas) {
      return [
        `Cannot exceed the ${this.fmt.formatNumber(current.remainingQuotas)} remaining quotas.`
      ];
    }
    return [];
  });

  readonly isValidQuantity = computed(() => {
    const current = this.campaign();
    if (!current) return false;
    const qty = this.parsedQuotas();
    return Number.isInteger(qty) && qty >= 1 && qty <= current.remainingQuotas;
  });

  readonly canSubmit = computed(
    () => this.canSimulate() && this.isValidQuantity()
  );

  readonly submitDisabledReason = computed<string | null>(() => {
    const current = this.campaign();
    if (!current) return null;
    if (!this.auth.partnerId()) {
      return 'Only users with a Partner profile can submit adhesion requests.';
    }
    if (current.status !== 'Active') {
      return 'Only Active campaigns accept adhesion requests.';
    }
    if (current.remainingQuotas <= 0) {
      return 'No quotas remaining in this campaign.';
    }
    if (this.existingPendingRequest()) {
      return 'You already have a Pending adhesion request for this campaign.';
    }
    if (!this.isValidQuantity()) {
      return 'Enter a valid quota quantity within the available balance.';
    }
    return null;
  });

  readonly totalAmount = computed(() => {
    const current = this.campaign();
    if (!current || !this.isValidQuantity()) return 0;
    return this.parsedQuotas() * current.unitPrice;
  });

  readonly currentOwnershipPct = computed(() => {
    const authorized = this.companyTotalAuthorized();
    if (authorized <= 0) return 0;
    return (this.partnerCurrentQuotas() / authorized) * 100;
  });

  readonly incrementalOwnershipPct = computed(() => {
    const authorized = this.companyTotalAuthorized();
    if (!this.isValidQuantity() || authorized <= 0) return 0;
    return (this.parsedQuotas() / authorized) * 100;
  });

  readonly projectedTotalOwnershipPct = computed(() => {
    const authorized = this.companyTotalAuthorized();
    if (authorized <= 0) return 0;
    const extra = this.isValidQuantity() ? this.parsedQuotas() : 0;
    return ((this.partnerCurrentQuotas() + extra) / authorized) * 100;
  });

  loadDetail(): void {
    const id = this.campaignId();
    if (!id) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.notFound.set(false);

    this.campaignApi.getDetail(id).subscribe({
      next: (data) => {
        this.detail.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        if (err?.status === 404) {
          this.notFound.set(true);
          return;
        }
        this.errorMessage.set(this.apiErrors.parse(err).message);
      }
    });
  }

  goToTreasury(): void {
    void this.router.navigate(['/treasury']);
  }

  onQuotasChange(value: string | number): void {
    this.touched.set(true);
    this.submitError.set(null);
    this.requestedQuotasInput.set(value);
  }

  goBack(): void {
    void this.router.navigate(['/campaigns']);
  }

  async submitAdhesion(): Promise<void> {
    this.touched.set(true);
    this.submitError.set(null);
    const current = this.campaign();
    if (!current || !this.canSubmit()) return;

    const qty = this.parsedQuotas();
    const amount = this.totalAmount();

    const confirmed = await this.confirm.confirm({
      title: 'Confirm adhesion request?',
      message: `Request ${this.fmt.formatNumber(qty)} quotas in "${current.name}" for R$ ${this.formatCurrency(amount)}? Your request will enter the Approval Queue with Pending status.`,
      confirmLabel: 'Submit Request',
      tone: 'default'
    });

    if (!confirmed) return;

    this.submitting.set(true);
    this.campaignApi.submitAdhesion(current.id, { requestedQuotas: qty }).subscribe({
      next: (created) => {
        this.submitting.set(false);
        this.detail.update((prev) =>
          prev ? { ...prev, existingPendingRequest: created } : prev
        );
        this.toast.success('Adhesion request submitted with Pending status.', {
          title: 'Request Submitted'
        });
      },
      error: (err) => {
        this.submitting.set(false);
        this.submitError.set(this.apiErrors.parse(err).message);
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

  formatCurrency(value: number): string {
    return this.fmt.formatNumber(value, 2);
  }
}
