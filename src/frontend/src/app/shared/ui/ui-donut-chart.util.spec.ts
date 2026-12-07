import { describe, expect, it } from 'vitest';
import { computeDonutSegments, DEFAULT_DONUT_PALETTE } from './ui-donut-chart.util';

describe('computeDonutSegments', () => {
  it('returns empty array when total is zero or negative', () => {
    expect(computeDonutSegments([])).toEqual([]);
    expect(computeDonutSegments([{ label: 'A', value: 0 }])).toEqual([]);
    expect(computeDonutSegments([{ label: 'A', value: -10 }])).toEqual([]);
  });

  it('computes percentages, dashArray, dashOffset, and default palette colors', () => {
    const result = computeDonutSegments([
      { label: 'Tesouraria', value: 35 },
      { label: 'Ativos', value: 45 },
      { label: 'Eletivos', value: 20 }
    ]);

    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({
      label: 'Tesouraria',
      percentage: 35,
      color: DEFAULT_DONUT_PALETTE[0],
      dashArray: '35 65',
      dashOffset: '0'
    });
    expect(result[1]).toMatchObject({
      label: 'Ativos',
      percentage: 45,
      color: DEFAULT_DONUT_PALETTE[1],
      dashArray: '45 55',
      dashOffset: '-35'
    });
    expect(result[2]).toMatchObject({
      label: 'Eletivos',
      percentage: 20,
      color: DEFAULT_DONUT_PALETTE[2],
      dashArray: '20 80',
      dashOffset: '-80'
    });
  });

  it('filters out zero-value segments and preserves custom colors', () => {
    const result = computeDonutSegments([
      { label: 'Zero', value: 0 },
      { label: 'Custom', value: 100, color: '#123456' }
    ]);

    expect(result).toHaveLength(1);
    expect(result[0].color).toBe('#123456');
    expect(result[0].percentage).toBe(100);
  });
});
