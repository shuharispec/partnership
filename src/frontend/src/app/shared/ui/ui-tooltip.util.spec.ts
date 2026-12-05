import { describe, expect, it } from 'vitest';
import { getTooltipPositions, normalizeTooltipText } from './ui-tooltip.util';

describe('ui-tooltip.util', () => {
  it('returns primary and fallback flip positions for top', () => {
    const positions = getTooltipPositions('top');
    expect(positions).toHaveLength(2);
    expect(positions[0]).toMatchObject({ originY: 'top', overlayY: 'bottom', offsetY: -8 });
    expect(positions[1]).toMatchObject({ originY: 'bottom', overlayY: 'top', offsetY: 8 });
  });

  it('returns primary and fallback flip positions for bottom', () => {
    const positions = getTooltipPositions('bottom');
    expect(positions[0]).toMatchObject({ originY: 'bottom', overlayY: 'top', offsetY: 8 });
    expect(positions[1]).toMatchObject({ originY: 'top', overlayY: 'bottom', offsetY: -8 });
  });

  it('returns primary and fallback flip positions for left', () => {
    const positions = getTooltipPositions('left');
    expect(positions[0]).toMatchObject({ originX: 'start', overlayX: 'end', offsetX: -8 });
    expect(positions[1]).toMatchObject({ originX: 'end', overlayX: 'start', offsetX: 8 });
  });

  it('returns primary and fallback flip positions for right', () => {
    const positions = getTooltipPositions('right');
    expect(positions[0]).toMatchObject({ originX: 'end', overlayX: 'start', offsetX: 8 });
    expect(positions[1]).toMatchObject({ originX: 'start', overlayX: 'end', offsetX: -8 });
  });

  it('normalizes tooltip text and rejects empty or whitespace-only values', () => {
    expect(normalizeTooltipText(null)).toBeNull();
    expect(normalizeTooltipText(undefined)).toBeNull();
    expect(normalizeTooltipText('')).toBeNull();
    expect(normalizeTooltipText('   ')).toBeNull();
    expect(normalizeTooltipText('  Save partner  ')).toBe('Save partner');
  });
});
