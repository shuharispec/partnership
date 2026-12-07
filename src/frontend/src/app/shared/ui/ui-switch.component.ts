import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiTooltipDirective } from './ui-tooltip.directive';

export type UiSwitchSize = 'sm' | 'md';

let nextSwitchId = 0;

@Component({
  selector: 'ui-switch',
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
      useExisting: forwardRef(() => UiSwitchComponent),
      multi: true
    }
  ],
  template: `
    <div>
      <div class="inline-flex items-center gap-3">
        <button
          [id]="resolvedId()"
          type="button"
          role="switch"
          [attr.aria-checked]="checked()"
          [attr.aria-label]="!label() ? ariaLabel() || null : null"
          [attr.aria-labelledby]="label() ? labelId() : null"
          [attr.aria-invalid]="hasErrors() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          [disabled]="effectiveDisabled()"
          [class]="trackClasses()"
          (click)="toggle()"
          (blur)="onBlur()"
        >
          <span [class]="thumbClasses()" aria-hidden="true"></span>
        </button>
        @if (label()) {
          <label
            [id]="labelId()"
            [for]="resolvedId()"
            class="text-[13px] font-medium text-ink select-none"
            [class.cursor-pointer]="!effectiveDisabled()"
            [class.opacity-50]="effectiveDisabled()"
          >
            {{ label() }}
          </label>
        }
      </div>
      @if (hint()) {
        <p [id]="hintId()" class="mt-1 text-xs text-ink-muted">{{ hint() }}</p>
      }
      @for (err of errors(); track err) {
        <p [id]="errorId()" class="mt-1 text-xs text-status-danger">{{ err }}</p>
      }
    </div>
  `
})
export class UiSwitchComponent implements ControlValueAccessor {
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });
  private readonly fallbackId = `ui-switch-${++nextSwitchId}`;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly size = input<UiSwitchSize>('md');
  readonly disabled = input(false);
  readonly errors = input<readonly string[]>([]);

  readonly checked = signal(false);
  private readonly cvaDisabled = signal(false);

  readonly resolvedId = computed(() => this.id() || this.fallbackId);
  readonly labelId = computed(() => `${this.resolvedId()}-label`);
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

  readonly trackClasses = computed(() => {
    const size = this.size() === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
    const bg = this.checked() ? 'bg-brand' : 'bg-edge-strong';
    return `relative inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none ${size} ${bg}`;
  });

  readonly thumbClasses = computed(() => {
    const isSm = this.size() === 'sm';
    const dim = isSm ? 'h-4 w-4' : 'h-5 w-5';
    const translate = this.checked()
      ? isSm
        ? 'translate-x-4'
        : 'translate-x-5'
      : 'translate-x-0';
    return `inline-block rounded-full bg-surface shadow-sm transition-transform ${dim} ${translate}`;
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

  toggle(): void {
    if (this.effectiveDisabled()) {
      return;
    }
    const next = !this.checked();
    this.checked.set(next);
    this.onChange(next);
  }

  onBlur(): void {
    this.onTouched();
  }
}
