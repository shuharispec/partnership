import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiTooltipDirective } from './ui-tooltip.directive';

export interface UiSelectOption {
  label: string;
  value: string;
}

let nextSelectId = 0;

@Component({
  selector: 'ui-select',
  standalone: true,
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
      useExisting: forwardRef(() => UiSelectComponent),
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
      <select
        [id]="resolvedId()"
        [value]="value()"
        [disabled]="isDisabled()"
        [attr.aria-label]="!label() ? ariaLabel() || null : null"
        [attr.aria-invalid]="hasErrors() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [class]="selectClasses()"
        (change)="onSelectChange($event)"
        (blur)="onBlur()"
      >
        @if (emptyOptionLabel()) {
          <option value="">{{ emptyOptionLabel() }}</option>
        }
        @for (opt of normalizedOptions(); track opt.value) {
          <option [value]="opt.value" [selected]="opt.value === value()">{{ opt.label }}</option>
        }
      </select>
      @for (err of errors(); track err) {
        <p class="mt-1 text-xs text-status-danger">{{ err }}</p>
      }
    </div>
  `
})
export class UiSelectComponent implements ControlValueAccessor {
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });
  private readonly fallbackId = `ui-select-${++nextSelectId}`;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly options = input<readonly (string | UiSelectOption)[]>([]);
  readonly emptyOptionLabel = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly errors = input<readonly string[]>([]);

  readonly value = signal('');
  readonly isDisabled = signal(false);

  readonly resolvedId = computed(() => this.id() || this.fallbackId);
  readonly hasErrors = computed(() => this.errors().length > 0);
  readonly describedBy = computed(() => this.tooltipDir?.ariaDescribedBy() ?? null);

  readonly normalizedOptions = computed<UiSelectOption[]>(() =>
    this.options().map((opt) => (typeof opt === 'string' ? { label: opt, value: opt } : opt))
  );

  readonly selectClasses = computed(() => {
    const margin = this.label() ? 'mt-1.5' : '';
    const border = this.hasErrors()
      ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/20'
      : 'border-edge-strong focus:border-brand focus:ring-brand/20';

    return `${margin} block w-full rounded-control border bg-surface px-3 py-1.5 text-[13px] text-ink focus:outline-none focus:ring-2 disabled:opacity-50 disabled:bg-canvas-subtle disabled:pointer-events-none ${border}`.trim();
  });

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: string | null | undefined): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  onSelectChange(event: Event): void {
    const next = (event.target as HTMLSelectElement).value;
    this.value.set(next);
    this.onChange(next);
  }

  onBlur(): void {
    this.onTouched();
  }
}
