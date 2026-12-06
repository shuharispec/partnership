import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
  UiCardComponent,
  UiCellDirective,
  UiCheckboxComponent,
  UiColumnDirective,
  UiComboboxComponent,
  UiConfirmService,
  UiDatepickerComponent,
  UiDrawerComponent,
  UiDropdownComponent,
  UiEmptyStateComponent,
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

interface ColorSwatch {
  name: string;
  token: string;
  hex: string;
  bgClass: string;
}

@Component({
  selector: 'app-design-system-showcase',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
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
    UiDrawerComponent,
    UiDropdownComponent,
    UiEmptyStateComponent,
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
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <header class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-edge pb-6">
          <div>
            <div class="flex items-center gap-2">
              <ui-badge tone="brand">DESIGN.md v1.0</ui-badge>
              <ui-badge tone="neutral">/pro v2 Showcase</ui-badge>
            </div>
            <h1 class="mt-2 text-2xl font-bold tracking-tight text-ink">Partnership Ledger — Design System</h1>
            <p class="mt-1 text-sm text-ink-muted">
              Living catalog of design tokens, typography, and Angular 19 UI primitives.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <div class="w-48">
              <ui-select
                id="showcase-mock-state"
                ariaLabel="Prototype View State"
                [options]="viewStates"
                [ngModel]="mockState.state()"
                (ngModelChange)="onStateChange($event)"
              />
            </div>
            <a
              routerLink="/partners"
              class="text-sm font-semibold text-brand hover:text-brand-hover px-2 py-1"
            >
              Back to App →
            </a>
          </div>
        </header>

        <section aria-label="Color Tokens" class="space-y-4">
          <h2 class="text-lg font-semibold tracking-tight text-ink">1. Color Tokens</h2>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            @for (swatch of swatches; track swatch.token) {
              <ui-card padding="sm">
                <div class="h-14 rounded-lg border border-edge" [class]="swatch.bgClass"></div>
                <p class="mt-2.5 text-xs font-semibold text-ink">{{ swatch.name }}</p>
                <p class="text-[11px] font-mono text-ink-muted">{{ swatch.token }} · {{ swatch.hex }}</p>
              </ui-card>
            }
          </div>
        </section>

        <section aria-label="State-Driven Preview" class="space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold tracking-tight text-ink">
              2. Live State Preview ({{ mockState.state() }})
            </h2>
            <ui-button variant="secondary" size="sm" (clicked)="drawerOpen.set(true)">
              Open Drawer Preview
            </ui-button>
          </div>

          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <ui-stat-card
              label="Total Matching"
              [value]="mockState.state() === 'empty' ? 0 : 42"
              [loading]="mockState.state() === 'loading'"
            />
            <ui-stat-card
              label="Active"
              [value]="mockState.state() === 'empty' ? 0 : 31"
              tone="active"
              [loading]="mockState.state() === 'loading'"
            />
            <ui-stat-card
              label="Pending"
              [value]="mockState.state() === 'empty' ? 0 : 8"
              tone="pending"
              [loading]="mockState.state() === 'loading'"
            />
            <ui-stat-card
              label="Gold Tier"
              [value]="mockState.state() === 'empty' ? 0 : 12"
              tone="brand"
              [loading]="mockState.state() === 'loading'"
            />
          </div>

          @if (mockState.state() === 'error') {
            <ui-alert
              tone="error"
              title="Unable to load partner ledger"
              message="The upstream API returned HTTP 503. Check PostgreSQL health and retry."
              code="ERR_UPSTREAM_503"
              actionLabel="Retry"
              (actionClicked)="mockState.setState('filled')"
            />
          }

          @if (mockState.state() === 'empty') {
            <ui-card padding="none">
              <ui-empty-state
                title="No partners registered yet"
                description="Onboard your first B2B partner to start tracking tiers and lifecycle status."
                actionLabel="New Partner"
                (actionClicked)="drawerOpen.set(true)"
              />
            </ui-card>
          }
        </section>

        <section aria-label="Buttons and Badges" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ui-card>
            <h3 class="text-sm font-semibold text-ink">Buttons (ui-button)</h3>
            <div class="mt-4 flex flex-wrap items-center gap-3">
              <ui-button variant="primary">Primary</ui-button>
              <ui-button variant="secondary">Secondary</ui-button>
              <ui-button variant="ghost">Ghost</ui-button>
              <ui-button variant="danger">Danger</ui-button>
              <ui-button variant="primary" [loading]="true">Saving…</ui-button>
            </div>
          </ui-card>

          <ui-card>
            <h3 class="text-sm font-semibold text-ink">Status & Tier Badges (ui-badge)</h3>
            <div class="mt-4 flex flex-wrap items-center gap-2">
              <ui-badge tone="active">Active</ui-badge>
              <ui-badge tone="pending">Pending</ui-badge>
              <ui-badge tone="danger">Suspended</ui-badge>
              <ui-badge tone="gold">Gold</ui-badge>
              <ui-badge tone="silver">Silver</ui-badge>
              <ui-badge tone="bronze">Bronze</ui-badge>
              <ui-badge tone="brand">Admin</ui-badge>
              <ui-badge tone="neutral">Neutral</ui-badge>
            </div>
          </ui-card>
        </section>

        <section aria-label="Form Controls and Alerts" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ui-card>
            <h3 class="text-sm font-semibold text-ink">Form Controls (ui-input & ui-select)</h3>
            <div class="mt-4 space-y-4">
              <ui-input
                id="demo-company"
                label="Company Name"
                placeholder="Acme Logistics Ltd."
                [ngModel]="demoCompany()"
                (ngModelChange)="demoCompany.set($event)"
              />
              <ui-input
                id="demo-tax"
                label="Tax ID"
                placeholder="12.345.678/0001-99"
                hint="Alphanumeric characters normalized automatically."
                [monospace]="true"
                [errors]="mockState.state() === 'error' ? ['TaxId must contain alphanumeric characters.'] : []"
              />
              <ui-select
                id="demo-tier"
                label="Tier"
                [options]="['Bronze', 'Silver', 'Gold']"
                [ngModel]="demoTier()"
                (ngModelChange)="demoTier.set($event)"
              />
            </div>
          </ui-card>

          <ui-card>
            <h3 class="text-sm font-semibold text-ink">Alerts (ui-alert)</h3>
            <div class="mt-4 space-y-3">
              <ui-alert tone="info" message="Tokens are synchronized from DESIGN.md into Tailwind." />
              <ui-alert tone="success" message="Partner profile saved and audit event queued." />
              <ui-alert tone="warning" message="Partner onboarding is pending Tax ID verification." />
              <ui-alert tone="error" message="Validation failed for Tax ID." code="ERR_VALIDATION" />
            </div>
          </ui-card>
        </section>

        <section aria-label="Tooltip Property" class="space-y-4">
          <h2 class="text-lg font-semibold tracking-tight text-ink">3. Tooltip Property ([tooltip])</h2>
          <ui-card>
            <p class="text-sm text-ink-secondary">
              Exposed on interactive <code class="font-mono text-xs">ui-*</code> primitives via
              <code class="font-mono text-xs">hostDirectives</code> (300 ms hover delay, immediate on keyboard focus,
              <code class="font-mono text-xs">Escape</code> to dismiss).
            </p>
            <div class="mt-4 flex flex-wrap items-center gap-4">
              <ui-button variant="primary" tooltip="Creates a new partner record" tooltipPosition="top">
                Top Tooltip
              </ui-button>
              <ui-button
                variant="danger"
                [disabled]="true"
                tooltip="Only Admins can delete partners"
                tooltipPosition="bottom"
              >
                Disabled Action
              </ui-button>
              <ui-badge tone="gold" tooltip="Annual revenue above R$ 1M" tooltipPosition="right">
                Gold Tier
              </ui-badge>
              <span
                uiTooltip
                tooltip="Standalone directive usage on inline metadata"
                tooltipPosition="left"
                tabindex="0"
                class="inline-flex items-center rounded-md border border-edge px-2.5 py-1 text-xs font-medium text-ink-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                Standalone Span
              </span>
            </div>
          </ui-card>
        </section>

        <section aria-label="Wave 1 Feedback and Form Controls" class="space-y-4">
          <h2 class="text-lg font-semibold tracking-tight text-ink">4. Wave 1 — Feedback, Controls &amp; Data</h2>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ui-card>
              <h3 class="text-sm font-semibold text-ink">Confirm Dialog &amp; Toasts</h3>
              <div class="mt-4 flex flex-wrap gap-2">
                <ui-button variant="danger" size="sm" (clicked)="openConfirmPreview()">
                  Open Confirm Dialog
                </ui-button>
                <ui-button variant="secondary" size="sm" (clicked)="toast.success('Partner record saved.')">
                  Success Toast
                </ui-button>
                <ui-button variant="secondary" size="sm" (clicked)="toast.error('Upstream API unavailable.')">
                  Error Toast
                </ui-button>
              </div>
              <div class="mt-6 space-y-3">
                <ui-breadcrumb [items]="[{ label: 'Directory', link: '/partners' }, { label: 'Showcase' }]" />
                <ui-checkbox label="Accept compliance terms" [ngModel]="demoChecked()" (ngModelChange)="demoChecked.set($event)" />
                <ui-switch label="Enable auto-sync" [ngModel]="demoSwitch()" (ngModelChange)="demoSwitch.set($event)" />
              </div>
            </ui-card>

            <ui-card>
              <h3 class="text-sm font-semibold text-ink">Combobox &amp; Datepicker</h3>
              <div class="mt-4 space-y-4">
                <ui-combobox
                  label="Partner Regions"
                  [multiple]="true"
                  [options]="regionOptions"
                  [ngModel]="demoRegions()"
                  (ngModelChange)="demoRegions.set($event)"
                />
                <ui-datepicker
                  label="Contract Start"
                  [ngModel]="demoDate()"
                  (ngModelChange)="demoDate.set($event)"
                />
              </div>
            </ui-card>
          </div>

          <ui-card padding="none">
            <ui-table
              [data]="demoTableRows"
              trackBy="id"
              [loading]="mockState.state() === 'loading'"
              [error]="mockState.state() === 'error' ? 'Sample table error state' : null"
              [totalCount]="demoTableRows.length"
              exportFileName="showcase-partners.csv"
            >
              <ui-column key="name" header="Partner" [sortable]="true" />
              <ui-column key="tier" header="Tier">
                <ng-template uiCell let-row>
                  <ui-badge tone="gold">{{ row.tier }}</ui-badge>
                </ng-template>
              </ui-column>
            </ui-table>
          </ui-card>
        </section>

        <section aria-label="Wave 2 Secondary Controls and Structure" class="space-y-4">
          <h2 class="text-lg font-semibold tracking-tight text-ink">5. Wave 2 — Forms, Tabs, Dropdown &amp; Transfer List</h2>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ui-card>
              <h3 class="text-sm font-semibold text-ink">Masked Input, Textarea &amp; Radio Group</h3>
              <div class="mt-4 space-y-4">
                <ui-input
                  label="CPF / CNPJ (taxId mask)"
                  mask="taxId"
                  placeholder="12.345.678/0001-99"
                  [ngModel]="demoMaskedTax()"
                  (ngModelChange)="demoMaskedTax.set($event)"
                />
                <ui-textarea
                  label="Onboarding Notes"
                  [autoResize]="true"
                  [maxLength]="200"
                  [ngModel]="demoNotes()"
                  (ngModelChange)="demoNotes.set($event)"
                />
                <ui-radio-group
                  label="Settlement Mode"
                  variant="card"
                  orientation="horizontal"
                  [options]="radioOptions"
                  [ngModel]="demoRadio()"
                  (ngModelChange)="demoRadio.set($event)"
                />
              </div>
            </ui-card>

            <ui-card>
              <h3 class="text-sm font-semibold text-ink">Tabs, Dropdown, Progress &amp; File Upload</h3>
              <div class="mt-4 space-y-4">
                <ui-tabs variant="pill">
                  <ui-tab label="Overview" [badge]="3">
                    <ui-progress label="Onboarding completion" [value]="72" [showValue]="true" />
                  </ui-tab>
                  <ui-tab label="Documents">
                    <ui-file-upload accept=".pdf,.csv" hint="PDF or CSV up to 5 MB" [maxSizeMb]="5" />
                  </ui-tab>
                </ui-tabs>
                <div class="flex items-center justify-between pt-2">
                  <span class="text-xs text-ink-muted">Row / page actions:</span>
                  <ui-dropdown [items]="dropdownItems" triggerLabel="Actions" />
                </div>
              </div>
            </ui-card>
          </div>

          <ui-card>
            <h3 class="text-sm font-semibold text-ink mb-3">Transfer List (ui-transfer-list)</h3>
            <ui-transfer-list
              [options]="transferOptions"
              [ngModel]="demoAssigned()"
              (ngModelChange)="demoAssigned.set($event)"
            />
          </ui-card>
        </section>

        @if (drawerOpen()) {
          <ui-drawer
            title="Drawer Preview"
            subtitle="Press Escape or click Close to dismiss."
            (closed)="drawerOpen.set(false)"
          >
            <div class="p-6 space-y-4">
              <p class="text-sm text-ink-secondary">
                Slide-over panels isolate create/edit workflows without losing directory scroll context.
              </p>
              <ui-button variant="primary" (clicked)="drawerOpen.set(false)">Done</ui-button>
            </div>
          </ui-drawer>
        }
      </div>
    </div>
  `
})
export class DesignSystemShowcaseComponent {
  readonly mockState = inject(MockStateService);
  private readonly confirm = inject(UiConfirmService);
  readonly toast = inject(UiToastService);

  readonly viewStates = PROTOTYPE_VIEW_STATES;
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

  readonly swatches: readonly ColorSwatch[] = [
    { name: 'Primary', token: 'bg-brand', hex: '#0F766E', bgClass: 'bg-brand' },
    { name: 'Chrome', token: 'bg-chrome', hex: '#020617', bgClass: 'bg-chrome' },
    { name: 'Canvas', token: 'bg-canvas', hex: '#FAFAF9', bgClass: 'bg-canvas' },
    { name: 'Active', token: 'bg-status-active', hex: '#047857', bgClass: 'bg-status-active' },
    { name: 'Pending', token: 'bg-status-pending', hex: '#B45309', bgClass: 'bg-status-pending' },
    { name: 'Danger', token: 'bg-status-danger', hex: '#BE123C', bgClass: 'bg-status-danger' }
  ];

  onStateChange(next: string): void {
    this.mockState.setState(next as PrototypeViewState);
  }
}
