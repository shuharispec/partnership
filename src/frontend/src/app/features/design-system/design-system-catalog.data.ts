export type CatalogCategory = 'All' | 'Feedback' | 'Forms' | 'Data' | 'Navigation' | 'Layout';

export interface ColorSwatch {
  name: string;
  token: string;
  hex: string;
  bgClass: string;
  note: string;
}

export interface RadiusToken {
  name: string;
  token: string;
  value: string;
  previewClass: string;
  usage: string;
}

export interface ComponentCatalogItem {
  id: string;
  selector: string;
  name: string;
  category: Exclude<CatalogCategory, 'All'>;
  legacyEquivalent: string;
  summary: string;
  behaviors: readonly string[];
  snippet: string;
}

export const LEDGER_COLOR_SWATCHES: readonly ColorSwatch[] = [
  { name: 'Primary (Ledger)', token: 'bg-brand', hex: '#213946', bgClass: 'bg-brand', note: 'CTAs, focus rings, active nav' },
  { name: 'Primary Hover', token: 'bg-brand-hover', hex: '#2C4B5C', bgClass: 'bg-brand-hover', note: 'Primary button hover' },
  { name: 'Accent (Ledger Gold)', token: 'bg-accent', hex: '#FFBB00', bgClass: 'bg-accent', note: 'Pair with #213946 ink (AA)' },
  { name: 'Accent Orange', token: 'bg-accent-orange', hex: '#D94E06', bgClass: 'bg-accent-orange', note: 'Ledger highlight accent' },
  { name: 'Chrome (Light)', token: 'bg-chrome', hex: '#FFFFFF', bgClass: 'bg-chrome', note: '62px header & 197px sidebar' },
  { name: 'Canvas (Homer)', token: 'bg-canvas', hex: '#F1F3F6', bgClass: 'bg-canvas', note: 'Workspace background' },
  { name: 'Canvas Subtle', token: 'bg-canvas-subtle', hex: '#F7F9FA', bgClass: 'bg-canvas-subtle', note: 'Panel & modal headers' },
  { name: 'Active (Success)', token: 'bg-status-active', hex: '#2F7D12', bgClass: 'bg-status-active', note: 'AA-tuned Homer green' },
  { name: 'Info', token: 'bg-status-info', hex: '#1D6FA5', bgClass: 'bg-status-info', note: 'AA-tuned Homer blue' },
  { name: 'Pending (Warning)', token: 'bg-status-pending', hex: '#8A5A00', bgClass: 'bg-status-pending', note: 'AA-tuned amber ink' },
  { name: 'Danger', token: 'bg-status-danger', hex: '#C0392B', bgClass: 'bg-status-danger', note: 'Homer crimson' }
];

export const HOMER_RADII: readonly RadiusToken[] = [
  { name: 'hpanel', token: 'rounded-hpanel', value: '2px', previewClass: 'rounded-hpanel', usage: 'ui-card, ui-table, containers' },
  { name: 'control', token: 'rounded-control', value: '3px', previewClass: 'rounded-control', usage: 'ui-button, ui-input, ui-select, ui-combobox' },
  { name: 'popover', token: 'rounded-popover', value: '4px', previewClass: 'rounded-popover', usage: 'ui-toast, dropdowns, calendar, .color-line' },
  { name: 'modal', token: 'rounded-modal', value: '5px', previewClass: 'rounded-modal', usage: 'ui-dialog (.modal-content)' },
  { name: 'full', token: 'rounded-full', value: '9999px', previewClass: 'rounded-full', usage: 'ui-badge, ui-switch, ui-progress' }
];

export const COMPONENT_CATALOG: readonly ComponentCatalogItem[] = [
  {
    id: 'button',
    selector: 'ui-button',
    name: 'Button',
    category: 'Forms',
    legacyEquivalent: '.btn + Ladda',
    summary: 'Ledger/Homer action button with 8 semantic variants, 3 sizes, and built-in Ladda-style loading spinner.',
    behaviors: [
      'Disables pointer/click events when disabled or loading is true and sets aria-busy="true".',
      'Supports primary, secondary, success, info, warning, ghost, danger, and chrome variants.',
      'Exposes [tooltip] and tooltipPosition directly via hostDirectives.'
    ],
    snippet: `<ui-button variant="primary" size="md" [loading]="saving()" (clicked)="save()">\n  Save Partner\n</ui-button>`
  },
  {
    id: 'card',
    selector: 'ui-card',
    name: 'Card (hpanel)',
    category: 'Layout',
    legacyEquivalent: '.hpanel',
    summary: 'Flat 2px-radius Homer panel with optional header title/subtitle, card-actions slot, and top accent bar.',
    behaviors: [
      'Renders flat border-first surface (#FFFFFF on #EAEAEA) with zero box-shadow.',
      'Supports accent="none | primary | success | info | warning | danger" (2px top border).',
      'Projects optional [card-actions] into the #F7F9FA header bar.'
    ],
    snippet: `<ui-card title="Partner Summary" subtitle="Active contract details" accent="primary">\n  <ui-button slot card-actions variant="secondary" size="sm">Edit</ui-button>\n  Panel body content\n</ui-card>`
  },
  {
    id: 'table',
    selector: 'ui-table',
    name: 'Data Table',
    category: 'Data',
    legacyEquivalent: 'DataTables + Buttons',
    summary: 'Compact striped @angular/cdk table with server-side sort/pagination, row selection, loading/empty/error states, and CSV export.',
    behaviors: [
      'Uses cdk-table with sticky header support and tabular-nums numeric alignment.',
      'Emits sortChange, pageChange, selectionChange, and retryClicked.',
      'Client-side UTF-8 BOM CSV export triggered via exportFileName.'
    ],
    snippet: `<ui-table [data]="rows" trackBy="id" [totalCount]="total" exportFileName="partners">\n  <ui-column key="name" header="Partner" [sortable]="true" />\n</ui-table>`
  },
  {
    id: 'dialog',
    selector: 'ui-dialog / UiConfirmService',
    name: 'Dialog & Confirm',
    category: 'Feedback',
    legacyEquivalent: 'SweetAlert + Modal',
    summary: 'CDK Dialog modal with .color-line top bar, #F7F9FA header/footer, focus trap, and Promise-based UiConfirmService.',
    behaviors: [
      'Closes on Escape when dismissible is true and restores focus to the trigger.',
      'UiConfirmService.confirm() supports danger tone and optional requireText confirmation.',
      'Uses 5px Homer modal corner radius.'
    ],
    snippet: `const ok = await this.confirm.confirm({\n  title: 'Delete partner?',\n  message: 'This action cannot be undone.',\n  tone: 'danger'\n});`
  },
  {
    id: 'toast',
    selector: 'UiToastService + ui-toast-outlet',
    name: 'Toast Notifications',
    category: 'Feedback',
    legacyEquivalent: 'Toastr',
    summary: 'Top-right Toastr-style notification stack with semantic left accent border, hover/focus pause, and optional action.',
    behaviors: [
      'Pauses auto-dismiss timer on mouseenter or focusin; resumes on leave.',
      'Error toasts use role="alert" + aria-live="assertive" and persist until dismissed.',
      'Supports success, info, warning, and error tones.'
    ],
    snippet: `this.toast.success('Partner saved successfully.');`
  },
  {
    id: 'input',
    selector: 'ui-input',
    name: 'Input & Masks',
    category: 'Forms',
    legacyEquivalent: '.form-control + jQuery Mask',
    summary: 'Accessible ControlValueAccessor input supporting text, email, password, search, number, and Brazilian/currency masks.',
    behaviors: [
      'Strips host id attribute so <label for> and Playwright getByLabel() target the native <input>.',
      'Built-in masks: cpf, cnpj, taxId, phone, cep, currency (formatted display, raw model value).',
      'Binds aria-invalid and aria-describedby automatically for hints, errors, and tooltips.'
    ],
    snippet: `<ui-input label="Tax ID" mask="taxId" [formControl]="taxCtrl" [errors]="taxErrors()" />`
  },
  {
    id: 'select',
    selector: 'ui-select',
    name: 'Native Select',
    category: 'Forms',
    legacyEquivalent: '<select>',
    summary: 'Crisp 3px-radius native select control implementing ControlValueAccessor.',
    behaviors: [
      'Accepts string[] or { label, value }[] options plus optional emptyOptionLabel.',
      'Removes duplicate host id so labels resolve directly to the native <select>.'
    ],
    snippet: `<ui-select label="Tier" [options]="['Gold', 'Silver', 'Bronze']" [(ngModel)]="tier" />`
  },
  {
    id: 'combobox',
    selector: 'ui-combobox',
    name: 'Combobox (Select2)',
    category: 'Forms',
    legacyEquivalent: 'Select2',
    summary: 'Searchable single or multi-select CDK Overlay dropdown with debounced searchChange and overflow chips.',
    behaviors: [
      'ArrowUp/ArrowDown navigate options, Enter selects, Escape closes.',
      'Multi-select renders removable chips with +N overflow count.',
      'Supports async loading state and minSearchLength threshold.'
    ],
    snippet: `<ui-combobox label="Regions" [options]="regions" [multiple]="true" [(ngModel)]="selected" />`
  },
  {
    id: 'datepicker',
    selector: 'ui-datepicker',
    name: 'Datepicker',
    category: 'Forms',
    legacyEquivalent: 'bootstrap-datepicker',
    summary: 'Single date or date-range calendar popover with pt-BR display, ISO-8601 model values, and quick presets.',
    behaviors: [
      'Displays dd/mm/yyyy in pt-BR while emitting yyyy-mm-dd ISO strings.',
      'Supports min/max bounds, clearable button, and range presets.'
    ],
    snippet: `<ui-datepicker label="Contract Start" mode="single" [(ngModel)]="startDate" />`
  },
  {
    id: 'checkbox',
    selector: 'ui-checkbox',
    name: 'Checkbox (iCheck)',
    category: 'Forms',
    legacyEquivalent: 'iCheck',
    summary: 'Square 2px-radius checkbox with indeterminate state and ControlValueAccessor.',
    behaviors: [
      'Native checkbox semantics with keyboard Space toggle and indeterminate support.',
      'Supports hint and inline validation error messages.'
    ],
    snippet: `<ui-checkbox label="Accept terms" [(ngModel)]="accepted" />`
  },
  {
    id: 'switch',
    selector: 'ui-switch',
    name: 'Switch (Switchery)',
    category: 'Forms',
    legacyEquivalent: 'Switchery',
    summary: 'Accessible role="switch" toggle for immediate boolean settings.',
    behaviors: [
      'Uses <button role="switch" aria-checked> with sm and md sizes.',
      'Implements ControlValueAccessor for reactive and template-driven forms.'
    ],
    snippet: `<ui-switch label="Auto-renew contract" [(ngModel)]="autoRenew" />`
  },
  {
    id: 'textarea',
    selector: 'ui-textarea',
    name: 'Textarea',
    category: 'Forms',
    legacyEquivalent: '<textarea>',
    summary: 'Multi-line text input with CDK autosize and optional character counter.',
    behaviors: [
      'Uses cdkTextareaAutosize when autoResize is enabled.',
      'Displays live "n / max" counter when maxLength is set.'
    ],
    snippet: `<ui-textarea label="Notes" [autoResize]="true" [maxLength]="250" [(ngModel)]="notes" />`
  },
  {
    id: 'radio-group',
    selector: 'ui-radio-group',
    name: 'Radio Group',
    category: 'Forms',
    legacyEquivalent: 'Radio buttons',
    summary: 'Mutually exclusive radio group in default or card variant with roving tabindex.',
    behaviors: [
      'Arrow keys move selection and focus across enabled options (roving tabindex).',
      'Supports vertical/horizontal orientation and default/card visual styles.'
    ],
    snippet: `<ui-radio-group label="Billing" variant="card" [options]="cycles" [(ngModel)]="cycle" />`
  },
  {
    id: 'file-upload',
    selector: 'ui-file-upload',
    name: 'File Upload',
    category: 'Forms',
    legacyEquivalent: 'Dropzone / jQuery-File-Upload',
    summary: 'Drag-and-drop file selector with accept/size validation and per-file progress bar.',
    behaviors: [
      'Highlights dropzone on dragover and validates file extensions/maxSizeBytes.',
      'Emits filesSelected and fileRemoved while keeping HTTP transport in feature services.'
    ],
    snippet: `<ui-file-upload label="Documents" accept=".pdf,.csv" [files]="uploads" (filesSelected)="onFiles($event)" />`
  },
  {
    id: 'transfer-list',
    selector: 'ui-transfer-list',
    name: 'Transfer List',
    category: 'Data',
    legacyEquivalent: 'Dual-list partials',
    summary: 'Dual-listbox "Available <-> Assigned" selector built on @angular/cdk/listbox.',
    behaviors: [
      'Supports independent search filters, multi-select, and move selected/all controls.',
      'Stacks vertically on mobile viewports.'
    ],
    snippet: `<ui-transfer-list [options]="permissions" [(ngModel)]="assigned" />`
  },
  {
    id: 'tabs',
    selector: 'ui-tabs / ui-tab',
    name: 'Tabs',
    category: 'Navigation',
    legacyEquivalent: 'nav-tabs',
    summary: 'In-page section switcher in underline or pill variant with lazy panel activation.',
    behaviors: [
      'ArrowLeft/ArrowRight/Home/End navigate tabs with ARIA tablist/tabpanel roles.',
      'Lazy mode defers rendering inactive tab content until first activation.'
    ],
    snippet: `<ui-tabs variant="underline"><ui-tab label="General">...</ui-tab></ui-tabs>`
  },
  {
    id: 'dropdown',
    selector: 'ui-dropdown',
    name: 'Dropdown Menu',
    category: 'Navigation',
    legacyEquivalent: 'dropdown-menu',
    summary: 'CDK Menu action dropdown supporting button or kebab icon trigger and danger items.',
    behaviors: [
      'Supports keyboard navigation (arrows, Enter, Escape) via @angular/cdk/menu.',
      'Auto-flips alignment when near viewport edges.'
    ],
    snippet: `<ui-dropdown triggerVariant="icon" [items]="rowActions" (itemSelected)="onAction($event)" />`
  },
  {
    id: 'breadcrumb',
    selector: 'ui-breadcrumb',
    name: 'Breadcrumb',
    category: 'Navigation',
    legacyEquivalent: '.breadcrumb',
    summary: 'Hierarchical route trail with RouterLink items and aria-current="page" on the active item.',
    behaviors: [
      'Last item renders as current page text with aria-current="page".',
      'Preceding items render as accessible RouterLink anchors.'
    ],
    snippet: `<ui-breadcrumb [items]="[{ label: 'Partners', link: '/partners' }, { label: 'Edit' }]" />`
  },
  {
    id: 'tooltip',
    selector: '[tooltip]',
    name: 'Tooltip Directive',
    category: 'Feedback',
    legacyEquivalent: 'Bootstrap Tooltip',
    summary: 'Cross-cutting directive attached to every ui-* primitive via hostDirectives.',
    behaviors: [
      'Opens after 300ms hover or immediately on keyboard focus; closes on Escape.',
      'Auto-flips via CDK Overlay and sets aria-describedby on the host/control.'
    ],
    snippet: `<ui-button variant="secondary" tooltip="Export filtered rows">Export</ui-button>`
  },
  {
    id: 'badge',
    selector: 'ui-badge',
    name: 'Badge / Pill',
    category: 'Feedback',
    legacyEquivalent: '.label-* / .badge',
    summary: 'Semantic status and tier pill badges (active, pending, danger, gold, silver, bronze, brand, neutral).',
    behaviors: [
      'Pairs high-contrast AA text and tinted backgrounds.',
      'Supports [tooltip] directly on the badge.'
    ],
    snippet: `<ui-badge tone="active">Active</ui-badge>`
  },
  {
    id: 'alert',
    selector: 'ui-alert',
    name: 'Alert Banner',
    category: 'Feedback',
    legacyEquivalent: '.alert-*',
    summary: 'Inline role="alert" banner for error, warning, success, and info messages with optional Retry action.',
    behaviors: [
      'Announces errors via role="alert" and renders optional action button.',
      'Used automatically by ui-table when error input is set.'
    ],
    snippet: `<ui-alert tone="error" message="Failed to load." actionLabel="Retry" (actionClicked)="reload()" />`
  },
  {
    id: 'stat-card',
    selector: 'ui-stat-card',
    name: 'Stat Card',
    category: 'Data',
    legacyEquivalent: 'Homer KPI widget',
    summary: 'KPI metric tile with tabular-nums value, optional trend/hint, and skeleton loading state.',
    behaviors: [
      'Uses tabular-nums to prevent layout shift when numbers update.',
      'Renders skeleton placeholder when loading="true".'
    ],
    snippet: `<ui-stat-card label="Active Partners" [value]="128" hint="+12 this month" />`
  },
  {
    id: 'empty-state',
    selector: 'ui-empty-state',
    name: 'Empty State',
    category: 'Feedback',
    legacyEquivalent: 'Zero-data placeholder',
    summary: 'Structured zero-data or filter-miss state with optional primary CTA.',
    behaviors: [
      'Projects optional CTA button into the action slot.',
      'Used automatically by ui-table when data is empty.'
    ],
    snippet: `<ui-empty-state title="No partners found" description="Create your first partner." />`
  },
  {
    id: 'drawer',
    selector: 'ui-drawer',
    name: 'Drawer',
    category: 'Layout',
    legacyEquivalent: 'Modal / Right Sidebar',
    summary: 'Accessible slide-over panel with backdrop, Escape dismissal, and sticky header/footer.',
    behaviors: [
      'Closes on Escape key or backdrop click and emits closed.',
      'Projects footer actions via [drawer-footer] attribute.'
    ],
    snippet: `@if (open()) {\n  <ui-drawer title="Details" (closed)="open.set(false)">...</ui-drawer>\n}`
  },
  {
    id: 'evolution-chart',
    selector: 'ui-evolution-chart',
    name: 'Evolution Chart',
    category: 'Data',
    legacyEquivalent: 'PainelDeLotes chart',
    summary: 'Pure SVG step-after time-series chart with subtle area fill, clickable series legend toggles, hover/focus readout, and day drill-down.',
    behaviors: [
      'Renders financially accurate step-after paths (horizontal hold until next event date, then vertical jump).',
      'Supports loading skeleton, empty state, and isolated error banner with retryClicked.',
      'Emits daySelected when clicking or activating an event day point via keyboard.'
    ],
    snippet: `<ui-evolution-chart\n  [points]="evolutionPoints()"\n  [loading]="loading()"\n  [error]="error()"\n  (daySelected)="inspectDay($event)"\n/>`
  },
  {
    id: 'progress',
    selector: 'ui-progress',
    name: 'Progress Bar',
    category: 'Feedback',
    legacyEquivalent: '.progress-bar',
    summary: 'Full-pill determinate or indeterminate progress indicator.',
    behaviors: [
      'Sets role="progressbar" with aria-valuenow/min/max in determinate mode.',
      'Supports primary, success, warning, and danger tones.'
    ],
    snippet: `<ui-progress [value]="65" tone="active" [showValue]="true" />`
  }
];
