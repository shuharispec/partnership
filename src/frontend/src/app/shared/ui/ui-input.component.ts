import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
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
        <label [for]="resolvedId()" class="block text-sm font-medium text-ink">
          {{ label() }}
        </label>
      }
      <input
        [id]="resolvedId()"
        [type]="type()"
        [value]="value()"
        [disabled]="isDisabled()"
        [placeholder]="placeholder()"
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
  readonly type = input<'text' | 'email' | 'password' | 'search'>('text');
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

    return `${margin} block w-full rounded-lg border bg-surface px-3.5 py-2 text-sm text-ink shadow-sm placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 disabled:opacity-50 disabled:bg-canvas-subtle disabled:pointer-events-none ${border} ${font}`.trim();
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

  onInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value;
    this.value.set(next);
    this.onChange(next);
  }

  onBlur(): void {
    this.onTouched();
  }
}
