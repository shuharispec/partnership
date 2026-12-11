import {
  Campaign,
  CampaignBoundLotDto,
  CampaignDetail,
  CampaignLotAllocationInput
} from '../../core/models/campaign.models';
import {
  CampaignLotReservationDto,
  QuotaLotDto,
  TreasurySummaryDto
} from '../../core/models/treasury.models';

/**
 * Prototype mock dataset & pure domain helpers for Issue #44:
 * Campaign Lot Binding & Lot-Backed Adhesion Settlement.
 *
 * NOTE: Prototype-only scaffolding — strip before QABacklog during /dev finish 44.
 */

export const MOCK_PROTO_TREASURY_LOTS: readonly QuotaLotDto[] = [
  {
    id: 'lot-trs-founding-01',
    ownerType: 'Treasury',
    partnerId: null,
    partnerName: null,
    totalQuotas: 25000,
    availableQuotas: 25000,
    lockedQuotas: 0,
    inNegotiationQuotas: 0,
    unitAccountingValue: 10.0,
    acquisitionDate: '2024-01-15',
    origin: 'Founding',
    status: 'Active',
    notes: '[2024-01-15T10:00:00Z] Initial founding treasury authorization.',
    parentLotId: null,
    childLotIds: ['lot-prt-alice-01'],
    createdAt: '2024-01-15T10:00:00Z',
    updatedAt: '2026-12-01T14:00:00Z'
  },
  {
    id: 'lot-trs-capinc-02',
    ownerType: 'Treasury',
    partnerId: null,
    partnerName: null,
    totalQuotas: 15000,
    availableQuotas: 15000,
    lockedQuotas: 0,
    inNegotiationQuotas: 0,
    unitAccountingValue: 14.5,
    acquisitionDate: '2025-06-01',
    origin: 'CapitalIncrease',
    status: 'Active',
    notes: '[2025-06-01T09:00:00Z] Series A authorized equity increase.',
    parentLotId: null,
    childLotIds: [],
    createdAt: '2025-06-01T09:00:00Z',
    updatedAt: '2026-12-05T11:30:00Z'
  },
  {
    id: 'lot-trs-buyback-03',
    ownerType: 'Treasury',
    partnerId: null,
    partnerName: null,
    totalQuotas: 8000,
    availableQuotas: 8000,
    lockedQuotas: 0,
    inNegotiationQuotas: 0,
    unitAccountingValue: 16.0,
    acquisitionDate: '2026-03-20',
    origin: 'Buyback',
    status: 'Active',
    notes: '[2026-03-20T16:15:00Z] Repurchased shares from departing partner.',
    parentLotId: null,
    childLotIds: [],
    createdAt: '2026-03-20T16:15:00Z',
    updatedAt: '2026-12-09T08:00:00Z'
  },
  {
    id: 'lot-trs-depleted-04',
    ownerType: 'Treasury',
    partnerId: null,
    partnerName: null,
    totalQuotas: 0,
    availableQuotas: 0,
    lockedQuotas: 0,
    inNegotiationQuotas: 0,
    unitAccountingValue: 9.0,
    acquisitionDate: '2023-11-01',
    origin: 'Founding',
    status: 'Exhausted',
    notes:
      '[2023-11-01T10:00:00Z] Legacy founding tranche.\n[2026-11-18T15:40:00Z] Adhesion settlement -5000 -> child lot-prt-bruno-02 (Depleted).',
    parentLotId: null,
    childLotIds: ['lot-prt-bruno-02'],
    createdAt: '2023-11-01T10:00:00Z',
    updatedAt: '2026-11-18T15:40:00Z'
  },
  {
    id: 'lot-prt-alice-01',
    ownerType: 'Partner',
    partnerId: 'prt-alice',
    partnerName: 'Alice Mendonça',
    totalQuotas: 12000,
    availableQuotas: 12000,
    lockedQuotas: 0,
    inNegotiationQuotas: 0,
    unitAccountingValue: 12.5,
    acquisitionDate: '2026-11-10',
    origin: 'Founding',
    status: 'Active',
    notes: '[2026-11-10T14:00:00Z] Settled from lot-trs-founding-01 via campaign cmp-2026-h2.',
    parentLotId: 'lot-trs-founding-01',
    childLotIds: [],
    createdAt: '2026-11-10T14:00:00Z',
    updatedAt: '2026-11-10T14:00:00Z'
  }
];

export const MOCK_PROTO_CAMPAIGNS: readonly Campaign[] = [
  {
    id: 'cmp-2027-h1-bound',
    name: '2027 H1 Strategic Expansion (Bound)',
    startDate: '2027-01-01',
    endDate: '2027-06-30',
    totalQuotas: 10000,
    remainingQuotas: 10000,
    unitPrice: 15.0,
    vestingMonths: 36,
    lockUpMonths: 12,
    status: 'Draft',
    isLotBound: true,
    boundLotCount: 2,
    boundLots: [
      {
        lotId: 'lot-trs-founding-01',
        origin: 'Founding',
        acquisitionDate: '2024-01-15',
        allocatedQuotas: 6000,
        consumedQuotas: 0,
        remainingQuotas: 6000
      },
      {
        lotId: 'lot-trs-capinc-02',
        origin: 'CapitalIncrease',
        acquisitionDate: '2025-06-01',
        allocatedQuotas: 4000,
        consumedQuotas: 0,
        remainingQuotas: 4000
      }
    ]
  },
  {
    id: 'cmp-2026-h2-active',
    name: '2026 H2 Partner Growth',
    startDate: '2026-07-01',
    endDate: '2026-12-31',
    totalQuotas: 12000,
    remainingQuotas: 7500,
    unitPrice: 12.5,
    vestingMonths: 24,
    lockUpMonths: 12,
    status: 'Active',
    isLotBound: true,
    boundLotCount: 2,
    boundLots: [
      {
        lotId: 'lot-trs-founding-01',
        origin: 'Founding',
        acquisitionDate: '2024-01-15',
        allocatedQuotas: 8000,
        consumedQuotas: 4500,
        remainingQuotas: 3500
      },
      {
        lotId: 'lot-trs-buyback-03',
        origin: 'Buyback',
        acquisitionDate: '2026-03-20',
        allocatedQuotas: 4000,
        consumedQuotas: 0,
        remainingQuotas: 4000
      }
    ]
  },
  {
    id: 'cmp-2026-unbound',
    name: '2026 Open Pool Offering',
    startDate: '2026-09-01',
    endDate: '2026-12-31',
    totalQuotas: 5000,
    remainingQuotas: 3000,
    unitPrice: 14.0,
    vestingMonths: 36,
    lockUpMonths: 6,
    status: 'Active',
    isLotBound: false,
    boundLotCount: 0,
    boundLots: []
  },
  {
    id: 'cmp-2025-closed',
    name: '2025 Founding Partners Cycle',
    startDate: '2025-01-01',
    endDate: '2025-06-30',
    totalQuotas: 6000,
    remainingQuotas: 1000,
    unitPrice: 10.0,
    vestingMonths: 24,
    lockUpMonths: 12,
    status: 'Closed',
    isLotBound: true,
    boundLotCount: 1,
    boundLots: [
      {
        lotId: 'lot-trs-founding-01',
        origin: 'Founding',
        acquisitionDate: '2024-01-15',
        allocatedQuotas: 6000,
        consumedQuotas: 5000,
        remainingQuotas: 1000
      }
    ]
  }
];

export interface LotAllocationValidationResult {
  valid: boolean;
  code:
    | 'campaign.lot_allocation_mismatch'
    | 'campaign.lot_not_treasury'
    | 'campaign.lot_not_active'
    | 'campaign.lot_insufficient_free'
    | 'campaign.lot_duplicate'
    | 'campaign.lot_invalid_quantity'
    | null;
  message: string | null;
}

/**
 * Computes quotas reserved on a specific Treasury lot across Draft + Active bound campaigns.
 * Closed campaigns release any unconsumed reservations.
 */
export function computeLotReservedByCampaigns(
  lotId: string,
  campaigns: readonly Campaign[],
  excludeCampaignId?: string | null
): number {
  let reserved = 0;
  for (const campaign of campaigns) {
    if (campaign.status !== 'Draft' && campaign.status !== 'Active') {
      continue;
    }
    if (excludeCampaignId && campaign.id === excludeCampaignId) {
      continue;
    }
    for (const bound of campaign.boundLots ?? []) {
      if (bound.lotId === lotId) {
        reserved += Math.max(0, bound.allocatedQuotas - bound.consumedQuotas);
      }
    }
  }
  return reserved;
}

/**
 * D3: lotFree = AvailableQuotas − Σ(Allocated − Consumed) over Draft + Active bound campaigns.
 */
export function computeLotFreeQuotas(
  lot: QuotaLotDto,
  campaigns: readonly Campaign[],
  excludeCampaignId?: string | null
): number {
  if (lot.ownerType !== 'Treasury' || lot.status !== 'Active') {
    return 0;
  }
  const reserved = computeLotReservedByCampaigns(lot.id, campaigns, excludeCampaignId);
  return Math.max(0, lot.availableQuotas - reserved);
}

/**
 * D3 + Q1: Draft + Active bound reservations reduce the aggregate Treasury pool
 * available to unbound campaigns (alongside Active unbound campaigns).
 */
export function computeAvailableForUnbound(
  lots: readonly QuotaLotDto[],
  campaigns: readonly Campaign[],
  excludeCampaignId?: string | null
): number {
  const totalTreasuryAvailable = lots
    .filter((l) => l.ownerType === 'Treasury' && l.status === 'Active')
    .reduce((sum, l) => sum + l.availableQuotas, 0);

  let boundReserved = 0;
  let unboundReserved = 0;

  for (const campaign of campaigns) {
    if (excludeCampaignId && campaign.id === excludeCampaignId) {
      continue;
    }
    const isBound = (campaign.boundLots?.length ?? 0) > 0;
    if (isBound && (campaign.status === 'Draft' || campaign.status === 'Active')) {
      boundReserved += (campaign.boundLots ?? []).reduce(
        (sum, b) => sum + Math.max(0, b.allocatedQuotas - b.consumedQuotas),
        0
      );
    } else if (!isBound && campaign.status === 'Active') {
      unboundReserved += campaign.remainingQuotas;
    }
  }

  return Math.max(0, totalTreasuryAvailable - boundReserved - unboundReserved);
}

export function getCampaignReservationsForLot(
  lotId: string,
  campaigns: readonly Campaign[]
): CampaignLotReservationDto[] {
  const reservations: CampaignLotReservationDto[] = [];
  for (const campaign of campaigns) {
    if (campaign.status !== 'Draft' && campaign.status !== 'Active') {
      continue;
    }
    const match = (campaign.boundLots ?? []).find((b) => b.lotId === lotId);
    if (match && match.allocatedQuotas - match.consumedQuotas > 0) {
      reservations.push({
        campaignId: campaign.id,
        campaignName: campaign.name,
        campaignStatus: campaign.status,
        allocatedQuotas: match.allocatedQuotas,
        consumedQuotas: match.consumedQuotas,
        remainingQuotas: Math.max(0, match.allocatedQuotas - match.consumedQuotas)
      });
    }
  }
  return reservations;
}

export function enrichLotsWithReservations(
  lots: readonly QuotaLotDto[],
  campaigns: readonly Campaign[]
): QuotaLotDto[] {
  return lots.map((lot) => {
    if (lot.ownerType !== 'Treasury') {
      return { ...lot, reservedByCampaigns: 0, freeQuotas: lot.availableQuotas, campaignReservations: [] };
    }
    const reservations = getCampaignReservationsForLot(lot.id, campaigns);
    const reservedByCampaigns = reservations.reduce((sum, r) => sum + r.remainingQuotas, 0);
    const freeQuotas = Math.max(0, lot.availableQuotas - reservedByCampaigns);
    return {
      ...lot,
      reservedByCampaigns,
      freeQuotas,
      campaignReservations: reservations
    };
  });
}

export function buildMockTreasurySummary(
  lots: readonly QuotaLotDto[],
  campaigns: readonly Campaign[]
): TreasurySummaryDto {
  const inTreasury = lots
    .filter((l) => l.ownerType === 'Treasury' && l.status !== 'Cancelled')
    .reduce((sum, l) => sum + l.totalQuotas, 0);
  const distributed = lots
    .filter((l) => l.ownerType === 'Partner' && l.status !== 'Cancelled')
    .reduce((sum, l) => sum + l.totalQuotas, 0);
  const totalAuthorized = inTreasury + distributed;
  const unreservedTreasury = computeAvailableForUnbound(lots, campaigns);
  const reserved = Math.max(0, inTreasury - unreservedTreasury);

  return {
    totalAuthorized,
    inTreasury,
    distributed,
    reserved,
    unreservedTreasury
  };
}

export function validateLotAllocations(
  totalQuotas: number,
  allocations: readonly CampaignLotAllocationInput[],
  lots: readonly QuotaLotDto[],
  campaigns: readonly Campaign[],
  excludeCampaignId?: string | null
): LotAllocationValidationResult {
  if (allocations.length === 0) {
    return { valid: true, code: null, message: null };
  }

  const seen = new Set<string>();
  let sum = 0;

  for (const item of allocations) {
    if (seen.has(item.lotId)) {
      return {
        valid: false,
        code: 'campaign.lot_duplicate',
        message: `Lot ${item.lotId} cannot be bound more than once.`
      };
    }
    seen.add(item.lotId);

    if (!Number.isInteger(item.allocatedQuotas) || item.allocatedQuotas <= 0) {
      return {
        valid: false,
        code: 'campaign.lot_invalid_quantity',
        message: `Allocated quotas for ${item.lotId} must be a whole number greater than zero.`
      };
    }

    const lot = lots.find((l) => l.id === item.lotId);
    if (!lot || lot.ownerType !== 'Treasury') {
      return {
        valid: false,
        code: 'campaign.lot_not_treasury',
        message: `Lot ${item.lotId} is not a Treasury quota lot.`
      };
    }

    if (lot.status !== 'Active') {
      return {
        valid: false,
        code: 'campaign.lot_not_active',
        message: `Lot ${item.lotId} is ${lot.status === 'Exhausted' ? 'Depleted' : lot.status} and cannot be bound.`
      };
    }

    const free = computeLotFreeQuotas(lot, campaigns, excludeCampaignId);
    if (item.allocatedQuotas > free) {
      return {
        valid: false,
        code: 'campaign.lot_insufficient_free',
        message: `Lot ${item.lotId} only has ${free.toLocaleString('en-US')} free quotas available.`
      };
    }

    sum += item.allocatedQuotas;
  }

  if (sum !== totalQuotas) {
    return {
      valid: false,
      code: 'campaign.lot_allocation_mismatch',
      message: `Bound lot allocations (${sum.toLocaleString('en-US')}) must equal Total Quotas (${totalQuotas.toLocaleString('en-US')}).`
    };
  }

  return { valid: true, code: null, message: null };
}

export function buildBoundLotsFromInputs(
  allocations: readonly CampaignLotAllocationInput[],
  lots: readonly QuotaLotDto[]
): CampaignBoundLotDto[] {
  return allocations
    .filter((a) => a.allocatedQuotas > 0)
    .map((a) => {
      const lot = lots.find((l) => l.id === a.lotId);
      return {
        lotId: a.lotId,
        origin: lot?.origin ?? 'Founding',
        acquisitionDate: lot?.acquisitionDate ?? '2026-01-01',
        allocatedQuotas: a.allocatedQuotas,
        consumedQuotas: 0,
        remainingQuotas: a.allocatedQuotas
      };
    });
}

export function buildMockCampaignDetail(campaignId: string): CampaignDetail | null {
  const campaign =
    MOCK_PROTO_CAMPAIGNS.find((c) => c.id === campaignId) ?? MOCK_PROTO_CAMPAIGNS[1];
  if (!campaign) {
    return null;
  }
  return {
    campaign,
    companyTotalAuthorized: 60000,
    partnerCurrentQuotas: 12000,
    existingPendingRequest: null
  };
}
