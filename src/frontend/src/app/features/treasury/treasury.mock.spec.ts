import { describe, expect, it } from 'vitest';
import {
  applyMockLotTransfer,
  computeTreasurySummary,
  createInitialMockTreasuryLots,
  getChildLots
} from './treasury.mock';

describe('treasury.mock (Issue #39 Lot Transfer & Split)', () => {
  it('splits a Treasury lot on partial transfer and preserves origin/accounting value', () => {
    const lots = createInitialMockTreasuryLots();
    const res = applyMockLotTransfer(
      lots,
      'LOT-TRS-001',
      {
        quantity: 5_000,
        targetOwnerType: 'Partner',
        targetPartnerId: 'partner-rafael',
        reason: 'New partner allocation'
      },
      undefined,
      45_000,
      '2026-12-11T15:00:00Z'
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.eventType).toBe('Split');
    expect(res.sourceLot.totalQuotas).toBe(30_000);
    expect(res.sourceLot.availableQuotas).toBe(30_000);
    expect(res.targetLot.parentLotId).toBe('LOT-TRS-001');
    expect(res.targetLot.totalQuotas).toBe(5_000);
    expect(res.targetLot.unitAccountingValue).toBe(10.0);
    expect(res.targetLot.origin).toBe('Founding');
    expect(getChildLots(res.lots, 'LOT-TRS-001').length).toBe(1);

    const summary = computeTreasurySummary(res.lots);
    expect(summary.totalAuthorized).toBe(75_000);
  });

  it('reassigns ownership in place on full transfer without creating a child lot', () => {
    const lots = createInitialMockTreasuryLots();
    const res = applyMockLotTransfer(lots, 'LOT-PRT-003', {
      quantity: 3_000,
      targetOwnerType: 'Partner',
      targetPartnerId: 'partner-rafael',
      reason: 'Full lot transfer between partners'
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.eventType).toBe('Transfer');
    expect(res.sourceLot.id).toBe('LOT-PRT-003');
    expect(res.targetLot.id).toBe('LOT-PRT-003');
    expect(res.targetLot.partnerId).toBe('partner-rafael');
    expect(res.lots.length).toBe(lots.length);
  });

  it('splits when transferring all available quotas of a partially locked lot', () => {
    const lots = createInitialMockTreasuryLots();
    const res = applyMockLotTransfer(lots, 'LOT-PRT-001', {
      quantity: 7_000,
      targetOwnerType: 'Treasury',
      targetPartnerId: null,
      reason: 'Partner buyback of unlocked portion'
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.eventType).toBe('Split');
    expect(res.sourceLot.totalQuotas).toBe(3_000);
    expect(res.sourceLot.availableQuotas).toBe(0);
    expect(res.sourceLot.lockedQuotas).toBe(3_000);
    expect(res.targetLot.ownerType).toBe('Treasury');
    expect(res.targetLot.totalQuotas).toBe(7_000);
    expect(res.targetLot.parentLotId).toBe('LOT-PRT-001');
  });

  it('rejects same-holder and campaign-reserved Treasury transfers', () => {
    const lots = createInitialMockTreasuryLots();

    const sameHolder = applyMockLotTransfer(lots, 'LOT-TRS-001', {
      quantity: 1_000,
      targetOwnerType: 'Treasury',
      targetPartnerId: null,
      reason: 'Invalid self transfer'
    });
    expect(sameHolder.ok).toBe(false);
    if (!sameHolder.ok) {
      expect(sameHolder.code).toBe('quotalot.same_holder');
    }

    const reserved = applyMockLotTransfer(
      lots,
      'LOT-TRS-001',
      {
        quantity: 20_000,
        targetOwnerType: 'Partner',
        targetPartnerId: 'partner-rafael',
        reason: 'Exceeds unreserved cap'
      },
      undefined,
      10_000
    );
    expect(reserved.ok).toBe(false);
    if (!reserved.ok) {
      expect(reserved.code).toBe('treasury.reserved_by_active_campaigns');
    }
  });
});
