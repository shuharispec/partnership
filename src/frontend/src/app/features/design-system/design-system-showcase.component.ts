import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  MockStateService,
  PROTOTYPE_VIEW_STATES,
  PrototypeViewState
} from '../../shared/services/mock-state.service';
import {
  UiAlertComponent,
  UiBadgeComponent,
  UiBreadcrumbComponent,
  UiButtonComponent,
  UiButtonSize,
  UiButtonVariant,
  UiCardAccent,
  UiCardComponent,
  UiCellDirective,
  UiCheckboxComponent,
  UiColumnDirective,
  UiComboboxComponent,
  UiConfirmService,
  UiDatepickerComponent,
  UiDonutChartComponent,
  UiDonutSegment,
  UiDrawerComponent,
  UiDropdownComponent,
  UiEmptyStateComponent,
  UiEvolutionChartComponent,
  UiEvolutionPoint,
  UiFileUploadComponent,
  UiInputComponent,
  UiProgressComponent,
  UiRadioGroupComponent,
  UiSelectComponent,
  UiStatCardComponent,
  UiSwitchComponent,
  UiTabComponent,
  UiTabsComponent,
  UiTableComponent,
  UiTextareaComponent,
  UiToastService,
  UiTooltipDirective,
  UiTransferListComponent
} from '../../shared/ui';
import {
  COMPONENT_CATALOG,
  CatalogCategory,
  ComponentCatalogItem,
  HOMER_RADII,
  LEDGER_COLOR_SWATCHES
} from './design-system-catalog.data';

@Component({
  selector: 'app-design-system-showcase',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    UiAlertComponent,
    UiBadgeComponent,
    UiBreadcrumbComponent,
    UiButtonComponent,
    UiCardComponent,
    UiCellDirective,
    UiCheckboxComponent,
    UiColumnDirective,
    UiComboboxComponent,
    UiDatepickerComponent,
    UiDonutChartComponent,
    UiDrawerComponent,
    UiDropdownComponent,
    UiEmptyStateComponent,
    UiEvolutionChartComponent,
    UiFileUploadComponent,
    UiInputComponent,
    UiProgressComponent,
    UiRadioGroupComponent,
    UiSelectComponent,
    UiStatCardComponent,
    UiSwitchComponent,
    UiTabComponent,
    UiTabsComponent,
    UiTableComponent,
    UiTextareaComponent,
    UiTooltipDirective,
    UiTransferListComponent
  ],
  template: `
    <div class="min-h-screen bg-canvas text-ink">
      <div class="color-line"></div>
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <!-- Header -->
        <header class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-edge pb-5">
          <div>
            <div class="flex items-center gap-2">
              <ui-badge tone="brand">DESIGN.md v2.0</ui-badge>
              <ui-badge tone="gold">Ledger / Homer Parity</ui-badge>
              <ui-badge tone="neutral">{{ 'designSystem.primitivesBadge' | transloco: { count: catalog.length } }}</ui-badge>
            </div>
            <h1 class="mt-2 text-2xl font-light tracking-tight text-ink">{{ 'designSystem.title' | transloco }}</h1>
            <p class="mt-1 text-[13px] text-ink-muted">
              {{ 'designSystem.subtitle' | transloco }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <div class="w-48">
              <ui-select
                id="mock-state-select"
                [label]="'designSystem.viewStateLabel' | transloco"
                [options]="viewStates"
                [ngModel]="mockState.state()"
                (ngModelChange)="onStateChange($event)"
              />
            </div>
            <a
              routerLink="/partners"
              class="mt-5 inline-flex items-center rounded-control border border-edge-strong bg-surface px-3.5 py-2 text-[13px] font-semibold text-ink hover:bg-canvas-subtle"
            >
              {{ 'designSystem.backToPartners' | transloco }}
            </a>
          </div>
        </header>

        <ui-tabs variant="underline">
          <!-- TAB 1: INTERACTIVE COMPONENT EXPLORER -->
          <ui-tab label="Component Explorer">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
              <!-- Sidebar List -->
              <div class="lg:col-span-4 space-y-3">
                <ui-card title="Browse Primitives" [subtitle]="filteredCatalog().length + ' of ' + catalog.length + ' shown'" accent="primary">
                  <div class="space-y-3">
                    <ui-input
                      type="search"
                      label="Search"
                      placeholder="Filter by name, selector, legacy..."
                      [ngModel]="searchQuery()"
                      (ngModelChange)="searchQuery.set($event)"
                    />
                    <ui-select
                      label="Category"
                      [options]="categories"
                      [ngModel]="selectedCategory()"
                      (ngModelChange)="selectedCategory.set($event)"
                    />

                    <div class="max-h-[420px] overflow-y-auto divide-y divide-edge border border-edge rounded-hpanel">
                      @for (item of filteredCatalog(); track item.id) {
                        <button
                          type="button"
                          (click)="selectedId.set(item.id)"
                          class="w-full px-3 py-2.5 text-left transition-colors flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                          [class.bg-brand-soft]="selectedItem().id === item.id"
                          [class.border-l-2]="selectedItem().id === item.id"
                          [class.border-l-brand]="selectedItem().id === item.id"
                          [class.hover:bg-canvas-subtle]="selectedItem().id !== item.id"
                        >
                          <div class="min-w-0">
                            <p class="text-[13px] font-semibold text-ink truncate">{{ item.name }}</p>
                            <p class="text-[11px] font-mono text-ink-muted truncate">{{ item.selector }}</p>
                          </div>
                          <span class="shrink-0 text-[11px] text-ink-muted">{{ item.legacyEquivalent }}</span>
                        </button>
                      } @empty {
                        <p class="p-4 text-xs text-ink-muted text-center">No primitives match your filter.</p>
                      }
                    </div>
                  </div>
                </ui-card>
              </div>

              <!-- Interactive Stage + Behavior + Snippet -->
              <div class="lg:col-span-8 space-y-5">
                <ui-card
                  [title]="selectedItem().name + ' (' + selectedItem().selector + ')'"
                  [subtitle]="'Legacy equivalent: ' + selectedItem().legacyEquivalent"
                  accent="info"
                >
                  <div card-actions>
                    <ui-badge tone="neutral">{{ selectedItem().category }}</ui-badge>
                  </div>

                  <p class="text-[13px] text-ink-secondary mb-4">{{ selectedItem().summary }}</p>

                  <!-- Live Interactive Preview Box -->
                  <div class="rounded-hpanel border border-edge bg-canvas p-5 space-y-4">
                    <div class="flex items-center justify-between">
                      <span class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Live Interactive Preview</span>
                      <span class="text-[11px] text-ink-muted">State: {{ mockState.state() }}</span>
                    </div>

                    @switch (selectedItem().id) {
                      @case ('button') {
                        <div class="space-y-4">
                          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <ui-select label="Variant" [options]="buttonVariants" [ngModel]="btnVariant()" (ngModelChange)="btnVariant.set($event)" />
                            <ui-select label="Size" [options]="['sm', 'md', 'lg']" [ngModel]="btnSize()" (ngModelChange)="btnSize.set($event)" />
                            <div class="pt-6"><ui-switch label="Loading" [ngModel]="btnLoading()" (ngModelChange)="btnLoading.set($event)" /></div>
                            <div class="pt-6"><ui-switch label="Disabled" [ngModel]="btnDisabled()" (ngModelChange)="btnDisabled.set($event)" /></div>
                          </div>
                          <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-edge">
                            <ui-button [variant]="btnVariant()" [size]="btnSize()" [loading]="btnLoading()" [disabled]="btnDisabled()" (clicked)="toast.info('Button clicked!')">
                              Interactive Button
                            </ui-button>
                            <ui-button variant="success" size="sm">Success</ui-button>
                            <ui-button variant="info" size="sm">Info</ui-button>
                            <ui-button variant="warning" size="sm">Warning</ui-button>
                            <ui-button variant="danger" size="sm">Danger</ui-button>
                          </div>
                        </div>
                      }
                      @case ('card') {
                        <div class="space-y-4">
                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <ui-select label="Accent Top Border" [options]="cardAccents" [ngModel]="cardAccent()" (ngModelChange)="cardAccent.set($event)" />
                            <ui-input label="Header Title" [ngModel]="cardTitle()" (ngModelChange)="cardTitle.set($event)" />
                          </div>
                          <ui-card [title]="cardTitle()" subtitle="Homer hpanel 2px flat surface" [accent]="cardAccent()">
                            <ui-button card-actions variant="secondary" size="sm">Action</ui-button>
                            <p class="text-[13px] text-ink-secondary">Panel body with 20px padding and #EAEAEA hairline border.</p>
                          </ui-card>
                        </div>
                      }
                      @case ('table') {
                        <ui-table
                          [data]="demoTableRows"
                          trackBy="id"
                          [totalCount]="demoTableRows.length"
                          selectable="multi"
                          exportFileName="partners-demo"
                          [loading]="mockState.state() === 'loading'"
                          [error]="mockState.state() === 'error' ? 'Unable to load table.' : null"
                        >
                          <ui-column key="name" header="Partner" [sortable]="true" />
                          <ui-column key="tier" header="Tier" />
                          <ui-column key="actions" header="" align="end">
                            <ng-template uiCell>
                              <ui-dropdown triggerVariant="icon" [items]="dropdownItems" (itemSelected)="toast.info('Selected: ' + $event)" />
                            </ng-template>
                          </ui-column>
                        </ui-table>
                      }
                      @case ('dialog') {
                        <div class="flex flex-wrap gap-2">
                          <ui-button variant="danger" (clicked)="openConfirmPreview()">Open SweetAlert-Style Confirm</ui-button>
                          <ui-button variant="secondary" (clicked)="drawerOpen.set(true)">Open Drawer Preview</ui-button>
                        </div>
                      }
                      @case ('toast') {
                        <div class="flex flex-wrap gap-2">
                          <ui-button variant="success" size="sm" (clicked)="toast.success('Partner saved successfully.')">Success Toast</ui-button>
                          <ui-button variant="info" size="sm" (clicked)="toast.info('Sync completed.')">Info Toast</ui-button>
                          <ui-button variant="warning" size="sm" (clicked)="toast.warning('Contract expires in 7 days.')">Warning Toast</ui-button>
                          <ui-button variant="danger" size="sm" (clicked)="toast.error('Failed to connect to API.')">Error Toast</ui-button>
                        </div>
                      }
                      @case ('input') {
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <ui-input label="Company Name" [ngModel]="demoCompany()" (ngModelChange)="demoCompany.set($event)" hint="Text input" />
                          <ui-input label="Tax ID (CNPJ Mask)" mask="taxId" [ngModel]="demoMaskedTax()" (ngModelChange)="demoMaskedTax.set($event)" [monospace]="true" />
                        </div>
                      }
                      @case ('select') {
                        <div class="max-w-xs">
                          <ui-select label="Partner Tier" [options]="['Gold', 'Silver', 'Bronze']" [ngModel]="demoTier()" (ngModelChange)="demoTier.set($event)" />
                        </div>
                      }
                      @case ('combobox') {
                        <ui-combobox label="Regions (Select2)" [options]="regionOptions" [multiple]="true" [ngModel]="demoRegions()" (ngModelChange)="demoRegions.set($event)" />
                      }
                      @case ('datepicker') {
                        <div class="max-w-xs">
                          <ui-datepicker label="Contract Date" mode="single" [ngModel]="demoDate()" (ngModelChange)="demoDate.set($event)" />
                        </div>
                      }
                      @case ('checkbox') {
                        <ui-checkbox label="Accept SLA terms (iCheck style)" [ngModel]="demoChecked()" (ngModelChange)="demoChecked.set($event)" />
                      }
                      @case ('switch') {
                        <ui-switch label="Auto-renew contract (Switchery style)" [ngModel]="demoSwitch()" (ngModelChange)="demoSwitch.set($event)" />
                      }
                      @case ('textarea') {
                        <ui-textarea label="Notes" [autoResize]="true" [maxLength]="140" [ngModel]="demoNotes()" (ngModelChange)="demoNotes.set($event)" />
                      }
                      @case ('radio-group') {
                        <ui-radio-group label="Billing Cycle" variant="card" orientation="horizontal" [options]="radioOptions" [ngModel]="demoRadio()" (ngModelChange)="demoRadio.set($event)" />
                      }
                      @case ('file-upload') {
                        <ui-file-upload label="Upload Supporting Docs" accept=".pdf,.csv" hint="PDF or CSV up to 10 MB" />
                      }
                      @case ('transfer-list') {
                        <ui-transfer-list availableLabel="Available Permissions" assignedLabel="Assigned" [options]="transferOptions" [ngModel]="demoAssigned()" (ngModelChange)="demoAssigned.set($event)" />
                      }
                      @case ('tabs') {
                        <ui-tabs variant="pill">
                          <ui-tab label="Overview"><p class="text-[13px] text-ink-secondary">Overview tab content.</p></ui-tab>
                          <ui-tab label="Audit Log"><p class="text-[13px] text-ink-secondary">Audit log entries.</p></ui-tab>
                        </ui-tabs>
                      }
                      @case ('dropdown') {
                        <ui-dropdown triggerLabel="Row Actions" [items]="dropdownItems" (itemSelected)="toast.info('Action: ' + $event)" />
                      }
                      @case ('breadcrumb') {
                        <ui-breadcrumb [items]="[{ label: 'Partners', link: '/partners' }, { label: 'Acme Logistics' }]" />
                      }
                      @case ('tooltip') {
                        <ui-button variant="secondary" tooltip="Shown on 300ms hover or immediate focus" tooltipPosition="top">Hover or Focus Me</ui-button>
                      }
                      @case ('badge') {
                        <div class="flex flex-wrap gap-2">
                          <ui-badge tone="active">Active</ui-badge>
                          <ui-badge tone="pending">Pending</ui-badge>
                          <ui-badge tone="danger">Suspended</ui-badge>
                          <ui-badge tone="gold">Gold</ui-badge>
                          <ui-badge tone="silver">Silver</ui-badge>
                          <ui-badge tone="bronze">Bronze</ui-badge>
                        </div>
                      }
                      @case ('alert') {
                        <ui-alert tone="error" errorCode="API_503" message="Unable to load partner ledger" actionLabel="Retry" (actionClicked)="toast.info('Retry triggered')" />
                      }
                      @case ('stat-card') {
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <ui-stat-card label="Active Partners" [value]="128" hint="+12 this month" [loading]="mockState.state() === 'loading'" />
                          <ui-stat-card label="Pending Review" [value]="7" tone="pending" [loading]="mockState.state() === 'loading'" />
                        </div>
                      }
                      @case ('empty-state') {
                        <ui-empty-state title="No partners registered yet" description="Create your first partner record to populate the ledger.">
                          <ui-button size="sm" (clicked)="toast.info('Create clicked')">Create Partner</ui-button>
                        </ui-empty-state>
                      }
                      @case ('drawer') {
                        <ui-button variant="secondary" (clicked)="drawerOpen.set(true)">Open Drawer Preview</ui-button>
                      }
                      @case ('evolution-chart') {
                        <ui-evolution-chart
                          [points]="mockState.state() === 'empty' ? [] : demoEvolutionPoints"
                          [loading]="mockState.state() === 'loading'"
                          [error]="mockState.state() === 'error' ? 'Unable to load historical evolution.' : null"
                          (daySelected)="toast.info('Selected day: ' + $event.date)"
                          (retryClicked)="onStateChange('filled')"
                        />
                      }
                      @case ('progress') {
                        <div class="space-y-3">
                          <ui-progress label="Onboarding completion" [value]="68" [showValue]="true" tone="active" />
                          <ui-progress label="Syncing" [value]="null" tone="brand" />
                        </div>
                      }
                    }
                  </div>

                  <!-- Behavior & Parity Notes -->
                  <div class="mt-4 space-y-2">
                    <h4 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">Behavior &amp; Accessibility</h4>
                    <ul class="list-disc pl-5 space-y-1 text-[13px] text-ink-secondary">
                      @for (b of selectedItem().behaviors; track b) {
                        <li>{{ b }}</li>
                      }
                    </ul>
                  </div>

                  <!-- Copyable HTML Snippet -->
                  <div class="mt-4 space-y-2">
                    <div class="flex items-center justify-between">
                      <h4 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">Usage Snippet</h4>
                      <ui-button variant="ghost" size="sm" (clicked)="copySnippet(selectedItem().snippet)">Copy Snippet</ui-button>
                    </div>
                    <pre class="rounded-hpanel border border-edge bg-canvas-subtle p-3 text-xs font-mono text-ink overflow-x-auto">{{ selectedItem().snippet }}</pre>
                  </div>
                </ui-card>

                <!-- Always-available State Matrix & Drawer trigger for E2E verification -->
                <ui-card title="State Matrix (MockStateService)" subtitle="Switch Prototype View State above to preview filled, empty, loading, and error states">
                  <div card-actions>
                    <ui-button variant="secondary" size="sm" (clicked)="drawerOpen.set(true)">Open Drawer Preview</ui-button>
                  </div>
                  @if (mockState.state() === 'error') {
                    <ui-alert tone="error" errorCode="API_503" title="Unable to load partner ledger" message="The upstream Partner API returned 503 Service Unavailable." actionLabel="Retry" (actionClicked)="onStateChange('filled')" />
                  } @else if (mockState.state() === 'empty') {
                    <ui-empty-state title="No partners registered yet" description="Create your first partner record to populate the ledger.">
                      <ui-button size="sm" (clicked)="onStateChange('filled')">Restore Sample Data</ui-button>
                    </ui-empty-state>
                  } @else {
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <ui-stat-card label="Active Partners" [value]="128" hint="+12 this month" [loading]="mockState.state() === 'loading'" />
                      <ui-stat-card label="Gold Tier" [value]="24" tone="active" [loading]="mockState.state() === 'loading'" />
                      <ui-stat-card label="Pending Review" [value]="7" tone="pending" [loading]="mockState.state() === 'loading'" />
                    </div>
                  }
                </ui-card>

                <ui-card title="Evolution Chart (ui-evolution-chart)" subtitle="Pure SVG step-after equity timeline with interactive legend and drill-down" accent="primary">
                  <ui-evolution-chart
                    [points]="mockState.state() === 'empty' ? [] : demoEvolutionPoints"
                    [loading]="mockState.state() === 'loading'"
                    [error]="mockState.state() === 'error' ? 'Unable to load historical evolution.' : null"
                    (daySelected)="toast.info('Inspect ledger for ' + $event.date)"
                    (retryClicked)="onStateChange('filled')"
                  />
                </ui-card>

                <ui-card title="Donut Chart (ui-donut-chart)" subtitle="Pure SVG distribution chart with legend and skeleton state" accent="info">
                  <ui-donut-chart
                    [segments]="[
                      { label: 'Tesouraria', value: 35000 },
                      { label: 'Sócios Ativos', value: 45000 },
                      { label: 'Sócios Eletivos', value: 20000 }
                    ]"
                    centerLabel="Cotas"
                    centerValue="100.000"
                    [loading]="mockState.state() === 'loading'"
                  />
                </ui-card>
              </div>
            </div>
          </ui-tab>

          <!-- TAB 2: FOUNDATIONS (LEDGER / HOMER) -->
          <ui-tab label="Foundations (Ledger/Homer)">
            <div class="space-y-5 pt-2">
              <ui-card title="Ledger / Homer Color Palette" subtitle="AA-tuned semantic tokens from DESIGN.md v2.0.0" accent="primary">
                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  @for (s of swatches; track s.name) {
                    <div class="rounded-hpanel border border-edge bg-surface p-3 space-y-2">
                      <div [class]="'h-10 w-full rounded-control border border-edge ' + s.bgClass"></div>
                      <div>
                        <p class="text-[13px] font-semibold text-ink">{{ s.name }}</p>
                        <p class="text-[11px] font-mono text-ink-muted">{{ s.token }} · {{ s.hex }}</p>
                        <p class="text-[11px] text-ink-secondary mt-0.5">{{ s.note }}</p>
                      </div>
                    </div>
                  }
                </div>
              </ui-card>

              <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <ui-card title="Typography (Open Sans + JetBrains Mono)" accent="info">
                  <div class="space-y-3">
                    <div class="border-b border-edge pb-2">
                      <p class="text-[28px] font-light leading-tight text-ink">Headline Large (28px / 300)</p>
                      <span class="text-[11px] font-mono text-ink-muted">Open Sans Light · Homer page/modal titles</span>
                    </div>
                    <div class="border-b border-edge pb-2">
                      <p class="text-lg font-semibold text-ink">Headline Small (18px / 600)</p>
                      <span class="text-[11px] font-mono text-ink-muted">Open Sans SemiBold · Section headers</span>
                    </div>
                    <div class="border-b border-edge pb-2">
                      <p class="text-[13px] text-ink-secondary">Body Default (13px / 400) — Compact Homer table &amp; form density.</p>
                    </div>
                    <div>
                      <p class="text-xs font-mono text-ink">12.345.678/0001-99 · JetBrains Mono (12px)</p>
                    </div>
                  </div>
                </ui-card>

                <ui-card title="Homer Radii &amp; .color-line" accent="warning">
                  <div class="space-y-3">
                    <div class="color-line rounded-popover"></div>
                    @for (r of radii; track r.name) {
                      <div class="flex items-center justify-between gap-3 border-b border-edge pb-2 last:border-b-0">
                        <div class="flex items-center gap-3">
                          <span [class]="'h-8 w-12 border border-brand bg-brand-soft ' + r.previewClass"></span>
                          <div>
                            <p class="text-[13px] font-semibold text-ink">{{ r.name }} ({{ r.value }})</p>
                            <p class="text-[11px] font-mono text-ink-muted">{{ r.token }}</p>
                          </div>
                        </div>
                        <span class="text-xs text-ink-secondary">{{ r.usage }}</span>
                      </div>
                    }
                  </div>
                </ui-card>
              </div>
            </div>
          </ui-tab>
        </ui-tabs>
      </div>

      @if (drawerOpen()) {
        <ui-drawer title="Drawer Preview" subtitle="Press Escape or click Close to dismiss." (closed)="drawerOpen.set(false)">
          <div class="p-6 space-y-4">
            <p class="text-[13px] text-ink-secondary">
              This slide-over drawer follows Homer panel tokens (surface #FFFFFF, border #EAEAEA) with accessible backdrop and Escape dismissal.
            </p>
            <div class="flex justify-end gap-2 pt-4 border-t border-edge">
              <ui-button variant="secondary" size="sm" (clicked)="drawerOpen.set(false)">Close</ui-button>
              <ui-button variant="primary" size="sm" (clicked)="drawerOpen.set(false)">Done</ui-button>
            </div>
          </div>
        </ui-drawer>
      }
    </div>
  `
})
export class DesignSystemShowcaseComponent {
  readonly mockState = inject(MockStateService);
  private readonly confirm = inject(UiConfirmService);
  readonly toast = inject(UiToastService);

  readonly viewStates = PROTOTYPE_VIEW_STATES;
  readonly swatches = LEDGER_COLOR_SWATCHES;
  readonly radii = HOMER_RADII;
  readonly catalog = COMPONENT_CATALOG;
  readonly categories: readonly CatalogCategory[] = ['All', 'Forms', 'Data', 'Feedback', 'Navigation', 'Layout'];
  readonly buttonVariants: readonly UiButtonVariant[] = [
    'primary',
    'secondary',
    'success',
    'info',
    'warning',
    'danger',
    'ghost',
    'chrome'
  ];
  readonly cardAccents: readonly UiCardAccent[] = ['none', 'primary', 'success', 'info', 'warning', 'danger'];

  readonly searchQuery = signal('');
  readonly selectedCategory = signal<CatalogCategory>('All');
  readonly selectedId = signal<string>('button');

  readonly filteredCatalog = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory();
    return this.catalog.filter((item) => {
      const matchesCat = cat === 'All' || item.category === cat;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.selector.toLowerCase().includes(q) ||
        item.legacyEquivalent.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  });

  readonly selectedItem = computed<ComponentCatalogItem>(
    () => this.catalog.find((c) => c.id === this.selectedId()) ?? this.catalog[0]
  );

  // Interactive playground signals
  readonly btnVariant = signal<UiButtonVariant>('primary');
  readonly btnSize = signal<UiButtonSize>('md');
  readonly btnLoading = signal(false);
  readonly btnDisabled = signal(false);
  readonly cardAccent = signal<UiCardAccent>('primary');
  readonly cardTitle = signal('Homer hpanel Card');

  readonly drawerOpen = signal(false);
  readonly demoCompany = signal('Acme Logistics Ltd.');
  readonly demoTier = signal('Gold');
  readonly demoChecked = signal(true);
  readonly demoSwitch = signal(false);
  readonly demoRegions = signal<string[]>(['br-se']);
  readonly demoDate = signal<string | null>('2026-12-05');
  readonly demoMaskedTax = signal('12345678000199');
  readonly demoNotes = signal('Verified corporate registration.');
  readonly demoRadio = signal('d30');
  readonly demoAssigned = signal<string[]>(['read']);

  readonly regionOptions = [
    { label: 'Sudeste (BR-SE)', value: 'br-se' },
    { label: 'Sul (BR-S)', value: 'br-s' },
    { label: 'Nordeste (BR-NE)', value: 'br-ne' }
  ];

  readonly demoEvolutionPoints: readonly UiEvolutionPoint[] = [
    { date: '2026-09-15', totalAuthorized: 100000, inTreasury: 100000, distributed: 0, eventCount: 1 },
    { date: '2026-10-02', totalAuthorized: 100000, inTreasury: 55000, distributed: 45000, eventCount: 2 },
    { date: '2026-11-04', totalAuthorized: 120000, inTreasury: 75000, distributed: 45000, eventCount: 1 },
    { date: '2026-11-28', totalAuthorized: 120000, inTreasury: 55000, distributed: 65000, eventCount: 2 },
    { date: '2026-12-11', totalAuthorized: 120000, inTreasury: 55000, distributed: 65000, eventCount: 0 }
  ];

  readonly demoTableRows = [
    { id: '1', name: 'Acme Logistics Ltd.', tier: 'Gold' },
    { id: '2', name: 'Veloce Freight S.A.', tier: 'Silver' }
  ];

  readonly radioOptions = [
    { label: 'D+30', value: 'd30', description: 'Standard monthly cycle' },
    { label: 'D+15', value: 'd15', description: 'Accelerated settlement' }
  ];

  readonly dropdownItems = [
    { label: 'Edit', value: 'edit' },
    { label: 'Delete', value: 'delete', tone: 'danger' as const, dividerBefore: true }
  ];

  readonly transferOptions = [
    { label: 'Partners: Read', value: 'read' },
    { label: 'Partners: Write', value: 'write' },
    { label: 'Ledger: Export', value: 'export' }
  ];

  async openConfirmPreview(): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Confirm destructive action?',
      message: 'This demonstrates UiConfirmService with @angular/cdk/dialog.',
      confirmLabel: 'Confirm',
      tone: 'danger'
    });
    this.toast.info(ok ? 'Confirmed!' : 'Cancelled.');
  }

  async copySnippet(snippet: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(snippet);
      this.toast.success('Snippet copied to clipboard.');
    }
  }

  onStateChange(next: string): void {
    this.mockState.setState(next as PrototypeViewState);
  }
}
