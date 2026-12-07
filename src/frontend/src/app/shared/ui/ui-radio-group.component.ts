import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiTooltipDirective } from './ui-tooltip.directive';

export interface UiRadioOption<T = string> {
  label: string;
  value: T;
  description?: string;
  disabled?: boolean;
}

export type UiRadioOrientation = 'vertical' | 'horizontal';
export type UiRadioVariant = 'default' | 'card';

let nextRadioGroupId = 0;

@Component({
  selector: 'ui-radio-group',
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
      useExisting: forwardRef(() => UiRadioGroupComponent),
      multi: true
    }
  ],
  template: `
    <div>
      @if (label()) {
        <p [id]="labelId()" class="text-[13px] font-semibold text-ink mb-2">{{ label() }}</p>
      }

      <div
        role="radiogroup"
        [attr.aria-labelledby]="label() ? labelId() : null"
        [attr.aria-invalid]="hasErrors() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [class]="groupClasses()"
      >
        @for (opt of options(); track opt.value; let i = $index) {
          <button
            type="button"
            role="radio"
            [attr.aria-checked]="value() === opt.value"
            [disabled]="effectiveDisabled() || opt.disabled"
            [tabindex]="tabIndexFor(i, opt)"
            [class]="optionClasses(opt)"
            (click)="select(opt)"
            (keydown)="onKeyDown($event, i)"
            (blur)="onBlur()"
          >
            <span
              class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
              [class.border-brand]="value() === opt.value"
              [class.border-edge-strong]="value() !== opt.value"
              aria-hidden="true"
            >
              @if (value() === opt.value) {
                <span class="h-2 w-2 rounded-full bg-brand"></span>
              }
            </span>
            <span class="text-left min-w-0">
              <span class="block text-[13px] font-medium text-ink">{{ opt.label }}</span>
              @if (opt.description) {
                <span class="block text-xs text-ink-muted">{{ opt.description }}</span>
              }
            </span>
          </button>
        }
      </div>

      @for (err of errors(); track err) {
        <p [id]="errorId()" class="mt-1 text-xs text-status-danger">{{ err }}</p>
      }
    </div>
  `
})
export class UiRadioGroupComponent<T = string> implements ControlValueAccessor {
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });
  private readonly uid = ++nextRadioGroupId;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly options = input.required<readonly UiRadioOption<T>[]>();
  readonly orientation = input<UiRadioOrientation>('vertical');
  readonly variant = input<UiRadioVariant>('default');
  readonly disabled = input(false);
  readonly errors = input<readonly string[]>([]);

  readonly value = signal<T | null>(null);
  private readonly cvaDisabled = signal(false);

  readonly resolvedId = computed(() => this.id() || `ui-radio-group-${this.uid}`);
  readonly labelId = computed(() => `${this.resolvedId()}-label`);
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

  readonly groupClasses = computed(() =>
    this.orientation() === 'horizontal' ? 'flex flex-wrap gap-3' : 'flex flex-col gap-2'
  );

  private onChange: (value: T) => void = () => {};
  private onTouched: () => void = () => {};

  tabIndexFor(index: number, opt: UiRadioOption<T>): number {
    if (this.effectiveDisabled() || opt.disabled) return -1;
    const currentIdx = this.options().findIndex((o) => o.value === this.value());
    if (currentIdx >= 0) {
      return index === currentIdx ? 0 : -1;
    }
    const firstEnabled = this.options().findIndex((o) => !o.disabled);
    return index === firstEnabled ? 0 : -1;
  }

  optionClasses(opt: UiRadioOption<T>): string {
    const selected = this.value() === opt.value;
    const base =
      'inline-flex items-start gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50 disabled:cursor-not-allowed';
    if (this.variant() === 'card') {
      const border = selected ? 'border-brand bg-brand-soft/60' : 'border-edge bg-surface hover:bg-canvas-subtle';
      return `${base} rounded-hpanel border p-3.5 transition-colors ${border}`;
    }
    return `${base} rounded-control py-1`;
  }

  select(opt: UiRadioOption<T>): void {
    if (this.effectiveDisabled() || opt.disabled) return;
    this.value.set(opt.value);
    this.onChange(opt.value);
  }

  onKeyDown(event: KeyboardEvent, currentIndex: number): void {
    const opts = this.options();
    if (!['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(event.key)) {
      return;
    }
    event.preventDefault();
    const delta = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
    for (let step = 1; step <= opts.length; step++) {
      const idx = (currentIndex + delta * step + opts.length) % opts.length;
      const candidate = opts[idx];
      if (candidate && !candidate.disabled) {
        this.select(candidate);
        break;
      }
    }
  }

  onBlur(): void {
    this.onTouched();
  }

  writeValue(value: T | null | undefined): void {
    this.value.set(value ?? null);
  }

  registerOnChange(fn: (value: T) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }
}
