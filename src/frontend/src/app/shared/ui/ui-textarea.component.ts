import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiTooltipDirective } from './ui-tooltip.directive';

let nextTextareaId = 0;

@Component({
  selector: 'ui-textarea',
  standalone: true,
  imports: [CdkTextareaAutosize],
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
      useExisting: forwardRef(() => UiTextareaComponent),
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
      <textarea
        [id]="resolvedId()"
        [rows]="rows()"
        [value]="value()"
        [disabled]="isDisabled()"
        [placeholder]="placeholder()"
        [attr.maxlength]="maxLength() ?? null"
        [attr.aria-label]="!label() ? ariaLabel() || placeholder() || null : null"
        [attr.aria-invalid]="hasErrors() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [cdkTextareaAutosize]="autoResize()"
        [cdkAutosizeMinRows]="rows()"
        [class]="textareaClasses()"
        (input)="onInput($event)"
        (blur)="onBlur()"
      ></textarea>
      <div class="mt-1 flex items-center justify-between gap-2">
        <div class="min-w-0">
          @if (hint()) {
            <p [id]="hintId()" class="text-xs text-ink-muted">{{ hint() }}</p>
          }
          @for (err of errors(); track err) {
            <p [id]="errorId()" class="text-xs text-status-danger">{{ err }}</p>
          }
        </div>
        @if (maxLength()) {
          <span class="text-xs tabular-nums text-ink-muted shrink-0">
            {{ value().length }} / {{ maxLength() }}
          </span>
        }
      </div>
    </div>
  `
})
export class UiTextareaComponent implements ControlValueAccessor {
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });
  private readonly fallbackId = `ui-textarea-${++nextTextareaId}`;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input('');
  readonly rows = input(3);
  readonly autoResize = input(false);
  readonly maxLength = input<number | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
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

  readonly textareaClasses = computed(() => {
    const margin = this.label() ? 'mt-1.5' : '';
    const border = this.hasErrors()
      ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/20'
      : 'border-edge-strong focus:border-brand focus:ring-brand/20';
    return `${margin} block w-full rounded-control border bg-surface px-3 py-1.5 text-[13px] text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 disabled:opacity-50 disabled:bg-canvas-subtle disabled:pointer-events-none ${border}`.trim();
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
    const next = (event.target as HTMLTextAreaElement).value;
    this.value.set(next);
    this.onChange(next);
  }

  onBlur(): void {
    this.onTouched();
  }
}
