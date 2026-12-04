import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CreatePartnerRequest,
  PARTNER_STATUSES,
  PARTNER_TIERS,
  ParsedApiError,
  Partner,
  PartnerStatus,
  PartnerTier,
  UpdatePartnerRequest
} from '../../core/models/partner.models';
import { AuthService } from '../../core/services/auth.service';
import { PartnerApiService } from '../../core/services/partner-api.service';
import { parseApiError } from '../../core/utils/api-error.util';
import {
  UiAlertComponent,
  UiBadgeComponent,
  UiBadgeTone,
  UiButtonComponent,
  UiCardComponent,
  UiEmptyStateComponent,
  UiInputComponent,
  UiSelectComponent,
  UiStatCardComponent
} from '../../shared/ui';
import { PartnerFormComponent } from './partner-form.component';

@Component({
  selector: 'app-partner-list',
  standalone: true,
  imports: [
    FormsModule,
    PartnerFormComponent,
    UiAlertComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiCardComponent,
    UiEmptyStateComponent,
    UiInputComponent,
    UiSelectComponent,
    UiStatCardComponent
  ],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-ink">Partner Directory</h1>
          <p class="text-sm text-ink-muted mt-1">
            Manage B2B onboarding, tier progression, and partner lifecycle status.
          </p>
        </div>
        <ui-button variant="primary" (clicked)="openCreateDrawer()">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          New Partner
        </ui-button>
      </header>

      <section aria-label="Directory Summary" class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ui-stat-card label="Total Matching" [value]="totalCount()" [loading]="loading()" />
        <ui-stat-card label="Active (Page)" [value]="activeCount()" tone="active" [loading]="loading()" />
        <ui-stat-card label="Pending (Page)" [value]="pendingCount()" tone="pending" [loading]="loading()" />
        <ui-stat-card label="Gold Tier (Page)" [value]="goldCount()" tone="brand" [loading]="loading()" />
      </section>

      <ui-card padding="none">
        <div class="p-4 border-b border-edge flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-canvas/50 rounded-t-xl">
          <div class="flex flex-col sm:flex-row gap-3 flex-1">
            <div class="w-full sm:max-w-xs">
              <ui-input
                type="search"
                ariaLabel="Search partners"
                placeholder="Search name, Tax ID, or email…"
                [ngModel]="search()"
                (ngModelChange)="onSearchChange($event)"
              />
            </div>
            <div class="w-full sm:w-40">
              <ui-select
                ariaLabel="Filter by tier"
                emptyOptionLabel="All Tiers"
                [options]="tiers"
                [ngModel]="selectedTier()"
                (ngModelChange)="onTierFilterChange($event)"
              />
            </div>
            <div class="w-full sm:w-44">
              <ui-select
                ariaLabel="Filter by status"
                emptyOptionLabel="All Statuses"
                [options]="statuses"
                [ngModel]="selectedStatus()"
                (ngModelChange)="onStatusFilterChange($event)"
              />
            </div>
          </div>
          @if (search() || selectedTier() || selectedStatus()) {
            <ui-button variant="ghost" size="sm" (clicked)="clearFilters()">
              Clear filters
            </ui-button>
          }
        </div>

        @if (bannerError()) {
          <div class="mx-4 mt-4">
            <ui-alert
              tone="error"
              [message]="bannerError()!.message"
              actionLabel="Retry"
              (actionClicked)="loadPartners()"
            />
          </div>
        }

        @if (loading()) {
          <div class="p-10 text-center text-sm text-ink-muted">Loading partners…</div>
        } @else if (partners().length === 0) {
          <ui-empty-state
            title="No partners found"
            description="Adjust your filters or onboard your first partner."
          />
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-edge text-left text-sm">
              <thead class="bg-canvas text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th class="px-5 py-3.5">Partner</th>
                  <th class="px-5 py-3.5">Tax ID</th>
                  <th class="px-5 py-3.5">Tier</th>
                  <th class="px-5 py-3.5">Status</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-canvas-subtle bg-surface">
                @for (partner of partners(); track partner.id) {
                  <tr class="hover:bg-canvas/80 transition-colors">
                    <td class="px-5 py-3.5">
                      <p class="font-semibold text-ink">{{ partner.name }}</p>
                      <p class="text-xs text-ink-muted">{{ partner.email }}</p>
                    </td>
                    <td class="px-5 py-3.5 font-mono text-xs tabular-nums text-ink-secondary">
                      {{ partner.taxId }}
                    </td>
                    <td class="px-5 py-3.5">
                      <ui-badge [tone]="tierBadgeTone(partner.tier)">
                        {{ partner.tier }}
                      </ui-badge>
                    </td>
                    <td class="px-5 py-3.5">
                      <ui-badge [tone]="statusBadgeTone(partner.status)">
                        {{ partner.status }}
                      </ui-badge>
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <ui-button variant="secondary" size="sm" (clicked)="openEditDrawer(partner)">
                        Edit
                      </ui-button>
                      @if (auth.isAdmin()) {
                        <ui-button variant="danger" size="sm" (clicked)="deletePartner(partner)">
                          Delete
                        </ui-button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <footer class="px-5 py-3.5 border-t border-edge bg-canvas/50 rounded-b-xl flex items-center justify-between text-xs text-ink-secondary">
            <span class="tabular-nums">
              Page {{ page() }} of {{ Math.max(totalPages(), 1) }} ({{ totalCount() }} total)
            </span>
            <div class="flex items-center gap-2">
              <ui-button
                variant="secondary"
                size="sm"
                [disabled]="page() <= 1"
                (clicked)="goToPage(page() - 1)"
              >
                Previous
              </ui-button>
              <ui-button
                variant="secondary"
                size="sm"
                [disabled]="page() >= totalPages()"
                (clicked)="goToPage(page() + 1)"
              >
                Next
              </ui-button>
            </div>
          </footer>
        }
      </ui-card>
    </div>

    @if (drawerOpen()) {
      <app-partner-form
        [partner]="editingPartner()"
        [saving]="saving()"
        [error]="formError()"
        (savedCreate)="handleCreate($event)"
        (savedUpdate)="handleUpdate($event)"
        (cancelled)="closeDrawer()"
      />
    }
  `
})
export class PartnerListComponent implements OnInit {
  private readonly api = inject(PartnerApiService);
  protected readonly auth = inject(AuthService);
  protected readonly Math = Math;

  readonly tiers = PARTNER_TIERS;
  readonly statuses = PARTNER_STATUSES;

  readonly partners = signal<Partner[]>([]);
  readonly totalCount = signal(0);
  readonly totalPages = signal(0);
  readonly page = signal(1);
  readonly pageSize = 10;

  readonly search = signal('');
  readonly selectedTier = signal<PartnerTier | ''>('');
  readonly selectedStatus = signal<PartnerStatus | ''>('');

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly bannerError = signal<ParsedApiError | null>(null);

  readonly drawerOpen = signal(false);
  readonly editingPartner = signal<Partner | null>(null);
  readonly formError = signal<ParsedApiError | null>(null);

  readonly activeCount = computed(() => this.partners().filter((p) => p.status === 'Active').length);
  readonly pendingCount = computed(() => this.partners().filter((p) => p.status === 'Pending').length);
  readonly goldCount = computed(() => this.partners().filter((p) => p.tier === 'Gold').length);

  ngOnInit(): void {
    this.loadPartners();
  }

  loadPartners(): void {
    this.loading.set(true);
    this.bannerError.set(null);

    this.api
      .list({
        search: this.search(),
        tier: this.selectedTier(),
        status: this.selectedStatus(),
        page: this.page(),
        pageSize: this.pageSize
      })
      .subscribe({
        next: (response) => {
          this.partners.set(response.items);
          this.totalCount.set(response.totalCount);
          this.totalPages.set(response.totalPages);
          this.loading.set(false);
        },
        error: (err) => {
          this.bannerError.set(parseApiError(err));
          this.loading.set(false);
        }
      });
  }

  onSearchChange(value: string): void {
    this.search.set(value);
    this.page.set(1);
    this.loadPartners();
  }

  onTierFilterChange(value: string): void {
    this.selectedTier.set(value as PartnerTier | '');
    this.page.set(1);
    this.loadPartners();
  }

  onStatusFilterChange(value: string): void {
    this.selectedStatus.set(value as PartnerStatus | '');
    this.page.set(1);
    this.loadPartners();
  }

  clearFilters(): void {
    this.search.set('');
    this.selectedTier.set('');
    this.selectedStatus.set('');
    this.page.set(1);
    this.loadPartners();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) {
      return;
    }
    this.page.set(nextPage);
    this.loadPartners();
  }

  openCreateDrawer(): void {
    this.editingPartner.set(null);
    this.formError.set(null);
    this.drawerOpen.set(true);
  }

  openEditDrawer(partner: Partner): void {
    this.editingPartner.set(partner);
    this.formError.set(null);
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editingPartner.set(null);
    this.formError.set(null);
  }

  handleCreate(request: CreatePartnerRequest): void {
    this.saving.set(true);
    this.formError.set(null);

    this.api.create(request).subscribe({
      next: () => {
        this.saving.set(false);
        this.closeDrawer();
        this.loadPartners();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(parseApiError(err));
      }
    });
  }

  handleUpdate(payload: { id: string; request: UpdatePartnerRequest }): void {
    this.saving.set(true);
    this.formError.set(null);

    this.api.update(payload.id, payload.request).subscribe({
      next: () => {
        this.saving.set(false);
        this.closeDrawer();
        this.loadPartners();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(parseApiError(err));
      }
    });
  }

  deletePartner(partner: Partner): void {
    this.bannerError.set(null);
    this.api.delete(partner.id).subscribe({
      next: () => this.loadPartners(),
      error: (err) => this.bannerError.set(parseApiError(err))
    });
  }

  tierBadgeTone(tier: PartnerTier): UiBadgeTone {
    switch (tier) {
      case 'Gold':
        return 'gold';
      case 'Silver':
        return 'silver';
      default:
        return 'bronze';
    }
  }

  statusBadgeTone(status: PartnerStatus): UiBadgeTone {
    switch (status) {
      case 'Active':
        return 'active';
      case 'Pending':
        return 'pending';
      default:
        return 'danger';
    }
  }
}
