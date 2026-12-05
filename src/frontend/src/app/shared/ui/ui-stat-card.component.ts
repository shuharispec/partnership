import { Component, computed, input } from '@angular/core';
import { UiTooltipDirective } from './ui-tooltip.directive';

export type UiStatTone = 'default' | 'active' | 'pending' | 'brand' | 'danger';

@Component({
  selector: 'ui-stat-card',
  standalone: true,
  hostDirectives: [
    {
      directive: UiTooltipDirective,
      inputs: ['tooltip', 'tooltipPosition']
    }
  ],
  template: `
    <div class="rounded-xl bg-surface border border-edge p-4 shadow-sm">
      <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ label() }}</p>
      @if (loading()) {
        <div class="mt-2 h-8 w-16 animate-pulse rounded bg-canvas-subtle" aria-hidden="true"></div>
      } @else {
        <p [class]="valueClasses()">{{ value() }}</p>
      }
    </div>
  `
})
export class UiStatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly tone = input<UiStatTone>('default');
  readonly loading = input(false);

  readonly valueClasses = computed(() => {
    const tones: Record<UiStatTone, string> = {
      default: 'text-ink',
      active: 'text-status-active',
      pending: 'text-status-pending',
      brand: 'text-brand',
      danger: 'text-status-danger'
    };

    return `mt-2 text-2xl font-bold tabular-nums ${tones[this.tone()]}`;
  });
}
