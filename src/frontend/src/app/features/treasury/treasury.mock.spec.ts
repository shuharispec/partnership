import { describe, expect, it } from 'vitest';
import {
  createInitialTreasuryMocks,
  MOCK_RESERVED_BY_ACTIVE_CAMPAIGNS
} from './treasury.mock';

describe('treasury.mock', () => {
  it('provides Active Treasury, Partner, and Cancelled lot scenarios with balanced quotas', () => {
    const lots = createInitialTreasuryMocks();

    expect(lots.length).toBeGreaterThanOrEqual(5);
    expect(lots.some((l) => l.ownerType === 'Treasury' && l.status === 'Active' && l.availableQuotas > 0)).toBe(true);
    expect(lots.some((l) => l.ownerType === 'Partner' && l.lockedQuotas > 0)).toBe(true);
    expect(lots.some((l) => l.ownerType === 'Treasury' && l.status === 'Cancelled' && Boolean(l.notes))).toBe(true);

    for (const lot of lots) {
      expect(lot.availableQuotas + lot.lockedQuotas + lot.inNegotiationQuotas).toBe(lot.totalQuotas);
    }
  });

  it('computes consistent equity KPIs and unreserved treasury cap', () => {
    const lots = createInitialTreasuryMocks();
    const totalAuthorized = lots
      .filter((l) => l.status !== 'Cancelled')
      .reduce((acc, l) => acc + l.totalQuotas, 0);
    const inTreasury = lots
      .filter((l) => l.ownerType === 'Treasury' && l.status !== 'Cancelled')
      .reduce((acc, l) => acc + l.totalQuotas, 0);
    const distributed = lots
      .filter((l) => l.ownerType === 'Partner' && l.status !== 'Cancelled')
      .reduce((acc, l) => acc + l.totalQuotas, 0);
    const treasuryAvailable = lots
      .filter((l) => l.ownerType === 'Treasury' && l.status === 'Active')
      .reduce((acc, l) => acc + l.availableQuotas, 0);

    expect(totalAuthorized).toBe(10000);
    expect(inTreasury).toBe(6500);
    expect(distributed).toBe(3500);
    expect(treasuryAvailable - MOCK_RESERVED_BY_ACTIVE_CAMPAIGNS).toBe(3500);
  });

  it('returns a fresh mutable copy on every call', () => {
    const first = createInitialTreasuryMocks();
    const second = createInitialTreasuryMocks();

    expect(first).not.toBe(second);
    expect(first).toEqual(second);
  });
});
