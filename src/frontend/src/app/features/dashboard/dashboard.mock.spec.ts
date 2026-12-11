import { describe, expect, it } from 'vitest';
import {
  MOCK_CAP_TABLE_SUMMARY,
  MOCK_LEDGER_ENTRIES,
  buildMockEvolution,
  buildSafeLedgerCsv,
  filterMockLedger
} from './dashboard.mock';

describe('dashboard.mock', () => {
  it('maintains strict Before/After balance invariants across all mock ledger entries', () => {
    for (const entry of MOCK_LEDGER_ENTRIES) {
      expect(entry.quantity).toBeGreaterThan(0);
      expect(entry.inTreasuryBefore + entry.distributedBefore).toBe(entry.totalAuthorizedBefore);
      expect(entry.inTreasuryAfter + entry.distributedAfter).toBe(entry.totalAuthorizedAfter);
    }

    const latest = MOCK_LEDGER_ENTRIES[MOCK_LEDGER_ENTRIES.length - 1];
    expect(latest.totalAuthorizedAfter).toBe(MOCK_CAP_TABLE_SUMMARY.totalAuthorized);
    expect(latest.inTreasuryAfter).toBe(MOCK_CAP_TABLE_SUMMARY.inTreasury);
    expect(latest.distributedAfter).toBe(MOCK_CAP_TABLE_SUMMARY.distributed);
  });

  it('aggregates daily end-of-day evolution snapshots with carry-forward opening and closing points', () => {
    const points90d = buildMockEvolution(MOCK_LEDGER_ENTRIES, '90d', '2026-12-11');
    expect(points90d[0].date).toBe('2026-09-12');
    expect(points90d[0].eventCount).toBe(0);
    expect(points90d[0].totalAuthorized).toBe(100000);

    // 2026-09-18 had 2 adhesions -> single end-of-day point with eventCount = 2
    const sep18 = points90d.find((p) => p.date === '2026-09-18');
    expect(sep18).toBeDefined();
    expect(sep18?.eventCount).toBe(2);
    expect(sep18?.distributed).toBe(45000);
    expect(sep18?.inTreasury).toBe(55000);

    // Extends cleanly to todayUtc
    expect(points90d[points90d.length - 1].date).toBe('2026-12-11');
  });

  it('filters ledger entries newest-first by eventType, partnerId, date range, and search', () => {
    const writeOffs = filterMockLedger(MOCK_LEDGER_ENTRIES, {
      eventType: 'WriteOff',
      partnerId: null,
      from: null,
      to: null,
      search: ''
    });
    expect(writeOffs).toHaveLength(1);
    expect(writeOffs[0].sequenceNumber).toBe(7);

    const sep18Only = filterMockLedger(MOCK_LEDGER_ENTRIES, {
      eventType: 'All',
      partnerId: null,
      from: '2026-09-18',
      to: '2026-09-18',
      search: ''
    });
    expect(sep18Only).toHaveLength(2);
    expect(sep18Only[0].sequenceNumber).toBe(3);
    expect(sep18Only[1].sequenceNumber).toBe(2);
  });

  it('neutralizes CSV formula injection characters when exporting filtered ledger rows', () => {
    const csv = buildSafeLedgerCsv([
      {
        ...MOCK_LEDGER_ENTRIES[0],
        notes: '=CMD() dangerous formula'
      }
    ]);
    expect(csv).toContain("'=CMD() dangerous formula");
  });
});
