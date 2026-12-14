import { Component, computed, inject, input } from '@angular/core';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { computeDonutSegments, type UiDonutSegment } from './ui-donut-chart.util';
import { UiTooltipDirective } from './ui-tooltip.directive';

export { type UiDonutSegment } from './ui-donut-chart.util';

@Component({
  selector: 'ui-donut-chart',
  standalone: true,
  hostDirectives: [
    {
      directive: UiTooltipDirective,
      inputs: ['tooltip', 'tooltipPosition']
    }
  ],
  template: `
    @if (loading()) {
      <div class="flex flex-col sm:flex-row items-center gap-6 py-4" aria-busy="true" aria-label="Loading chart">
        <div class="h-40 w-40 rounded-full border-[18px] border-canvas-subtle animate-pulse shrink-0"></div>
        <div class="flex-1 w-full space-y-2.5">
          <div class="h-4 w-3/4 rounded bg-canvas-subtle animate-pulse"></div>
          <div class="h-4 w-2/3 rounded bg-canvas-subtle animate-pulse"></div>
          <div class="h-4 w-1/2 rounded bg-canvas-subtle animate-pulse"></div>
        </div>
      </div>
    } @else if (total() <= 0 || computedSegments().length === 0) {
      <div class="py-8 text-center text-sm text-ink-muted">
        {{ emptyMessage() }}
      </div>
    } @else {
      <div class="flex flex-col sm:flex-row items-center gap-6">
        <div class="relative h-44 w-44 shrink-0">
          <svg
            viewBox="0 0 42 42"
            class="h-full w-full -rotate-90"
            role="img"
            [attr.aria-label]="ariaLabel()"
          >
            <circle
              cx="21"
              cy="21"
              r="15.91549430918954"
              fill="transparent"
              stroke="#EAEAEA"
              stroke-width="6"
            />
            @for (seg of computedSegments(); track seg.label) {
              <circle
                cx="21"
                cy="21"
                r="15.91549430918954"
                fill="transparent"
                [attr.stroke]="seg.color"
                stroke-width="6"
                [attr.stroke-dasharray]="seg.dashArray"
                [attr.stroke-dashoffset]="seg.dashOffset"
              />
            }
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span class="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {{ centerLabel() }}
            </span>
            <span class="text-lg font-bold tabular-nums text-ink">
              {{ centerValue() ?? totalFormatted() }}
            </span>
          </div>
        </div>

        <ul class="flex-1 w-full space-y-2.5" aria-label="Chart legend">
          @for (seg of computedSegments(); track seg.label) {
            <li class="flex items-center justify-between gap-3 text-[13px]">
              <div class="flex items-center gap-2 min-w-0">
                <span
                  class="h-3 w-3 rounded-sm shrink-0"
                  [style.background-color]="seg.color"
                  aria-hidden="true"
                ></span>
                <span class="truncate text-ink font-medium">{{ seg.label }}</span>
              </div>
              <span class="font-mono text-xs tabular-nums text-ink-secondary shrink-0">
                {{ seg.percentage.toFixed(1) }}%
              </span>
            </li>
          }
        </ul>
      </div>
    }
  `
})
export class UiDonutChartComponent {
  private readonly fmt = inject(LocaleFormatService);
  readonly segments = input.required<readonly UiDonutSegment[]>();
  readonly centerLabel = input('Total');
  readonly centerValue = input<string | number | null>(null);
  readonly ariaLabel = input('Distribution donut chart');
  readonly emptyMessage = input('No distribution data available.');
  readonly loading = input(false);

  readonly total = computed(() =>
    this.segments().reduce((acc, s) => acc + Math.max(0, s.value), 0)
  );

  readonly totalFormatted = computed(() => this.fmt.formatNumber(this.total()));

  readonly computedSegments = computed(() => computeDonutSegments(this.segments()));
}
