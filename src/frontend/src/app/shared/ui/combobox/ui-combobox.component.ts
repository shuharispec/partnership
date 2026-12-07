import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import {
  Component,
  OnDestroy,
  computed,
  forwardRef,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiTooltipDirective } from '../ui-tooltip.directive';

export interface UiComboboxOption<T = string> {
  label: string;
  value: T;
  description?: string;
  disabled?: boolean;
}

let nextComboboxId = 0;

const DROPDOWN_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 }
];

@Component({
  selector: 'ui-combobox',
  standalone: true,
  imports: [CdkConnectedOverlay, CdkOverlayOrigin],
  hostDirectives: [
    {
      directive: UiTooltipDirective,
      inputs: ['tooltip', 'tooltipPosition']
    }
  ],
  host: {
    '[attr.id]': 'null'
  },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiComboboxComponent),
      multi: true
    }
  ],
  template: `
    <div class="w-full">
      @if (label()) {
        <label [for]="resolvedId()" class="block text-[13px] font-semibold text-ink">
          {{ label() }}
        </label>
      }

      <div
        cdkOverlayOrigin
        #trigger="cdkOverlayOrigin"
        [class]="containerClasses()"
        (click)="open()"
      >
        @if (multiple() && selectedOptions().length > 0) {
          <div class="flex flex-wrap items-center gap-1.5 mr-1">
            @for (opt of visibleChips(); track opt.value) {
              <span
                class="inline-flex items-center gap-1 rounded-control bg-brand-soft border border-brand-border px-2 py-0.5 text-xs font-medium text-brand"
              >
                {{ opt.label }}
                @if (!effectiveDisabled()) {
                  <button
                    type="button"
                    [attr.aria-label]="'Remove ' + opt.label"
                    class="hover:text-brand-hover focus-visible:outline-none"
                    (click)="removeOption(opt, $event)"
                  >
                    ✕
                  </button>
                }
              </span>
            }
            @if (overflowCount() > 0) {
              <span class="text-xs font-semibold text-ink-muted">+{{ overflowCount() }}</span>
            }
          </div>
        }

        <input
          [id]="resolvedId()"
          type="text"
          role="combobox"
          [attr.aria-expanded]="isOpen()"
          aria-autocomplete="list"
          [attr.aria-controls]="listboxId()"
          [attr.aria-activedescendant]="activeOptionId()"
          [attr.aria-label]="!label() ? ariaLabel() || placeholder() || 'Combobox' : null"
          [attr.aria-invalid]="hasErrors() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          [readonly]="!searchable()"
          [disabled]="effectiveDisabled()"
          [value]="displayInput()"
          [placeholder]="selectedOptions().length === 0 ? placeholder() : ''"
          class="flex-1 min-w-[6rem] bg-transparent text-[13px] text-ink placeholder:text-ink-muted/70 focus:outline-none disabled:cursor-not-allowed"
          (focus)="open()"
          (input)="onQueryInput($event)"
          (keydown)="onKeyDown($event)"
        />

        @if (clearable() && hasSelection() && !effectiveDisabled()) {
          <button
            type="button"
            aria-label="Clear selection"
            class="text-xs text-ink-muted hover:text-ink px-1 focus-visible:outline-none"
            (click)="clearAll($event)"
          >
            ✕
          </button>
        }
        <span class="text-xs text-ink-muted select-none pl-1" aria-hidden="true">▾</span>
      </div>

      @for (err of errors(); track err) {
        <p [id]="errorId()" class="mt-1 text-xs text-status-danger">{{ err }}</p>
      }

      <ng-template
        cdkConnectedOverlay
        [cdkConnectedOverlayOrigin]="trigger"
        [cdkConnectedOverlayOpen]="isOpen()"
        [cdkConnectedOverlayPositions]="positions"
        [cdkConnectedOverlayMatchWidth]="true"
        (backdropClick)="close()"
        (detach)="close()"
      >
        <div
          [id]="listboxId()"
          role="listbox"
          [attr.aria-multiselectable]="multiple() ? 'true' : null"
          class="w-full max-h-60 overflow-auto rounded-popover border border-edge bg-surface py-1 shadow-xl"
        >
          @if (loading()) {
            <div class="px-3.5 py-3 text-xs text-ink-muted">Loading options…</div>
          } @else if (query().trim().length < minSearchLength()) {
            <div class="px-3.5 py-3 text-xs text-ink-muted">
              Type at least {{ minSearchLength() }} characters to search.
            </div>
          } @else if (filteredOptions().length === 0) {
            <div class="px-3.5 py-3 text-xs text-ink-muted">{{ noResultsLabel() }}</div>
          } @else {
            @for (opt of filteredOptions(); track opt.value; let i = $index) {
              <button
                type="button"
                role="option"
                [id]="optionId(i)"
                [attr.aria-selected]="isSelected(opt)"
                [disabled]="opt.disabled"
                class="w-full px-3.5 py-2 text-left text-[13px] flex items-center justify-between gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                [class.bg-brand-soft]="i === activeIndex()"
                [class.text-brand]="isSelected(opt)"
                [class.font-semibold]="isSelected(opt)"
                (mousedown)="$event.preventDefault()"
                (click)="selectOption(opt)"
              >
                <div class="min-w-0">
                  <p class="truncate">{{ opt.label }}</p>
                  @if (opt.description) {
                    <p class="text-xs text-ink-muted truncate">{{ opt.description }}</p>
                  }
                </div>
                @if (isSelected(opt)) {
                  <span class="text-xs font-bold" aria-hidden="true">✓</span>
                }
              </button>
            }
          }
        </div>
      </ng-template>
    </div>
  `
})
export class UiComboboxComponent<T = string> implements ControlValueAccessor, OnDestroy {
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });
  private readonly fallbackId = `ui-combobox-${++nextComboboxId}`;
  readonly positions = DROPDOWN_POSITIONS;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly placeholder = input('Select an option…');
  readonly options = input<readonly UiComboboxOption<T>[]>([]);
  readonly multiple = input(false);
  readonly searchable = input(true);
  readonly clearable = input(true);
  readonly loading = input(false);
  readonly minSearchLength = input(0);
  readonly noResultsLabel = input('No matching results.');
  readonly maxSelectedChips = input(3);
  readonly disabled = input(false);
  readonly errors = input<readonly string[]>([]);

  readonly searchChange = output<string>();

  readonly isOpen = signal(false);
  readonly query = signal('');
  readonly activeIndex = signal(0);
  readonly singleValue = signal<T | null>(null);
  readonly multiValues = signal<readonly T[]>([]);
  private readonly cvaDisabled = signal(false);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly resolvedId = computed(() => this.id() || this.fallbackId);
  readonly listboxId = computed(() => `${this.resolvedId()}-listbox`);
  readonly errorId = computed(() => `${this.resolvedId()}-error`);
  readonly hasErrors = computed(() => this.errors().length > 0);
  readonly effectiveDisabled = computed(() => this.disabled() || this.cvaDisabled());

  readonly describedBy = computed(() => {
    const ids: string[] = [];
    if (this.hasErrors()) ids.push(this.errorId());
    const tooltipId = this.tooltipDir?.ariaDescribedBy();
    if (tooltipId) ids.push(tooltipId);
    return ids.length ? ids.join(' ') : null;
  });

  readonly selectedOptions = computed(() => {
    const opts = this.options();
    if (this.multiple()) {
      const set = new Set(this.multiValues());
      return opts.filter((o) => set.has(o.value));
    }
    const val = this.singleValue();
    return val === null ? [] : opts.filter((o) => o.value === val);
  });

  readonly visibleChips = computed(() =>
    this.selectedOptions().slice(0, this.maxSelectedChips())
  );

  readonly overflowCount = computed(() =>
    Math.max(0, this.selectedOptions().length - this.maxSelectedChips())
  );

  readonly hasSelection = computed(() => this.selectedOptions().length > 0);

  readonly displayInput = computed(() => {
    if (this.isOpen() && this.searchable()) {
      return this.query();
    }
    if (!this.multiple()) {
      return this.selectedOptions()[0]?.label ?? '';
    }
    return this.query();
  });

  readonly filteredOptions = computed(() => {
    const q = this.query().trim().toLowerCase();
    const opts = this.options();
    if (!q || !this.searchable()) {
      return opts;
    }
    return opts.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.description?.toLowerCase().includes(q) ?? false)
    );
  });

  readonly activeOptionId = computed(() => {
    if (!this.isOpen() || this.filteredOptions().length === 0) {
      return null;
    }
    return this.optionId(this.activeIndex());
  });

  readonly containerClasses = computed(() => {
    const margin = this.label() ? 'mt-1.5' : '';
    const border = this.hasErrors()
      ? 'border-status-danger focus-within:border-status-danger focus-within:ring-status-danger/20'
      : 'border-edge-strong focus-within:border-brand focus-within:ring-brand/20';
    const disabledClass = this.effectiveDisabled() ? 'opacity-50 bg-canvas-subtle' : 'bg-surface';
    return `${margin} flex flex-wrap items-center gap-1.5 w-full rounded-control border px-3 py-1.5 text-[13px] focus-within:ring-2 ${border} ${disabledClass}`.trim();
  });

  private onChange: (value: T | null | readonly T[]) => void = () => {};
  private onTouched: () => void = () => {};

  optionId(index: number): string {
    return `${this.resolvedId()}-opt-${index}`;
  }

  isSelected(opt: UiComboboxOption<T>): boolean {
    if (this.multiple()) {
      return this.multiValues().includes(opt.value);
    }
    return this.singleValue() === opt.value;
  }

  open(): void {
    if (this.effectiveDisabled()) {
      return;
    }
    this.isOpen.set(true);
    this.activeIndex.set(0);
  }

  close(): void {
    if (!this.isOpen()) {
      return;
    }
    this.isOpen.set(false);
    this.query.set('');
    this.onTouched();
  }

  onQueryInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value;
    this.query.set(next);
    this.activeIndex.set(0);
    if (!this.isOpen()) {
      this.isOpen.set(true);
    }
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
    }
    this.searchTimer = setTimeout(() => {
      this.searchChange.emit(next);
    }, 250);
  }

  onKeyDown(event: KeyboardEvent): void {
    const opts = this.filteredOptions();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.open();
      } else if (opts.length > 0) {
        this.activeIndex.update((i) => (i + 1) % opts.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (this.isOpen() && opts.length > 0) {
        this.activeIndex.update((i) => (i - 1 + opts.length) % opts.length);
      }
    } else if (event.key === 'Enter' && this.isOpen() && opts.length > 0) {
      event.preventDefault();
      const current = opts[this.activeIndex()];
      if (current && !current.disabled) {
        this.selectOption(current);
      }
    } else if (event.key === 'Escape') {
      this.close();
    }
  }

  selectOption(opt: UiComboboxOption<T>): void {
    if (opt.disabled) {
      return;
    }
    if (this.multiple()) {
      const current = this.multiValues();
      const exists = current.includes(opt.value);
      const next = exists ? current.filter((v) => v !== opt.value) : [...current, opt.value];
      this.multiValues.set(next);
      this.onChange(next);
    } else {
      this.singleValue.set(opt.value);
      this.onChange(opt.value);
      this.close();
    }
  }

  removeOption(opt: UiComboboxOption<T>, event: MouseEvent): void {
    event.stopPropagation();
    const next = this.multiValues().filter((v) => v !== opt.value);
    this.multiValues.set(next);
    this.onChange(next);
  }

  clearAll(event: MouseEvent): void {
    event.stopPropagation();
    if (this.multiple()) {
      this.multiValues.set([]);
      this.onChange([]);
    } else {
      this.singleValue.set(null);
      this.onChange(null);
    }
    this.query.set('');
  }

  writeValue(value: T | null | readonly T[] | undefined): void {
    if (this.multiple()) {
      this.multiValues.set(Array.isArray(value) ? [...value] : []);
    } else {
      this.singleValue.set((value as T | null | undefined) ?? null);
    }
  }

  registerOnChange(fn: (value: T | null | readonly T[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  ngOnDestroy(): void {
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
    }
  }
}
