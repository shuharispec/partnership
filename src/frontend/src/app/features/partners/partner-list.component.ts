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
  PersonSummary,
  UpdatePartnerRequest
} from '../../core/models/partner.models';
import { AuthService } from '../../core/services/auth.service';
import { PartnerApiService } from '../../core/services/partner-api.service';
import { parseApiError } from '../../core/utils/api-error.util';
import {
  UiBadgeComponent,
  UiBadgeTone,
  UiBreadcrumbComponent,
  UiButtonComponent,
  UiCardComponent,
  UiCellDirective,
  UiColumnDirective,
  UiConfirmService,
  UiDropdownComponent,
  UiDropdownItem,
  UiInputComponent,
  UiSelectComponent,
  UiStatCardComponent,
  UiTableComponent,
  UiTablePageEvent,
  UiToastService
} from '../../shared/ui';
import { PartnerFormComponent } from './partner-form.component';

@Component({
  selector: 'app-partner-list',
  standalone: true,
  imports: [
    FormsModule,
    PartnerFormComponent,
    UiBadgeComponent,
    UiBreadcrumbComponent,
    UiButtonComponent,
    UiCardComponent,
    UiCellDirective,
    UiColumnDirective,
    UiDropdownComponent,
    UiInputComponent,
    UiSelectComponent,
    UiStatCardComponent,
    UiTableComponent
  ],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <ui-breadcrumb [items]="[{ label: 'Directory', link: '/partners' }, { label: 'Partners' }]" />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">Partner Directory</h1>
          <p class="text-sm text-ink-muted mt-1">
            Promote registered people to Partner or Admin and manage partner lifecycle status.
          </p>
        </div>
        <ui-button variant="primary" (clicked)="openPromoteDrawer()">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Promote to Partner
        </ui-button>
      </header>

      <section aria-label="Directory Summary" class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ui-stat-card label="Total Matching" [value]="totalCount()" [loading]="loading()" />
        <ui-stat-card label="Active (Page)" [value]="activeCount()" tone="active" [loading]="loading()" />
        <ui-stat-card label="Pending (Page)" [value]="pendingCount()" tone="pending" [loading]="loading()" />
        <ui-stat-card label="Pending Promotion" [value]="unpromotedPeople().length" tone="brand" [loading]="peopleLoading()" />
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

        <ui-table
          [data]="partners()"
          trackBy="id"
          [loading]="loading()"
          [error]="bannerError()?.message ?? null"
          emptyTitle="No partners found"
          emptyDescription="Adjust your filters or promote a registered person to Partner."
          [page]="page()"
          [pageSize]="pageSize"
          [totalCount]="totalCount()"
          exportFileName="partners-ledger.csv"
          (pageChange)="onPageChange($event)"
          (retryClicked)="loadPartners()"
        >
          <ui-column key="name" header="Partner">
            <ng-template uiCell let-partner>
              <p class="font-semibold text-ink">{{ partner.name }}</p>
              <p class="text-xs text-ink-muted">{{ partner.email }}</p>
            </ng-template>
          </ui-column>
          <ui-column key="taxId" header="Tax ID" [numeric]="true" align="start">
            <ng-template uiCell let-partner>
              <span class="font-mono text-xs tabular-nums text-ink-secondary">{{ partner.taxId }}</span>
            </ng-template>
          </ui-column>
          <ui-column key="tier" header="Tier">
            <ng-template uiCell let-partner>
              <ui-badge [tone]="tierBadgeTone(partner.tier)">{{ partner.tier }}</ui-badge>
            </ng-template>
          </ui-column>
          <ui-column key="status" header="Status">
            <ng-template uiCell let-partner>
              <ui-badge [tone]="statusBadgeTone(partner.status)">{{ partner.status }}</ui-badge>
            </ng-template>
          </ui-column>
          <ui-column key="actions" header="Actions" align="end">
            <ng-template uiCell let-partner>
              <div class="hidden sm:inline-flex items-center justify-end whitespace-nowrap gap-2">
                <ui-button variant="secondary" size="sm" (clicked)="openEditDrawer(partner)">
                  Edit
                </ui-button>
                @if (auth.isAdmin()) {
                  <ui-button variant="danger" size="sm" (clicked)="deletePartner(partner)">
                    Delete
                  </ui-button>
                }
              </div>
              <div class="sm:hidden flex justify-end">
                <ui-dropdown
                  triggerVariant="icon"
                  ariaLabel="Partner actions"
                  [items]="rowActionItems()"
                  (itemSelected)="onRowAction($event, partner)"
                />
              </div>
            </ng-template>
          </ui-column>
        </ui-table>
      </ui-card>

      @if (unpromotedPeople().length > 0) {
        <ui-card padding="none">
          <div class="p-4 border-b border-edge bg-canvas/50 rounded-t-xl flex items-center justify-between">
            <div>
              <h2 class="text-sm font-semibold text-ink">Registered People Awaiting Promotion</h2>
              <p class="text-xs text-ink-muted mt-0.5">
                Registered users in <span class="font-mono">people / partnership_users</span> without a Partner profile.
              </p>
            </div>
            <ui-badge tone="pending">{{ unpromotedPeople().length }} pending</ui-badge>
          </div>

          <ui-table
            [data]="unpromotedPeople()"
            trackBy="id"
            [loading]="peopleLoading()"
            emptyTitle="No registered people awaiting promotion"
          >
            <ui-column key="name" header="Person">
              <ng-template uiCell let-person>
                <p class="font-semibold text-ink">{{ person.name }}</p>
                <p class="text-xs text-ink-muted">{{ person.email }}</p>
              </ng-template>
            </ui-column>
            <ui-column key="taxId" header="Tax ID" [numeric]="true" align="start">
              <ng-template uiCell let-person>
                <span class="font-mono text-xs tabular-nums text-ink-secondary">{{ person.taxId }}</span>
              </ng-template>
            </ui-column>
            <ui-column key="roles" header="Current Roles">
              <ng-template uiCell let-person>
                <div class="flex flex-wrap gap-1">
                  @for (role of person.roles; track role) {
                    <ui-badge [tone]="role === 'Admin' ? 'brand' : 'neutral'">{{ role }}</ui-badge>
                  }
                </div>
              </ng-template>
            </ui-column>
            <ui-column key="actions" header="Actions" align="end">
              <ng-template uiCell let-person>
                <div class="inline-flex items-center justify-end gap-2">
                  <ui-button variant="primary" size="sm" (clicked)="openPromoteDrawer(person.id)">
                    Promote to Partner
                  </ui-button>
                  @if (!person.roles.includes('Admin')) {
                    <ui-button variant="secondary" size="sm" (clicked)="promotePersonToAdmin(person)">
                      Grant Admin
                    </ui-button>
                  }
                </div>
              </ng-template>
            </ui-column>
          </ui-table>
        </ui-card>
      }
    </div>

    @if (drawerOpen()) {
      <app-partner-form
        [partner]="editingPartner()"
        [availablePeople]="unpromotedPeople()"
        [preselectedPersonId]="preselectedPersonId()"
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
  private readonly confirm = inject(UiConfirmService);
  private readonly toast = inject(UiToastService);
  protected readonly auth = inject(AuthService);

  readonly tiers = PARTNER_TIERS;
  readonly statuses = PARTNER_STATUSES;

  readonly partners = signal<Partner[]>([]);
  readonly unpromotedPeople = signal<PersonSummary[]>([]);
  readonly totalCount = signal(0);
  readonly totalPages = signal(0);
  readonly page = signal(1);
  readonly pageSize = 10;

  readonly search = signal('');
  readonly selectedTier = signal<PartnerTier | ''>('');
  readonly selectedStatus = signal<PartnerStatus | ''>('');

  readonly loading = signal(false);
  readonly peopleLoading = signal(false);
  readonly saving = signal(false);
  readonly bannerError = signal<ParsedApiError | null>(null);

  readonly drawerOpen = signal(false);
  readonly editingPartner = signal<Partner | null>(null);
  readonly preselectedPersonId = signal<string | null>(null);
  readonly formError = signal<ParsedApiError | null>(null);

  readonly activeCount = computed(() => this.partners().filter((p) => p.status === 'Active').length);
  readonly pendingCount = computed(() => this.partners().filter((p) => p.status === 'Pending').length);

  ngOnInit(): void {
    this.loadPartners();
    this.loadUnpromotedPeople();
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

  loadUnpromotedPeople(): void {
    this.peopleLoading.set(true);
    this.api.getPeople(false).subscribe({
      next: (people) => {
        this.unpromotedPeople.set(people);
        this.peopleLoading.set(false);
      },
      error: () => {
        this.peopleLoading.set(false);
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

  onPageChange(event: UiTablePageEvent): void {
    this.goToPage(event.page);
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) {
      return;
    }
    this.page.set(nextPage);
    this.loadPartners();
  }

  openPromoteDrawer(personId: string | null = null): void {
    this.editingPartner.set(null);
    this.preselectedPersonId.set(personId);
    this.formError.set(null);
    this.drawerOpen.set(true);
  }

  openEditDrawer(partner: Partner): void {
    this.editingPartner.set(partner);
    this.preselectedPersonId.set(null);
    this.formError.set(null);
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editingPartner.set(null);
    this.preselectedPersonId.set(null);
    this.formError.set(null);
  }

  handleCreate(request: CreatePartnerRequest): void {
    this.saving.set(true);
    this.formError.set(null);

    this.api.create(request).subscribe({
      next: (created) => {
        this.saving.set(false);
        this.closeDrawer();
        this.toast.success(`"${created.name}" promoted to Partner.`);
        this.loadPartners();
        this.loadUnpromotedPeople();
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
        this.toast.success('Partner updated.');
        this.loadPartners();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(parseApiError(err));
      }
    });
  }

  async promotePersonToAdmin(person: PersonSummary): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'Grant Admin role?',
      message: `Grant Admin management access to ${person.name} (${person.email})?`,
      confirmLabel: 'Grant Admin',
      cancelLabel: 'Cancel',
      tone: 'default'
    });
    if (!confirmed) {
      return;
    }

    this.api.promoteToAdmin(person.id).subscribe({
      next: () => {
        this.toast.success(`${person.name} now has the Admin role.`);
        this.loadUnpromotedPeople();
      },
      error: (err) => {
        this.toast.error(parseApiError(err).message, { title: 'Promotion failed' });
      }
    });
  }

  async deletePartner(partner: Partner): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'Delete partner?',
      message: `This will permanently remove ${partner.name} (${partner.taxId}).`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger'
    });
    if (!confirmed) {
      return;
    }

    this.bannerError.set(null);
    this.api.delete(partner.id).subscribe({
      next: () => {
        this.toast.success(`Partner "${partner.name}" deleted.`);
        this.loadPartners();
        this.loadUnpromotedPeople();
      },
      error: (err) => {
        const parsed = parseApiError(err);
        this.bannerError.set(parsed);
        this.toast.error(parsed.message, { title: 'Delete failed' });
      }
    });
  }

  rowActionItems(): readonly UiDropdownItem[] {
    const items: UiDropdownItem[] = [{ label: 'Edit', value: 'edit' }];
    if (this.auth.isAdmin()) {
      items.push({ label: 'Delete', value: 'delete', tone: 'danger', dividerBefore: true });
    }
    return items;
  }

  onRowAction(action: string, partner: Partner): void {
    if (action === 'edit') {
      this.openEditDrawer(partner);
    } else if (action === 'delete') {
      void this.deletePartner(partner);
    }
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
