import { Component, computed, input } from '@angular/core';

export type UiProgressTone = 'brand' | 'active' | 'pending' | 'danger';
export type UiProgressSize = 'sm' | 'md';

@Component({
  selector: 'ui-progress',
  standalone: true,
  template: `
    <div class="w-full">
      @if (label() || showValue()) {
        <div class="mb-1 flex items-center justify-between text-xs font-medium text-ink-secondary">
          <span>{{ label() }}</span>
          @if (showValue() && value() !== null) {
            <span class="tabular-nums">{{ percent() }}%</span>
          }
        </div>
      }
      <div
        role="progressbar"
        [attr.aria-label]="label() || 'Progress'"
        [attr.aria-valuemin]="0"
        [attr.aria-valuemax]="max()"
        [attr.aria-valuenow]="value() !== null ? value() : null"
        class="w-full overflow-hidden rounded-full bg-canvas-subtle"
        [class.h-1.5]="size() === 'sm'"
        [class.h-2.5]="size() === 'md'"
      >
        @if (value() === null) {
          <div
            [class]="barClasses()"
            class="h-full w-1/3 rounded-full animate-pulse motion-reduce:animate-none"
          ></div>
        } @else {
          <div
            [class]="barClasses()"
            class="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
            [style.width.%]="percent()"
          ></div>
        }
      </div>
    </div>
  `
})
export class UiProgressComponent {
  readonly value = input<number | null>(null);
  readonly max = input(100);
  readonly label = input<string | undefined>(undefined);
  readonly showValue = input(false);
  readonly tone = input<UiProgressTone>('brand');
  readonly size = input<UiProgressSize>('md');

  readonly percent = computed(() => {
    const val = this.value();
    if (val === null) return 0;
    const max = Math.max(1, this.max());
    return Math.min(100, Math.max(0, Math.round((val / max) * 100)));
  });

  readonly barClasses = computed(() => {
    const tones: Record<UiProgressTone, string> = {
      brand: 'bg-brand',
      active: 'bg-status-active',
      pending: 'bg-status-pending',
      danger: 'bg-status-danger'
    };
    return tones[this.tone()];
  });
}
