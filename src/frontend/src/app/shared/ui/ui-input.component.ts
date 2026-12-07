import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiInputMask, applyInputMask } from '../utils/masks';
import { UiTooltipDirective } from './ui-tooltip.directive';

let nextInputId = 0;

@Component({
  selector: 'ui-input',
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
      useExisting: forwardRef(() => UiInputComponent),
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
      <input
        [id]="resolvedId()"
        [type]="mask() ? 'text' : type()"
        [value]="value()"
        [disabled]="isDisabled()"
        [placeholder]="placeholder()"
        [attr.min]="type() === 'number' ? min() ?? null : null"
        [attr.max]="type() === 'number' ? max() ?? null : null"
        [attr.step]="type() === 'number' ? step() ?? null : null"
        [attr.autocomplete]="autocomplete() || null"
        [attr.aria-label]="!label() ? ariaLabel() || placeholder() || null : null"
        [attr.aria-invalid]="hasErrors() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [class]="inputClasses()"
        (input)="onInput($event)"
        (blur)="onBlur()"
      />
      @if (hint()) {
        <p [id]="hintId()" class="mt-1 text-xs text-ink-muted">{{ hint() }}</p>
      }
      @for (err of errors(); track err) {
        <p [id]="errorId()" class="mt-1 text-xs text-status-danger">{{ err }}</p>
      }
    </div>
  `
})
export class UiInputComponent implements ControlValueAccessor {
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });
  private readonly fallbackId = `ui-input-${++nextInputId}`;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly type = input<'text' | 'email' | 'password' | 'search' | 'number'>('text');
  readonly min = input<number | undefined>(undefined);
  readonly max = input<number | undefined>(undefined);
  readonly step = input<number | undefined>(undefined);
  readonly mask = input<UiInputMask | null>(null);
  readonly placeholder = input('');
  readonly autocomplete = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly monospace = input(false);
  readonly errors = input<readonly string[]>([]);

  readonly value = signal('');
  readonly isDisabled = signal(false);

  readonly resolvedId = computed(() => this.id() || this.fallbackId);
  readonly hintId = computed(() => `${this.resolvedId()}-hint`);
  readonly errorId = computed(() => `${this.resolvedId()}-error`);
  readonly hasErrors = computed(() => this.errors().length > 0);

  readonly describedBy = computed(() => {
    const ids: string[] = [];
    if (this.hint()) ids.push(this.hintId());
    if (this.hasErrors()) ids.push(this.errorId());
    const tooltipId = this.tooltipDir?.ariaDescribedBy();
    if (tooltipId) ids.push(tooltipId);
    return ids.length ? ids.join(' ') : null;
  });

  readonly inputClasses = computed(() => {
    const margin = this.label() ? 'mt-1.5' : '';
    const font = this.monospace() ? 'font-mono' : '';
    const border = this.hasErrors()
      ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/20'
      : 'border-edge-strong focus:border-brand focus:ring-brand/20';

    return `${margin} block w-full rounded-control border bg-surface px-3 py-1.5 text-[13px] text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 disabled:opacity-50 disabled:bg-canvas-subtle disabled:pointer-events-none ${border} ${font}`.trim();
  });

  private onChange: (value: string | number) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: string | number | null | undefined): void {
    const activeMask = this.mask();
    if (activeMask) {
      this.value.set(applyInputMask(activeMask, value).display);
      return;
    }
    this.value.set(value === null || value === undefined ? '' : String(value));
  }

  registerOnChange(fn: (value: string | number) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  onInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const raw = inputEl.value;
    const activeMask = this.mask();
    if (activeMask) {
      const masked = applyInputMask(activeMask, raw);
      this.value.set(masked.display);
      inputEl.value = masked.display;
      this.onChange(masked.rawValue);
      return;
    }
    this.value.set(raw);
    this.onChange(this.type() === 'number' && raw !== '' ? Number(raw) : raw);
  }

  onBlur(): void {
    this.onTouched();
  }
}
