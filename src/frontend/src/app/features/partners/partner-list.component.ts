import { CommonModule } from '@angular/common';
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
import { PartnerApiService } from '../../core/services/partner-api.service';
import { AuthService } from '../../core/services/auth.service';
import { parseApiError } from '../../core/utils/api-error.util';
import { PartnerFormComponent } from './partner-form.component';

@Component({
  selector: 'app-partner-list',
  standalone: true,
  imports: [CommonModule, FormsModule, PartnerFormComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Partner Directory</h1>
          <p class="text-sm text-slate-500 mt-1">
            Manage B2B onboarding, tier progression, and partner lifecycle status.
          </p>
        </div>
        <button
          type="button"
          (click)="openCreateDrawer()"
          class="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 shadow-sm transition-colors"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          New Partner
        </button>
      </header>

      <section aria-label="Directory Summary" class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="rounded-xl bg-white border border-stone-200 p-4 shadow-sm">
          <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Total Matching</p>
          <p class="mt-2 text-2xl font-bold tabular-nums text-slate-900">{{ totalCount() }}</p>
        </div>
        <div class="rounded-xl bg-white border border-stone-200 p-4 shadow-sm">
          <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Active (Page)</p>
          <p class="mt-2 text-2xl font-bold tabular-nums text-emerald-700">{{ activeCount() }}</p>
        </div>
        <div class="rounded-xl bg-white border border-stone-200 p-4 shadow-sm">
          <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Pending (Page)</p>
          <p class="mt-2 text-2xl font-bold tabular-nums text-amber-700">{{ pendingCount() }}</p>
        </div>
        <div class="rounded-xl bg-white border border-stone-200 p-4 shadow-sm">
          <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Gold Tier (Page)</p>
          <p class="mt-2 text-2xl font-bold tabular-nums text-teal-800">{{ goldCount() }}</p>
        </div>
      </section>

      <section class="rounded-xl bg-white border border-stone-200 shadow-sm overflow-hidden">
        <div class="p-4 border-b border-stone-200 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-stone-50/50">
          <div class="flex flex-col sm:flex-row gap-3 flex-1">
            <input
              type="search"
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              placeholder="Search name, Tax ID, or email…"
              aria-label="Search partners"
              class="w-full sm:max-w-xs rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            <select
              [ngModel]="selectedTier()"
              (ngModelChange)="onTierFilterChange($event)"
              aria-label="Filter by tier"
              class="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="">All Tiers</option>
              @for (tier of tiers; track tier) {
                <option [value]="tier">{{ tier }}</option>
              }
            </select>
            <select
              [ngModel]="selectedStatus()"
              (ngModelChange)="onStatusFilterChange($event)"
              aria-label="Filter by status"
              class="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="">All Statuses</option>
              @for (status of statuses; track status) {
                <option [value]="status">{{ status }}</option>
              }
            </select>
          </div>
          @if (search() || selectedTier() || selectedStatus()) {
            <button
              type="button"
              (click)="clearFilters()"
              class="text-xs font-medium text-teal-700 hover:text-teal-900 self-start md:self-center"
            >
              Clear filters
            </button>
          }
        </div>

        @if (bannerError()) {
          <div class="mx-4 mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-4" role="alert">
            <span>{{ bannerError()!.message }}</span>
            <button
              type="button"
              (click)="loadPartners()"
              class="text-xs font-semibold underline hover:no-underline shrink-0"
            >
              Retry
            </button>
          </div>
        }

        @if (loading()) {
          <div class="p-10 text-center text-sm text-slate-500">Loading partners…</div>
        } @else if (partners().length === 0) {
          <div class="p-12 text-center">
            <p class="text-sm font-medium text-slate-800">No partners found</p>
            <p class="text-xs text-slate-500 mt-1">Adjust your filters or onboard your first partner.</p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-stone-200 text-left text-sm">
              <thead class="bg-stone-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-5 py-3.5">Partner</th>
                  <th class="px-5 py-3.5">Tax ID</th>
                  <th class="px-5 py-3.5">Tier</th>
                  <th class="px-5 py-3.5">Status</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-stone-100 bg-white">
                @for (partner of partners(); track partner.id) {
                  <tr class="hover:bg-stone-50/80 transition-colors">
                    <td class="px-5 py-3.5">
                      <p class="font-semibold text-slate-900">{{ partner.name }}</p>
                      <p class="text-xs text-slate-500">{{ partner.email }}</p>
                    </td>
                    <td class="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-700">
                      {{ partner.taxId }}
                    </td>
                    <td class="px-5 py-3.5">
                      <span [class]="tierBadgeClass(partner.tier)">
                        {{ partner.tier }}
                      </span>
                    </td>
                    <td class="px-5 py-3.5">
                      <span [class]="statusBadgeClass(partner.status)">
                        {{ partner.status }}
                      </span>
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        (click)="openEditDrawer(partner)"
                        class="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-stone-100 transition-colors"
                      >
                        Edit
                      </button>
                      @if (auth.isAdmin()) {
                        <button
                          type="button"
                          (click)="deletePartner(partner)"
                          class="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors"
                        >
                          Delete
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <footer class="px-5 py-3.5 border-t border-stone-200 bg-stone-50/50 flex items-center justify-between text-xs text-slate-600">
            <span class="tabular-nums">
              Page {{ page() }} of {{ Math.max(totalPages(), 1) }} ({{ totalCount() }} total)
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="goToPage(page() - 1)"
                [disabled]="page() <= 1"
                class="rounded-md border border-stone-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-stone-100 disabled:opacity-40 transition-colors"
              >
                Previous
              </button>
              <button
                type="button"
                (click)="goToPage(page() + 1)"
                [disabled]="page() >= totalPages()"
                class="rounded-md border border-stone-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-stone-100 disabled:opacity-40 transition-colors"
              >
                Next
              </button>
            </div>
          </footer>
        }
      </section>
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

  onTierFilterChange(value: PartnerTier | ''): void {
    this.selectedTier.set(value);
    this.page.set(1);
    this.loadPartners();
  }

  onStatusFilterChange(value: PartnerStatus | ''): void {
    this.selectedStatus.set(value);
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

  tierBadgeClass(tier: PartnerTier): string {
    const base = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border';
    switch (tier) {
      case 'Gold':
        return `${base} bg-amber-50 text-amber-800 border-amber-200`;
      case 'Silver':
        return `${base} bg-slate-100 text-slate-700 border-slate-200`;
      default:
        return `${base} bg-orange-50 text-orange-800 border-orange-200`;
    }
  }

  statusBadgeClass(status: PartnerStatus): string {
    const base = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border';
    switch (status) {
      case 'Active':
        return `${base} bg-emerald-50 text-emerald-800 border-emerald-200`;
      case 'Pending':
        return `${base} bg-amber-50 text-amber-800 border-amber-200`;
      default:
        return `${base} bg-rose-50 text-rose-800 border-rose-200`;
    }
  }
}
