import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslocoLocaleService } from '@jsverse/transloco-locale';
import { UiTooltipDirective } from '../ui-tooltip.directive';
import {
  UiDatePreset,
  UiDateRange,
  buildCalendarGrid,
  formatIsoToBr,
  parseBrToIso
} from './ui-datepicker.util';

export type UiDatepickerMode = 'single' | 'range';
export { type UiDatePreset, type UiDateRange } from './ui-datepicker.util';

let nextDatepickerId = 0;

const CALENDAR_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 }
];

@Component({
  selector: 'ui-datepicker',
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
      useExisting: forwardRef(() => UiDatepickerComponent),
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

      <div cdkOverlayOrigin #trigger="cdkOverlayOrigin" class="relative">
        <input
          [id]="resolvedId()"
          type="text"
          [value]="displayText()"
          [readonly]="mode() === 'range'"
          [disabled]="effectiveDisabled()"
          [placeholder]="mode() === 'range' ? 'dd/mm/aaaa – dd/mm/aaaa' : 'dd/mm/aaaa'"
          [attr.aria-label]="!label() ? ariaLabel() || 'Date picker' : null"
          [attr.aria-invalid]="hasErrors() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          [class]="inputClasses()"
          (focus)="open()"
          (blur)="onInputBlur($event)"
          (keydown.escape)="close()"
        />
        @if (clearable() && hasValue() && !effectiveDisabled()) {
          <button
            type="button"
            aria-label="Clear date"
            class="absolute right-8 top-1/2 -translate-y-1/2 text-xs text-ink-muted hover:text-ink px-1"
            (click)="clear($event)"
          >
            ✕
          </button>
        }
        <button
          type="button"
          aria-label="Toggle calendar"
          [disabled]="effectiveDisabled()"
          class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-ink-muted hover:text-ink"
          (click)="toggle()"
        >
          📅
        </button>
      </div>

      @for (err of errors(); track err) {
        <p [id]="errorId()" class="mt-1 text-xs text-status-danger">{{ err }}</p>
      }

      <ng-template
        cdkConnectedOverlay
        [cdkConnectedOverlayOrigin]="trigger"
        [cdkConnectedOverlayOpen]="isOpen()"
        [cdkConnectedOverlayPositions]="positions"
        (backdropClick)="close()"
        (detach)="close()"
      >
        <div
          role="dialog"
          aria-label="Calendar"
          class="w-72 rounded-popover border border-edge bg-surface p-3 shadow-xl space-y-3"
          (keydown.escape)="close()"
        >
          <div class="flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              class="rounded-md px-2 py-1 text-xs font-semibold text-ink-secondary hover:bg-canvas-subtle"
              (click)="shiftMonth(-1)"
            >
              ‹
            </button>
            <span class="text-[13px] font-semibold text-ink capitalize">{{ monthLabel() }}</span>
            <button
              type="button"
              aria-label="Next month"
              class="rounded-md px-2 py-1 text-xs font-semibold text-ink-secondary hover:bg-canvas-subtle"
              (click)="shiftMonth(1)"
            >
              ›
            </button>
          </div>

          <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-ink-muted">
            <span>D</span><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span>
          </div>

          <div role="grid" class="grid grid-cols-7 gap-1">
            @for (iso of calendarCells(); track $index) {
              @if (iso === null) {
                <span></span>
              } @else {
                <button
                  type="button"
                  [disabled]="isOutOfBounds(iso)"
                  [class]="dayClasses(iso)"
                  (click)="selectIso(iso)"
                >
                  {{ iso.slice(8, 10) }}
                </button>
              }
            }
          </div>

          @if (mode() === 'range' && presets().length > 0) {
            <div class="border-t border-edge pt-2 flex flex-wrap gap-1.5">
              @for (preset of presets(); track preset.label) {
                <button
                  type="button"
                  class="rounded-md border border-edge bg-canvas px-2 py-1 text-xs font-medium text-ink-secondary hover:bg-canvas-subtle"
                  (click)="applyPreset(preset)"
                >
                  {{ preset.label }}
                </button>
              }
            </div>
          }
        </div>
      </ng-template>
    </div>
  `
})
export class UiDatepickerComponent implements ControlValueAccessor {
  private readonly localeService = inject(TranslocoLocaleService);
  private readonly tooltipDir = inject(UiTooltipDirective, { self: true, optional: true });
  private readonly fallbackId = `ui-datepicker-${++nextDatepickerId}`;
  readonly positions = CALENDAR_POSITIONS;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly mode = input<UiDatepickerMode>('single');
  readonly min = input<string | undefined>(undefined);
  readonly max = input<string | undefined>(undefined);
  readonly presets = input<readonly UiDatePreset[]>([]);
  readonly clearable = input(true);
  readonly disabled = input(false);
  readonly errors = input<readonly string[]>([]);

  readonly isOpen = signal(false);
  readonly viewYear = signal(new Date().getFullYear());
  readonly viewMonth = signal(new Date().getMonth());
  readonly singleValue = signal<string | null>(null);
  readonly rangeValue = signal<UiDateRange>({ start: null, end: null });
  private readonly cvaDisabled = signal(false);

  readonly resolvedId = computed(() => this.id() || this.fallbackId);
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

  readonly hasValue = computed(() =>
    this.mode() === 'single'
      ? this.singleValue() !== null
      : this.rangeValue().start !== null || this.rangeValue().end !== null
  );

  readonly displayText = computed(() => {
    if (this.mode() === 'single') {
      return formatIsoToBr(this.singleValue());
    }
    const { start, end } = this.rangeValue();
    if (!start && !end) return '';
    return `${formatIsoToBr(start)} – ${formatIsoToBr(end)}`;
  });

  readonly monthLabel = computed(() =>
    this.localeService.localizeDate(new Date(this.viewYear(), this.viewMonth(), 1), undefined, {
      month: 'long',
      year: 'numeric'
    })
  );

  readonly calendarCells = computed(() => buildCalendarGrid(this.viewYear(), this.viewMonth()));

  readonly inputClasses = computed(() => {
    const margin = this.label() ? 'mt-1.5' : '';
    const border = this.hasErrors()
      ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/20'
      : 'border-edge-strong focus:border-brand focus:ring-brand/20';
    return `${margin} block w-full rounded-control border bg-surface pl-3 pr-14 py-1.5 text-[13px] text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 disabled:opacity-50 disabled:bg-canvas-subtle ${border}`.trim();
  });

  private onChange: (value: string | null | UiDateRange) => void = () => {};
  private onTouched: () => void = () => {};

  open(): void {
    if (!this.effectiveDisabled()) {
      this.isOpen.set(true);
    }
  }

  toggle(): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  close(): void {
    this.isOpen.set(false);
    this.onTouched();
  }

  shiftMonth(delta: number): void {
    const next = new Date(this.viewYear(), this.viewMonth() + delta, 1);
    this.viewYear.set(next.getFullYear());
    this.viewMonth.set(next.getMonth());
  }

  isOutOfBounds(iso: string): boolean {
    const min = this.min();
    const max = this.max();
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  }

  dayClasses(iso: string): string {
    const isSelected =
      this.mode() === 'single'
        ? this.singleValue() === iso
        : this.rangeValue().start === iso || this.rangeValue().end === iso;
    const inRange =
      this.mode() === 'range' &&
      this.rangeValue().start !== null &&
      this.rangeValue().end !== null &&
      iso > this.rangeValue().start! &&
      iso < this.rangeValue().end!;

    const base =
      'h-8 w-8 mx-auto rounded-control text-xs tabular-nums transition-colors disabled:opacity-30 disabled:cursor-not-allowed';
    if (isSelected) return `${base} bg-brand text-surface font-semibold`;
    if (inRange) return `${base} bg-brand-soft text-brand`;
    return `${base} text-ink hover:bg-canvas-subtle`;
  }

  selectIso(iso: string): void {
    if (this.isOutOfBounds(iso)) return;
    if (this.mode() === 'single') {
      this.singleValue.set(iso);
      this.onChange(iso);
      this.close();
      return;
    }

    const current = this.rangeValue();
    if (!current.start || (current.start && current.end)) {
      const next: UiDateRange = { start: iso, end: null };
      this.rangeValue.set(next);
      this.onChange(next);
    } else {
      const next: UiDateRange =
        iso < current.start ? { start: iso, end: current.start } : { start: current.start, end: iso };
      this.rangeValue.set(next);
      this.onChange(next);
      this.close();
    }
  }

  applyPreset(preset: UiDatePreset): void {
    this.rangeValue.set(preset.range);
    this.onChange(preset.range);
    this.close();
  }

  onInputBlur(event: FocusEvent): void {
    if (this.mode() === 'single') {
      const raw = (event.target as HTMLInputElement).value;
      if (!raw.trim()) {
        this.singleValue.set(null);
        this.onChange(null);
      } else {
        const parsed = parseBrToIso(raw);
        if (parsed && !this.isOutOfBounds(parsed)) {
          this.singleValue.set(parsed);
          this.onChange(parsed);
        }
      }
    }
    this.onTouched();
  }

  clear(event: MouseEvent): void {
    event.stopPropagation();
    if (this.mode() === 'single') {
      this.singleValue.set(null);
      this.onChange(null);
    } else {
      const empty: UiDateRange = { start: null, end: null };
      this.rangeValue.set(empty);
      this.onChange(empty);
    }
  }

  writeValue(value: string | null | UiDateRange | undefined): void {
    if (this.mode() === 'single') {
      this.singleValue.set(typeof value === 'string' ? value : null);
    } else if (value && typeof value === 'object') {
      this.rangeValue.set({ start: value.start ?? null, end: value.end ?? null });
    } else {
      this.rangeValue.set({ start: null, end: null });
    }
  }

  registerOnChange(fn: (value: string | null | UiDateRange) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }
}
