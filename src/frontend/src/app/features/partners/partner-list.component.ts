import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ApiErrorTranslatorService } from '../../core/i18n/api-error-translator.service';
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
  UiToastService
} from '../../shared/ui';
import { PartnerFormComponent } from './partner-form.component';

type QuickFilter = 'all' | 'partners' | 'admins' | 'pending';

@Component({
  selector: 'app-partner-list',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoPipe,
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
      <header>
        <ui-breadcrumb [items]="[{ label: ('partners.breadcrumbRoot' | transloco), link: '/partners' }, { label: ('partners.title' | transloco) }]" />
        <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">{{ 'partners.title' | transloco }}</h1>
        <p class="text-sm text-ink-muted mt-1">
          {{ 'partners.subtitle' | transloco }}
        </p>
      </header>

      <section [attr.aria-label]="'partners.summaryAria' | transloco" class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ui-stat-card [label]="'partners.kpi.totalUsers' | transloco" [value]="allPeople().length" [loading]="loading()" />
        <ui-stat-card [label]="'partners.kpi.partners' | transloco" [value]="partnersCount()" tone="active" [loading]="loading()" />
        <ui-stat-card [label]="'partners.kpi.admins' | transloco" [value]="adminsCount()" tone="brand" [loading]="loading()" />
        <ui-stat-card [label]="'partners.kpi.pendingPromotion' | transloco" [value]="pendingCount()" tone="pending" [loading]="loading()" />
      </section>

      <ui-card padding="none">
        <div class="p-4 border-b border-edge space-y-3 bg-canvas/50 rounded-t-xl">
          <div class="flex flex-wrap items-center gap-2" role="group" [attr.aria-label]="'partners.filters.quickFiltersAria' | transloco">
            <ui-button
              [variant]="quickFilter() === 'all' ? 'primary' : 'secondary'"
              size="sm"
              (clicked)="quickFilter.set('all')"
            >
              {{ 'partners.filters.allUsers' | transloco: { count: allPeople().length } }}
            </ui-button>
            <ui-button
              [variant]="quickFilter() === 'partners' ? 'primary' : 'secondary'"
              size="sm"
              (clicked)="quickFilter.set('partners')"
            >
              {{ 'partners.filters.partners' | transloco: { count: partnersCount() } }}
            </ui-button>
            <ui-button
              [variant]="quickFilter() === 'admins' ? 'primary' : 'secondary'"
              size="sm"
              (clicked)="quickFilter.set('admins')"
            >
              {{ 'partners.filters.admins' | transloco: { count: adminsCount() } }}
            </ui-button>
            <ui-button
              [variant]="quickFilter() === 'pending' ? 'primary' : 'secondary'"
              size="sm"
              (clicked)="quickFilter.set('pending')"
            >
              {{ 'partners.filters.pendingPromotion' | transloco: { count: pendingCount() } }}
            </ui-button>
          </div>

          <div class="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div class="flex flex-col sm:flex-row gap-3 flex-1">
              <div class="w-full sm:max-w-xs">
                <ui-input
                  type="search"
                  [ariaLabel]="'partners.filters.searchAria' | transloco"
                  [placeholder]="'partners.filters.searchPlaceholder' | transloco"
                  [ngModel]="search()"
                  (ngModelChange)="search.set($event)"
                />
              </div>
              <div class="w-full sm:w-40">
                <ui-select
                  [ariaLabel]="'partners.filters.tierAria' | transloco"
                  [emptyOptionLabel]="'partners.filters.allTiers' | transloco"
                  [options]="tiers"
                  [ngModel]="selectedTier()"
                  (ngModelChange)="selectedTier.set($event)"
                />
              </div>
              <div class="w-full sm:w-44">
                <ui-select
                  [ariaLabel]="'partners.filters.statusAria' | transloco"
                  [emptyOptionLabel]="'partners.filters.allStatuses' | transloco"
                  [options]="statuses"
                  [ngModel]="selectedStatus()"
                  (ngModelChange)="selectedStatus.set($event)"
                />
              </div>
            </div>
            @if (hasActiveFilters()) {
              <ui-button variant="ghost" size="sm" (clicked)="clearFilters()">
                {{ 'partners.filters.clearFilters' | transloco }}
              </ui-button>
            }
          </div>
        </div>

        <ui-table
          [data]="filteredPeople()"
          trackBy="id"
          [loading]="loading()"
          [error]="bannerError()?.message ?? null"
          [page]="1"
          [pageSize]="filteredPeople().length || 10"
          [totalCount]="filteredPeople().length"
          [fixedLayout]="true"
          minTableWidth="1120px"
          [emptyTitle]="'partners.table.emptyTitle' | transloco"
          [emptyDescription]="'partners.table.emptyDescription' | transloco"
          exportFileName="people-and-partners.csv"
          (retryClicked)="loadPeople()"
        >
          <ui-column key="name" [header]="'partners.table.person' | transloco" width="23%">
            <ng-template uiCell let-person>
              <p class="font-semibold text-ink truncate" [title]="person.name">{{ person.name }}</p>
              <p class="text-xs text-ink-muted truncate" [title]="person.email">{{ person.email }}</p>
            </ng-template>
          </ui-column>
          <ui-column key="taxId" [header]="'partners.table.taxId' | transloco" [numeric]="true" align="start" width="18%">
            <ng-template uiCell let-person>
              <span class="block truncate font-mono text-xs tabular-nums text-ink-secondary" [title]="person.taxId">{{ person.taxId }}</span>
            </ng-template>
          </ui-column>
          <ui-column key="roles" [header]="'partners.table.roles' | transloco" width="12%">
            <ng-template uiCell let-person>
              <div class="flex flex-wrap gap-1">
                @for (role of person.roles; track role) {
                  <ui-badge [tone]="roleBadgeTone(role)">{{ ('enums.role.' + role) | transloco }}</ui-badge>
                }
              </div>
            </ng-template>
          </ui-column>
          <ui-column key="partnerTier" [header]="'partners.table.tier' | transloco" width="9%">
            <ng-template uiCell let-person>
              @if (person.partnerTier) {
                <ui-badge [tone]="tierBadgeTone(person.partnerTier)">{{ ('enums.partnerTier.' + person.partnerTier) | transloco }}</ui-badge>
              } @else {
                <span class="text-xs text-ink-muted">—</span>
              }
            </ng-template>
          </ui-column>
          <ui-column key="partnerStatus" [header]="'common.status' | transloco" width="14%">
            <ng-template uiCell let-person>
              @if (person.partnerStatus) {
                <ui-badge [tone]="statusBadgeTone(person.partnerStatus)">{{ ('enums.partnerStatus.' + person.partnerStatus) | transloco }}</ui-badge>
              } @else if (person.roles.includes('Admin')) {
                <span class="text-xs text-ink-muted">—</span>
              } @else {
                <ui-badge tone="pending">{{ 'partners.table.pendingPromotion' | transloco }}</ui-badge>
              }
            </ng-template>
          </ui-column>
          <ui-column key="actions" [header]="'common.actions' | transloco" align="end" width="24%">
            <ng-template uiCell let-person>
              <div class="hidden sm:inline-flex items-center justify-end whitespace-nowrap gap-2">
                @if (!person.partnerId) {
                  <ui-button variant="primary" size="sm" (clicked)="openPromoteDrawer(person)">
                    {{ 'partners.table.promoteToPartner' | transloco }}
                  </ui-button>
                } @else {
                  <ui-button variant="secondary" size="sm" (clicked)="openEditDrawer(person)">
                    {{ 'common.edit' | transloco }}
                  </ui-button>
                }
                @if (!person.roles.includes('Admin')) {
                  <ui-button variant="ghost" size="sm" (clicked)="promotePersonToAdmin(person)">
                    {{ 'partners.table.grantAdmin' | transloco }}
                  </ui-button>
                }
                @if (person.partnerId && auth.isAdmin()) {
                  <ui-button variant="danger" size="sm" (clicked)="deletePartner(person)">
                    {{ 'common.delete' | transloco }}
                  </ui-button>
                }
              </div>
              <div class="sm:hidden flex justify-end">
                <ui-dropdown
                  triggerVariant="icon"
                  [ariaLabel]="'partners.table.personActionsAria' | transloco"
                  [items]="rowActionItems(person)"
                  (itemSelected)="onRowAction($event, person)"
                />
              </div>
            </ng-template>
          </ui-column>
        </ui-table>
      </ui-card>
    </div>

    @if (drawerOpen()) {
      <app-partner-form
        [partner]="editingPartner()"
        [promotingPerson]="promotingPerson()"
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

  readonly allPeople = signal<PersonSummary[]>([]);
  readonly quickFilter = signal<QuickFilter>('all');
  readonly search = signal('');
  readonly selectedTier = signal<PartnerTier | ''>('');
  readonly selectedStatus = signal<PartnerStatus | ''>('');

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly bannerError = signal<ParsedApiError | null>(null);

  readonly drawerOpen = signal(false);
  readonly editingPartner = signal<Partner | null>(null);
  readonly promotingPerson = signal<PersonSummary | null>(null);
  readonly formError = signal<ParsedApiError | null>(null);

  readonly partnersCount = computed(() => this.allPeople().filter((p) => !!p.partnerId).length);
  readonly adminsCount = computed(() => this.allPeople().filter((p) => p.roles.includes('Admin')).length);
  readonly pendingCount = computed(
    () => this.allPeople().filter((p) => !p.partnerId && !p.roles.includes('Admin')).length
  );

  readonly hasActiveFilters = computed(
    () =>
      this.quickFilter() !== 'all' ||
      !!this.search().trim() ||
      !!this.selectedTier() ||
      !!this.selectedStatus()
  );

  readonly filteredPeople = computed(() => {
    const qf = this.quickFilter();
    const term = this.search().trim().toLowerCase();
    const tier = this.selectedTier();
    const status = this.selectedStatus();

    return this.allPeople().filter((person) => {
      if (qf === 'pending' && (person.partnerId || person.roles.includes('Admin'))) return false;
      if (qf === 'partners' && !person.partnerId) return false;
      if (qf === 'admins' && !person.roles.includes('Admin')) return false;

      if (
        term &&
        !person.name.toLowerCase().includes(term) &&
        !person.email.toLowerCase().includes(term) &&
        !person.taxId.toLowerCase().includes(term)
      ) {
        return false;
      }

      if (tier && person.partnerTier !== tier) return false;
      if (status && person.partnerStatus !== status) return false;

      return true;
    });
  });

  ngOnInit(): void {
    this.loadPeople();
  }

  loadPeople(): void {
    this.loading.set(true);
    this.bannerError.set(null);

    this.api.getPeople().subscribe({
      next: (people) => {
        this.allPeople.set(people);
        this.loading.set(false);
      },
      error: (err) => {
        this.bannerError.set(parseApiError(err));
        this.loading.set(false);
      }
    });
  }

  clearFilters(): void {
    this.quickFilter.set('all');
    this.search.set('');
    this.selectedTier.set('');
    this.selectedStatus.set('');
  }

  openPromoteDrawer(person: PersonSummary): void {
    this.editingPartner.set(null);
    this.promotingPerson.set(person);
    this.formError.set(null);
    this.drawerOpen.set(true);
  }

  openEditDrawer(person: PersonSummary): void {
    if (!person.partnerId) return;
    this.promotingPerson.set(null);
    this.editingPartner.set({
      id: person.partnerId,
      name: person.name,
      taxId: person.taxId,
      email: person.email,
      tier: person.partnerTier ?? 'Bronze',
      status: person.partnerStatus ?? 'Pending',
      createdAt: '',
      updatedAt: '',
      userId: person.userId,
      personId: person.id
    });
    this.formError.set(null);
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editingPartner.set(null);
    this.promotingPerson.set(null);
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
        this.loadPeople();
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
        this.loadPeople();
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
        this.loadPeople();
      },
      error: (err) => {
        this.toast.error(parseApiError(err).message, { title: 'Promotion failed' });
      }
    });
  }

  async deletePartner(person: PersonSummary): Promise<void> {
    if (!person.partnerId) return;
    const confirmed = await this.confirm.confirm({
      title: 'Delete partner?',
      message: `This will remove the Partner record for ${person.name} (${person.taxId}).`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger'
    });
    if (!confirmed) {
      return;
    }

    this.bannerError.set(null);
    this.api.delete(person.partnerId).subscribe({
      next: () => {
        this.toast.success(`Partner "${person.name}" deleted.`);
        this.loadPeople();
      },
      error: (err) => {
        const parsed = parseApiError(err);
        this.bannerError.set(parsed);
        this.toast.error(parsed.message, { title: 'Delete failed' });
      }
    });
  }

  rowActionItems(person: PersonSummary): readonly UiDropdownItem[] {
    const items: UiDropdownItem[] = [];
    if (!person.partnerId) {
      items.push({ label: 'Promote to Partner', value: 'promote' });
    } else {
      items.push({ label: 'Edit', value: 'edit' });
    }
    if (!person.roles.includes('Admin')) {
      items.push({ label: 'Grant Admin', value: 'grant-admin' });
    }
    if (person.partnerId && this.auth.isAdmin()) {
      items.push({ label: 'Delete', value: 'delete', tone: 'danger', dividerBefore: true });
    }
    return items;
  }

  onRowAction(action: string, person: PersonSummary): void {
    if (action === 'promote') {
      this.openPromoteDrawer(person);
    } else if (action === 'edit') {
      this.openEditDrawer(person);
    } else if (action === 'grant-admin') {
      void this.promotePersonToAdmin(person);
    } else if (action === 'delete') {
      void this.deletePartner(person);
    }
  }

  roleBadgeTone(role: string): UiBadgeTone {
    switch (role) {
      case 'Admin':
        return 'brand';
      case 'Partner':
        return 'active';
      default:
        return 'neutral';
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
