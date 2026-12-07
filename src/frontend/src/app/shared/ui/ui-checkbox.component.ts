import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiTooltipDirective } from './ui-tooltip.directive';

let nextCheckboxId = 0;

@Component({
  selector: 'ui-checkbox',
  standalone: true,
  hostDirectives: [
    {
      directive: UiTooltipDirective,
      inputs: ['tooltip', 'tooltipPosition']
    }
  ],
  host: {
    '[attr.id]': 'null',
    class: 'inline-block'
  },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiCheckboxComponent),
      multi: true
    }
  ],
  template: `
    <div>
      <label
        [for]="resolvedId()"
        class="inline-flex items-start gap-2.5 select-none"
        [class.cursor-pointer]="!effectiveDisabled()"
        [class.cursor-not-allowed]="effectiveDisabled()"
        [class.opacity-50]="effectiveDisabled()"
      >
        <input
          [id]="resolvedId()"
          type="checkbox"
          [checked]="checked()"
          [indeterminate]="indeterminate()"
          [disabled]="effectiveDisabled()"
          [attr.aria-label]="!label() ? ariaLabel() || null : null"
          [attr.aria-invalid]="hasErrors() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          class="mt-0.5 h-4 w-4 rounded-[2px] border-edge-strong text-brand accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1 disabled:pointer-events-none"
          (change)="onToggle($event)"
          (blur)="onBlur()"
        />
        @if (label()) {
          <span class="text-[13px] font-medium text-ink leading-snug">{{ label() }}</span>
        }
      </label>
      @if (hint()) {
        <p [id]="hintId()" class="mt-1 pl-6 text-xs text-ink-muted">{{ hint() }}</p>
      }
      @for (err of errors(); track err) {
        <p [id]="errorId()" class="mt-1 pl-6 text-xs text-status-danger">{{ err }}</p>
      }
    </div>
  `
})
export class UiCheckboxComponent implements ControlValueAccessor {
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });
  private readonly fallbackId = `ui-checkbox-${++nextCheckboxId}`;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly indeterminate = input(false);
  readonly disabled = input(false);
  readonly errors = input<readonly string[]>([]);

  readonly checked = signal(false);
  private readonly cvaDisabled = signal(false);

  readonly resolvedId = computed(() => this.id() || this.fallbackId);
  readonly hintId = computed(() => `${this.resolvedId()}-hint`);
  readonly errorId = computed(() => `${this.resolvedId()}-error`);
  readonly hasErrors = computed(() => this.errors().length > 0);
  readonly effectiveDisabled = computed(() => this.disabled() || this.cvaDisabled());

  readonly describedBy = computed(() => {
    const ids: string[] = [];
    if (this.hint()) ids.push(this.hintId());
    if (this.hasErrors()) ids.push(this.errorId());
    const tooltipId = this.tooltipDir?.ariaDescribedBy();
    if (tooltipId) ids.push(tooltipId);
    return ids.length ? ids.join(' ') : null;
  });

  private onChange: (value: boolean) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: boolean | null | undefined): void {
    this.checked.set(Boolean(value));
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  onToggle(event: Event): void {
    const next = (event.target as HTMLInputElement).checked;
    this.checked.set(next);
    this.onChange(next);
  }

  onBlur(): void {
    this.onTouched();
  }
}
