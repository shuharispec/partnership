import { describe, expect, it } from 'vitest';
import {
  buildStepAreaPath,
  buildStepPath,
  computeEvolutionChart,
  computeNiceYAxisMax,
  formatCompactQuotas,
  formatShortUtcDate,
  type UiEvolutionPoint,
  type UiEvolutionSeriesKey
} from './ui-evolution-chart.util';

const ALL_SERIES: ReadonlySet<UiEvolutionSeriesKey> = new Set([
  'totalAuthorized',
  'inTreasury',
  'distributed'
]);

const SAMPLE_POINTS: readonly UiEvolutionPoint[] = [
  { date: '2026-09-15', totalAuthorized: 100000, inTreasury: 100000, distributed: 0, eventCount: 1 },
  { date: '2026-10-10', totalAuthorized: 100000, inTreasury: 65000, distributed: 35000, eventCount: 2 },
  { date: '2026-11-20', totalAuthorized: 120000, inTreasury: 55000, distributed: 65000, eventCount: 1 }
];

describe('ui-evolution-chart.util', () => {
  it('returns empty chart structure when no points exist', () => {
    const chart = computeEvolutionChart([], ALL_SERIES);
    expect(chart.points).toHaveLength(0);
    expect(chart.series).toHaveLength(0);
    expect(chart.yMax).toBe(0);
  });

  it('computes clean rounded Y-axis bounds and compact labels', () => {
    expect(computeNiceYAxisMax(0)).toBe(100);
    expect(computeNiceYAxisMax(100000)).toBe(100000);
    expect(computeNiceYAxisMax(115000)).toBe(120000);
    expect(formatCompactQuotas(120000)).toBe('120k');
    expect(formatCompactQuotas(1500000)).toBe('1.5M');
    expect(formatShortUtcDate('2026-10-05')).toBe('Oct 05');
  });

  it('builds step-after SVG path with horizontal hold before vertical jump', () => {
    const path = buildStepPath([
      { x: 10, y: 100 },
      { x: 50, y: 60 },
      { x: 90, y: 60 }
    ]);
    expect(path).toBe('M 10.00 100.00 H 50.00 V 60.00 H 90.00');

    const area = buildStepAreaPath(
      [
        { x: 10, y: 100 },
        { x: 50, y: 60 }
      ],
      200
    );
    expect(area).toContain('L 50.00 200.00 L 10.00 200.00 Z');
  });

  it('computes series paths, monotonic X coordinates, and ownership percentages', () => {
    const chart = computeEvolutionChart(SAMPLE_POINTS, ALL_SERIES);

    expect(chart.points).toHaveLength(3);
    expect(chart.series).toHaveLength(3);
    expect(chart.points[0].x).toBeLessThan(chart.points[1].x);
    expect(chart.points[1].x).toBeLessThan(chart.points[2].x);
    expect(chart.points[1].inTreasuryPct).toBe(65);
    expect(chart.points[1].distributedPct).toBe(35);
    expect(chart.yTicks).toHaveLength(5);
  });

  it('respects toggled series visibility and handles single-point datasets', () => {
    const single = computeEvolutionChart([SAMPLE_POINTS[0]], new Set(['inTreasury']));
    expect(single.series).toHaveLength(1);
    expect(single.series[0].def.key).toBe('inTreasury');
    expect(single.series[0].linePath).toMatch(/^M /);
    expect(single.series[0].areaPath).toBe('');
  });
});
