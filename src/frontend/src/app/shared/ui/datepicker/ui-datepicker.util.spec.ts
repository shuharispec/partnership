import { describe, expect, it } from 'vitest';
import { buildCalendarGrid, formatIsoToBr, parseBrToIso } from './ui-datepicker.util';

describe('ui-datepicker.util', () => {
  it('formats ISO date strings to pt-BR dd/MM/yyyy', () => {
    expect(formatIsoToBr('2026-12-05')).toBe('05/12/2026');
    expect(formatIsoToBr('')).toBe('');
    expect(formatIsoToBr(null)).toBe('');
  });

  it('parses valid pt-BR dates to ISO and rejects invalid calendar dates', () => {
    expect(parseBrToIso('05/12/2026')).toBe('2026-12-05');
    expect(parseBrToIso('31/02/2026')).toBeNull();
    expect(parseBrToIso('2026-12-05')).toBeNull();
  });

  it('builds a calendar grid with leading nulls and all month days', () => {
    const grid = buildCalendarGrid(2026, 11); // December 2026 (starts Tuesday -> 2 leading nulls)
    expect(grid.slice(0, 2)).toEqual([null, null]);
    expect(grid[2]).toBe('2026-12-01');
    expect(grid[grid.length - 1]).toBe('2026-12-31');
  });
});
