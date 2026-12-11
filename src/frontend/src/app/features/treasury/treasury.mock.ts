import {
  LotTransferEventType,
  LotTransferRequest,
  QuotaLotDto,
  TreasurySummaryDto
} from '../../core/models/treasury.models';

export interface MockPartnerOption {
  id: string;
  name: string;
  email: string;
}

export const MOCK_ACTIVE_CAMPAIGN_RESERVED = 5_000;

export const MOCK_TREASURY_PARTNERS: readonly MockPartnerOption[] = [
  { id: 'partner-ana', name: 'Ana Paula Mendes', email: 'ana.mendes@partnership.local' },
  { id: 'partner-carlos', name: 'Carlos Eduardo Silva', email: 'carlos.silva@partnership.local' },
  { id: 'partner-mariana', name: 'Mariana Costa', email: 'mariana.costa@partnership.local' },
  { id: 'partner-rafael', name: 'Rafael Oliveira', email: 'rafael.oliveira@partnership.local' }
];

export function createInitialMockTreasuryLots(): QuotaLotDto[] {
  return [
    {
      id: 'LOT-TRS-001',
      ownerType: 'Treasury',
      partnerId: null,
      partnerName: null,
      totalQuotas: 35_000,
      availableQuotas: 35_000,
      lockedQuotas: 0,
      inNegotiationQuotas: 0,
      unitAccountingValue: 10.0,
      acquisitionDate: '2025-01-15',
      origin: 'Founding',
      status: 'Active',
      notes: 'Initial founding treasury stock.',
      parentLotId: null,
      createdAt: '2025-01-15T12:00:00Z',
      updatedAt: '2025-01-15T12:00:00Z'
    },
    {
      id: 'LOT-TRS-002',
      ownerType: 'Treasury',
      partnerId: null,
      partnerName: null,
      totalQuotas: 15_000,
      availableQuotas: 15_000,
      lockedQuotas: 0,
      inNegotiationQuotas: 0,
      unitAccountingValue: 14.5,
      acquisitionDate: '2026-06-01',
      origin: 'CapitalIncrease',
      status: 'Active',
      notes: 'Series A capital increase reserve.',
      parentLotId: null,
      createdAt: '2026-06-01T10:00:00Z',
      updatedAt: '2026-06-01T10:00:00Z'
    },
    {
      id: 'LOT-PRT-001',
      ownerType: 'Partner',
      partnerId: 'partner-ana',
      partnerName: 'Ana Paula Mendes',
      totalQuotas: 10_000,
      availableQuotas: 7_000,
      lockedQuotas: 3_000,
      inNegotiationQuotas: 0,
      unitAccountingValue: 10.0,
      acquisitionDate: '2025-03-10',
      origin: 'Founding',
      status: 'Active',
      notes: 'Founder equity lot (3,000 quotas under lock-up).',
      parentLotId: null,
      createdAt: '2025-03-10T14:00:00Z',
      updatedAt: '2025-03-10T14:00:00Z'
    },
    {
      id: 'LOT-PRT-002',
      ownerType: 'Partner',
      partnerId: 'partner-carlos',
      partnerName: 'Carlos Eduardo Silva',
      totalQuotas: 12_000,
      availableQuotas: 12_000,
      lockedQuotas: 0,
      inNegotiationQuotas: 0,
      unitAccountingValue: 10.0,
      acquisitionDate: '2025-03-10',
      origin: 'Founding',
      status: 'Active',
      notes:
        'Founder equity lot.\n[2026-09-12T15:30:00Z] Split -3000 -> child LOT-PRT-003 (Mariana Costa): Strategic partner grant.',
      parentLotId: null,
      createdAt: '2025-03-10T14:00:00Z',
      updatedAt: '2026-09-12T15:30:00Z'
    },
    {
      id: 'LOT-PRT-003',
      ownerType: 'Partner',
      partnerId: 'partner-mariana',
      partnerName: 'Mariana Costa',
      totalQuotas: 3_000,
      availableQuotas: 3_000,
      lockedQuotas: 0,
      inNegotiationQuotas: 0,
      unitAccountingValue: 10.0,
      acquisitionDate: '2025-03-10',
      origin: 'Founding',
      status: 'Active',
      notes: '[2026-09-12T15:30:00Z] Split from LOT-PRT-002: Strategic partner grant.',
      parentLotId: 'LOT-PRT-002',
      createdAt: '2026-09-12T15:30:00Z',
      updatedAt: '2026-09-12T15:30:00Z'
    }
  ];
}

export function computeTreasurySummary(
  lots: readonly QuotaLotDto[],
  activeCampaignReserved: number = MOCK_ACTIVE_CAMPAIGN_RESERVED
): TreasurySummaryDto {
  const activeOrExhausted = lots.filter((l) => l.status !== 'Cancelled');
  const totalAuthorized = activeOrExhausted.reduce((sum, l) => sum + l.totalQuotas, 0);
  const inTreasury = activeOrExhausted
    .filter((l) => l.ownerType === 'Treasury')
    .reduce((sum, l) => sum + l.totalQuotas, 0);
  const distributed = activeOrExhausted
    .filter((l) => l.ownerType === 'Partner')
    .reduce((sum, l) => sum + l.totalQuotas, 0);
  const treasuryAvailable = activeOrExhausted
    .filter((l) => l.ownerType === 'Treasury' && l.status === 'Active')
    .reduce((sum, l) => sum + l.availableQuotas, 0);
  const reserved =
    activeOrExhausted.reduce((sum, l) => sum + l.lockedQuotas + l.inNegotiationQuotas, 0) +
    activeCampaignReserved;
  const unreservedTreasury = Math.max(0, treasuryAvailable - activeCampaignReserved);

  return {
    totalAuthorized,
    inTreasury,
    distributed,
    reserved,
    unreservedTreasury
  };
}

export interface MockTransferOutcome {
  ok: true;
  lots: QuotaLotDto[];
  sourceLot: QuotaLotDto;
  targetLot: QuotaLotDto;
  eventType: LotTransferEventType;
}

export interface MockTransferError {
  ok: false;
  code: string;
  message: string;
}

export function applyMockLotTransfer(
  lots: readonly QuotaLotDto[],
  lotId: string,
  request: LotTransferRequest,
  partners: readonly MockPartnerOption[] = MOCK_TREASURY_PARTNERS,
  unreservedTreasury: number = Number.MAX_SAFE_INTEGER,
  nowIso: string = new Date().toISOString()
): MockTransferOutcome | MockTransferError {
  const source = lots.find((l) => l.id === lotId);
  if (!source) {
    return { ok: false, code: 'quotalot.not_found', message: `Quota lot '${lotId}' was not found.` };
  }
  if (source.status !== 'Active') {
    return { ok: false, code: 'quotalot.not_active', message: 'Transfer is only permitted on Active quota lots.' };
  }
  if (!Number.isInteger(request.quantity) || request.quantity <= 0) {
    return { ok: false, code: 'quotalot.invalid_transfer_quantity', message: 'Transfer quantity must be greater than zero.' };
  }
  if (request.quantity > source.availableQuotas) {
    return {
      ok: false,
      code: 'quotalot.insufficient_available',
      message: `Cannot transfer ${request.quantity} quotas because only ${source.availableQuotas} are available.`
    };
  }
  const trimmedReason = request.reason.trim();
  if (trimmedReason.length < 5 || trimmedReason.length > 500) {
    return {
      ok: false,
      code: 'quotalot.invalid_transfer_reason',
      message: 'Transfer justification must be between 5 and 500 characters.'
    };
  }

  let targetPartnerName: string | null = null;
  if (request.targetOwnerType === 'Partner') {
    const partner = partners.find((p) => p.id === request.targetPartnerId);
    if (!partner) {
      return { ok: false, code: 'partner.not_found', message: 'Selected target partner was not found.' };
    }
    targetPartnerName = partner.name;
  }

  const sameHolder =
    source.ownerType === request.targetOwnerType &&
    (source.ownerType === 'Treasury' || source.partnerId === request.targetPartnerId);
  if (sameHolder) {
    return { ok: false, code: 'quotalot.same_holder', message: 'Target holder must differ from current holder.' };
  }

  if (source.ownerType === 'Treasury' && request.quantity > unreservedTreasury) {
    return {
      ok: false,
      code: 'treasury.reserved_by_active_campaigns',
      message: `Cannot transfer ${request.quantity} quotas because only ${unreservedTreasury} unreserved Treasury quotas remain outside active campaigns.`
    };
  }

  const fromLabel = source.ownerType === 'Treasury' ? 'Treasury' : source.partnerName ?? 'Partner';
  const toLabel = request.targetOwnerType === 'Treasury' ? 'Treasury' : targetPartnerName ?? 'Partner';

  // Full transfer in-place ONLY when quantity === totalQuotas
  if (request.quantity === source.totalQuotas) {
    const entry = `[${nowIso}] Transfer ${request.quantity} ${fromLabel} -> ${toLabel}: ${trimmedReason}`;
    const updated: QuotaLotDto = {
      ...source,
      ownerType: request.targetOwnerType,
      partnerId: request.targetOwnerType === 'Partner' ? request.targetPartnerId : null,
      partnerName: targetPartnerName,
      notes: source.notes ? `${source.notes}\n${entry}` : entry,
      updatedAt: nowIso
    };
    return {
      ok: true,
      lots: lots.map((l) => (l.id === source.id ? updated : l)),
      sourceLot: updated,
      targetLot: updated,
      eventType: 'Transfer'
    };
  }

  // Partial transfer -> Split into a new child lot
  const childId = `LOT-SPL-${String(lots.length + 1).padStart(3, '0')}`;
  const sourceEntry = `[${nowIso}] Split -${request.quantity} -> child ${childId} (${toLabel}): ${trimmedReason}`;
  const childEntry = `[${nowIso}] Split from ${source.id}: ${trimmedReason}`;

  const updatedSource: QuotaLotDto = {
    ...source,
    totalQuotas: source.totalQuotas - request.quantity,
    availableQuotas: source.availableQuotas - request.quantity,
    notes: source.notes ? `${source.notes}\n${sourceEntry}` : sourceEntry,
    updatedAt: nowIso
  };

  const childLot: QuotaLotDto = {
    id: childId,
    ownerType: request.targetOwnerType,
    partnerId: request.targetOwnerType === 'Partner' ? request.targetPartnerId : null,
    partnerName: targetPartnerName,
    totalQuotas: request.quantity,
    availableQuotas: request.quantity,
    lockedQuotas: 0,
    inNegotiationQuotas: 0,
    unitAccountingValue: source.unitAccountingValue,
    acquisitionDate: source.acquisitionDate,
    origin: source.origin,
    status: 'Active',
    notes: childEntry,
    parentLotId: source.id,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  return {
    ok: true,
    lots: [childLot, ...lots.map((l) => (l.id === source.id ? updatedSource : l))],
    sourceLot: updatedSource,
    targetLot: childLot,
    eventType: 'Split'
  };
}

export function getChildLots(lots: readonly QuotaLotDto[], parentLotId: string): QuotaLotDto[] {
  return lots.filter((l) => l.parentLotId === parentLotId);
}
