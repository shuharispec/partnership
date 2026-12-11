import { describe, expect, it } from 'vitest';
import {
  MOCK_PROTO_CAMPAIGNS,
  MOCK_PROTO_TREASURY_LOTS,
  computeAvailableForUnbound,
  computeLotFreeQuotas,
  enrichLotsWithReservations,
  getCampaignReservationsForLot,
  validateLotAllocations
} from './campaign-lot-binding.mock';

describe('campaign-lot-binding.mock (Issue #44 prototype rules)', () => {
  it('computes lotFree across Draft and Active bound campaigns while ignoring Closed campaigns', () => {
    const foundingLot = MOCK_PROTO_TREASURY_LOTS.find((l) => l.id === 'lot-trs-founding-01')!;
    // Founding lot has 25,000 available:
    // - Draft cmp-2027-h1-bound reserves 6,000
    // - Active cmp-2026-h2-active reserves 3,500 (8,000 allocated - 4,500 consumed)
    // - Closed cmp-2025-closed has 1,000 remaining -> MUST NOT reserve
    expect(computeLotFreeQuotas(foundingLot, MOCK_PROTO_CAMPAIGNS)).toBe(15500);

    // Excluding the Draft campaign being edited restores its 6,000 reservation for re-allocation
    expect(
      computeLotFreeQuotas(foundingLot, MOCK_PROTO_CAMPAIGNS, 'cmp-2027-h1-bound')
    ).toBe(21500);
  });

  it('reduces aggregate unbound Treasury availability by Draft + Active bound reservations (Q1)', () => {
    // Active Treasury available: 25,000 + 15,000 + 8,000 = 48,000
    // Bound reservations (Draft + Active): (6,000 + 4,000) + (3,500 + 4,000) = 17,500
    // Unbound Active campaign remaining: 3,000
    // Expected availableForUnbound: 48,000 - 17,500 - 3,000 = 27,500
    expect(computeAvailableForUnbound(MOCK_PROTO_TREASURY_LOTS, MOCK_PROTO_CAMPAIGNS)).toBe(27500);
  });

  it('validates exact allocation sum and rejects mismatches (422 campaign.lot_allocation_mismatch)', () => {
    const mismatch = validateLotAllocations(
      1000,
      [{ lotId: 'lot-trs-founding-01', allocatedQuotas: 900 }],
      MOCK_PROTO_TREASURY_LOTS,
      MOCK_PROTO_CAMPAIGNS
    );
    expect(mismatch.valid).toBe(false);
    expect(mismatch.code).toBe('campaign.lot_allocation_mismatch');

    const exact = validateLotAllocations(
      1000,
      [
        { lotId: 'lot-trs-founding-01', allocatedQuotas: 600 },
        { lotId: 'lot-trs-capinc-02', allocatedQuotas: 400 }
      ],
      MOCK_PROTO_TREASURY_LOTS,
      MOCK_PROTO_CAMPAIGNS
    );
    expect(exact.valid).toBe(true);
  });

  it('rejects Depleted (Exhausted) lots, Partner lots, and over-allocations beyond lotFree', () => {
    const depleted = validateLotAllocations(
      500,
      [{ lotId: 'lot-trs-depleted-04', allocatedQuotas: 500 }],
      MOCK_PROTO_TREASURY_LOTS,
      MOCK_PROTO_CAMPAIGNS
    );
    expect(depleted.valid).toBe(false);
    expect(depleted.code).toBe('campaign.lot_not_active');

    const partnerLot = validateLotAllocations(
      500,
      [{ lotId: 'lot-prt-alice-01', allocatedQuotas: 500 }],
      MOCK_PROTO_TREASURY_LOTS,
      MOCK_PROTO_CAMPAIGNS
    );
    expect(partnerLot.valid).toBe(false);
    expect(partnerLot.code).toBe('campaign.lot_not_treasury');

    const overFree = validateLotAllocations(
      20000,
      [{ lotId: 'lot-trs-founding-01', allocatedQuotas: 20000 }],
      MOCK_PROTO_TREASURY_LOTS,
      MOCK_PROTO_CAMPAIGNS
    );
    expect(overFree.valid).toBe(false);
    expect(overFree.code).toBe('campaign.lot_insufficient_free');
  });

  it('allows empty lotAllocations for Draft unbinding (Q3)', () => {
    const unbound = validateLotAllocations(
      5000,
      [],
      MOCK_PROTO_TREASURY_LOTS,
      MOCK_PROTO_CAMPAIGNS
    );
    expect(unbound.valid).toBe(true);
  });

  it('derives active Campaign Reservations per Treasury lot for /treasury Lot Detail', () => {
    const reservations = getCampaignReservationsForLot('lot-trs-founding-01', MOCK_PROTO_CAMPAIGNS);
    expect(reservations.map((r) => r.campaignId)).toEqual([
      'cmp-2027-h1-bound',
      'cmp-2026-h2-active'
    ]);

    const enriched = enrichLotsWithReservations(MOCK_PROTO_TREASURY_LOTS, MOCK_PROTO_CAMPAIGNS);
    const founding = enriched.find((l) => l.id === 'lot-trs-founding-01')!;
    expect(founding.reservedByCampaigns).toBe(9500);
    expect(founding.freeQuotas).toBe(15500);
  });
});
