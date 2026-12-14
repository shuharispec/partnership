import { Component, computed, inject, input, output, signal } from '@angular/core';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { UiAlertComponent } from './ui-alert.component';
import { UiEmptyStateComponent } from './ui-empty-state.component';
import {
  ComputedEvolutionPoint,
  DEFAULT_EVOLUTION_SERIES,
  EVOLUTION_CHART_HEIGHT,
  EVOLUTION_CHART_PADDING,
  EVOLUTION_CHART_WIDTH,
  UiEvolutionPoint,
  UiEvolutionSeriesKey,
  computeEvolutionChart
} from './ui-evolution-chart.util';
import { UiTooltipDirective } from './ui-tooltip.directive';

export {
  DEFAULT_EVOLUTION_SERIES,
  type UiEvolutionPoint,
  type UiEvolutionSeriesDef,
  type UiEvolutionSeriesKey
} from './ui-evolution-chart.util';

@Component({
  selector: 'ui-evolution-chart',
  standalone: true,
  imports: [UiAlertComponent, UiEmptyStateComponent],
  hostDirectives: [
    {
      directive: UiTooltipDirective,
      inputs: ['tooltip', 'tooltipPosition']
    }
  ],
  template: `
    <div class="w-full space-y-3">
      @if (error()) {
        <ui-alert
          tone="error"
          title="Unable to load historical evolution"
          [message]="error()!"
          actionLabel="Retry"
          (actionClicked)="retryClicked.emit()"
        />
      } @else if (loading()) {
        <div class="space-y-3 py-2" aria-busy="true" aria-label="Loading historical evolution chart">
          <div class="flex items-center gap-3">
            <div class="h-6 w-28 rounded-control bg-canvas-subtle animate-pulse"></div>
            <div class="h-6 w-24 rounded-control bg-canvas-subtle animate-pulse"></div>
            <div class="h-6 w-24 rounded-control bg-canvas-subtle animate-pulse"></div>
          </div>
          <div class="h-56 w-full rounded-hpanel bg-canvas-subtle animate-pulse"></div>
        </div>
      } @else if (points().length === 0) {
        <ui-empty-state
          title="No historical movements yet"
          [description]="emptyMessage()"
        />
      } @else {
        <!-- Interactive Series Legend + Active Readout -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Toggle chart series">
            @for (def of allSeries; track def.key) {
              <button
                type="button"
                (click)="toggleSeries(def.key)"
                [attr.aria-pressed]="isSeriesVisible(def.key)"
                [class]="seriesButtonClasses(def.key)"
              >
                <span
                  class="h-2.5 w-2.5 rounded-sm shrink-0"
                  [style.background-color]="def.color"
                  aria-hidden="true"
                ></span>
                <span>{{ def.label }}</span>
              </button>
            }
          </div>

          @if (activePoint(); as active) {
            <div
              class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-hpanel border border-edge bg-canvas-subtle px-3 py-1.5 text-xs"
              aria-live="polite"
            >
              <span class="font-semibold text-ink">{{ active.point.date }}</span>
              <span class="font-mono tabular-nums text-ink-secondary">
                Auth: <strong class="text-ink">{{ fmt.formatNumber(active.point.totalAuthorized) }}</strong>
              </span>
              <span class="font-mono tabular-nums text-ink-secondary">
                Treasury: <strong class="text-ink">{{ fmt.formatNumber(active.point.inTreasury) }}</strong>
                ({{ active.inTreasuryPct }}%)
              </span>
              <span class="font-mono tabular-nums text-ink-secondary">
                Dist: <strong class="text-ink">{{ fmt.formatNumber(active.point.distributed) }}</strong>
                ({{ active.distributedPct }}%)
              </span>
              <span class="text-ink-muted">
                @if (active.point.eventCount > 0) {
                  {{ active.point.eventCount }} event(s) · click to inspect
                } @else {
                  Carry-forward snapshot
                }
              </span>
            </div>
          }
        </div>

        <!-- Pure SVG Step-After Chart -->
        <div class="w-full overflow-x-auto">
          <svg
            [attr.viewBox]="'0 0 ' + chartWidth + ' ' + chartHeight"
            class="w-full h-64 min-w-[520px] select-none"
            role="img"
            [attr.aria-label]="ariaLabel()"
            (mouseleave)="hoveredIndex.set(null)"
          >
            <!-- Horizontal Gridlines & Y-Axis Labels -->
            @for (tick of chart().yTicks; track tick.value) {
              <line
                [attr.x1]="padding.left"
                [attr.x2]="chartWidth - padding.right"
                [attr.y1]="tick.y"
                [attr.y2]="tick.y"
                stroke="#EAEAEA"
                stroke-width="1"
              />
              <text
                [attr.x]="padding.left - 10"
                [attr.y]="tick.y + 4"
                text-anchor="end"
                class="fill-ink-muted text-[11px] font-mono"
              >
                {{ tick.label }}
              </text>
            }

            <!-- X-Axis Baseline & Labels -->
            <line
              [attr.x1]="padding.left"
              [attr.x2]="chartWidth - padding.right"
              [attr.y1]="chart().baselineY"
              [attr.y2]="chart().baselineY"
              stroke="#D1D5DB"
              stroke-width="1"
            />
            @for (tick of chart().xTicks; track tick.x) {
              <text
                [attr.x]="tick.x"
                [attr.y]="chartHeight - 10"
                text-anchor="middle"
                class="fill-ink-muted text-[11px] font-mono"
              >
                {{ tick.label }}
              </text>
            }

            <!-- Subtle Area Fills (Step-After) -->
            @for (s of chart().series; track s.def.key) {
              @if (s.areaPath) {
                <path [attr.d]="s.areaPath" [attr.fill]="s.def.fillColor" />
              }
            }

            <!-- Step-After Lines -->
            @for (s of chart().series; track s.def.key) {
              <path
                [attr.d]="s.linePath"
                fill="none"
                [attr.stroke]="s.def.color"
                stroke-width="2.25"
                stroke-linejoin="round"
                stroke-linecap="round"
              />
            }

            <!-- Hover / Focus Vertical Crosshair -->
            @if (activePoint(); as active) {
              <line
                [attr.x1]="active.x"
                [attr.x2]="active.x"
                [attr.y1]="padding.top"
                [attr.y2]="chart().baselineY"
                stroke="#213946"
                stroke-width="1"
                stroke-dasharray="3 3"
                opacity="0.55"
              />
            }

            <!-- Interactive Data Points -->
            @for (cp of chart().points; track cp.point.date) {
              <g
                [class.cursor-pointer]="cp.point.eventCount > 0"
                [attr.tabindex]="cp.point.eventCount > 0 ? 0 : -1"
                [attr.role]="cp.point.eventCount > 0 ? 'button' : null"
                [attr.aria-label]="pointAriaLabel(cp)"
                (mouseenter)="hoveredIndex.set(cp.index)"
                (focus)="hoveredIndex.set(cp.index)"
                (click)="onPointActivate(cp)"
                (keydown.enter)="onPointActivate(cp)"
                (keydown.space)="$event.preventDefault(); onPointActivate(cp)"
              >
                <!-- Generous invisible hit target for easier hovering/clicking -->
                <rect
                  [attr.x]="cp.x - 14"
                  [attr.y]="padding.top"
                  width="28"
                  [attr.height]="chart().baselineY - padding.top"
                  fill="transparent"
                />

                @if (isSeriesVisible('totalAuthorized') && (cp.point.eventCount > 0 || activeIndex() === cp.index)) {
                  <circle
                    [attr.cx]="cp.x"
                    [attr.cy]="cp.yTotalAuthorized"
                    [attr.r]="activeIndex() === cp.index ? 5 : 3.5"
                    fill="#FFBB00"
                    stroke="#FFFFFF"
                    stroke-width="1.5"
                  />
                }
                @if (isSeriesVisible('inTreasury') && (cp.point.eventCount > 0 || activeIndex() === cp.index)) {
                  <circle
                    [attr.cx]="cp.x"
                    [attr.cy]="cp.yInTreasury"
                    [attr.r]="activeIndex() === cp.index ? 5 : 3.5"
                    fill="#213946"
                    stroke="#FFFFFF"
                    stroke-width="1.5"
                  />
                }
                @if (isSeriesVisible('distributed') && (cp.point.eventCount > 0 || activeIndex() === cp.index)) {
                  <circle
                    [attr.cx]="cp.x"
                    [attr.cy]="cp.yDistributed"
                    [attr.r]="activeIndex() === cp.index ? 5 : 3.5"
                    fill="#2F7D12"
                    stroke="#FFFFFF"
                    stroke-width="1.5"
                  />
                }
              </g>
            }
          </svg>
        </div>

        <p class="text-[11px] text-ink-muted">
          Step-after equity timeline (UTC). Click any highlighted event day to inspect its movements in the Movement Ledger.
        </p>
      }
    </div>
  `
})
export class UiEvolutionChartComponent {
  readonly fmt = inject(LocaleFormatService);
  readonly points = input.required<readonly UiEvolutionPoint[]>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly emptyMessage = input('No historical movements recorded for this period.');
  readonly ariaLabel = input('Historical equity evolution chart');

  readonly daySelected = output<UiEvolutionPoint>();
  readonly retryClicked = output<void>();

  readonly allSeries = DEFAULT_EVOLUTION_SERIES;
  readonly chartWidth = EVOLUTION_CHART_WIDTH;
  readonly chartHeight = EVOLUTION_CHART_HEIGHT;
  readonly padding = EVOLUTION_CHART_PADDING;

  readonly visibleSeries = signal<ReadonlySet<UiEvolutionSeriesKey>>(
    new Set<UiEvolutionSeriesKey>(['totalAuthorized', 'inTreasury', 'distributed'])
  );
  readonly hoveredIndex = signal<number | null>(null);

  readonly chart = computed(() =>
    computeEvolutionChart(this.points(), this.visibleSeries())
  );

  readonly activeIndex = computed(() => {
    const hovered = this.hoveredIndex();
    const pts = this.chart().points;
    if (hovered !== null && hovered >= 0 && hovered < pts.length) {
      return hovered;
    }
    return pts.length > 0 ? pts.length - 1 : null;
  });

  readonly activePoint = computed<ComputedEvolutionPoint | null>(() => {
    const idx = this.activeIndex();
    const pts = this.chart().points;
    return idx !== null ? (pts[idx] ?? null) : null;
  });

  isSeriesVisible(key: UiEvolutionSeriesKey): boolean {
    return this.visibleSeries().has(key);
  }

  seriesButtonClasses(key: UiEvolutionSeriesKey): string {
    const base =
      'inline-flex items-center gap-2 rounded-control border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40';
    return this.isSeriesVisible(key)
      ? `${base} border-edge bg-surface text-ink`
      : `${base} border-edge/60 bg-canvas-subtle text-ink-muted opacity-60`;
  }

  toggleSeries(key: UiEvolutionSeriesKey): void {
    const next = new Set(this.visibleSeries());
    if (next.has(key)) {
      if (next.size === 1) return; // Always keep at least one visible series
      next.delete(key);
    } else {
      next.add(key);
    }
    this.visibleSeries.set(next);
  }

  pointAriaLabel(cp: ComputedEvolutionPoint): string {
    const p = cp.point;
    const base = `${p.date}: ${this.fmt.formatNumber(p.totalAuthorized)} / ${this.fmt.formatNumber(p.inTreasury)} (${cp.inTreasuryPct}%) / ${this.fmt.formatNumber(p.distributed)} (${cp.distributedPct}%)`;
    return p.eventCount > 0 ? `${base}. ${p.eventCount} movement(s). Activate to filter Movement Ledger.` : base;
  }

  onPointActivate(cp: ComputedEvolutionPoint): void {
    if (cp.point.eventCount > 0) {
      this.daySelected.emit(cp.point);
    }
  }
}
