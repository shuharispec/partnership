export type QuotaLotOwnerType = 'Treasury' | 'Partner';

export type QuotaLotOrigin =
  | 'Founding'
  | 'CapitalIncrease'
  | 'Buyback'
  | 'Adjustment'
  | 'Other';

export type QuotaLotStatus = 'Active' | 'Exhausted' | 'Cancelled';

export interface CampaignLotReservationDto {
  campaignId: string;
  campaignName: string;
  campaignStatus: 'Draft' | 'Active' | 'Closed';
  allocatedQuotas: number;
  consumedQuotas: number;
  remainingQuotas: number;
}

export interface QuotaLotDto {
  id: string;
  ownerType: QuotaLotOwnerType;
  partnerId: string | null;
  partnerName: string | null;
  totalQuotas: number;
  availableQuotas: number;
  lockedQuotas: number;
  inNegotiationQuotas: number;
  unitAccountingValue: number;
  acquisitionDate: string; // ISO YYYY-MM-DD
  origin: QuotaLotOrigin;
  status: QuotaLotStatus;
  notes: string | null;
  parentLotId?: string | null;
  childLotIds?: readonly string[];
  reservedByCampaigns?: number;
  freeQuotas?: number;
  campaignReservations?: readonly CampaignLotReservationDto[];
  createdAt: string;
  updatedAt: string;
}

export type LotTransferEventType = 'Transfer' | 'Split';

export interface LotTransferRequest {
  quantity: number;
  targetOwnerType: QuotaLotOwnerType;
  targetPartnerId: string | null;
  reason: string;
}

export interface LotTransferResultDto {
  sourceLot: QuotaLotDto;
  targetLot: QuotaLotDto;
  eventType: LotTransferEventType;
  ledgerEntryId: string;
}

export interface TreasurySummaryDto {
  totalAuthorized: number;
  inTreasury: number;
  distributed: number;
  reserved: number;
  unreservedTreasury: number;
}

export interface TreasuryLotsResponseDto {
  summary: TreasurySummaryDto;
  lots: QuotaLotDto[];
}

export interface TreasuryIntakeRequest {
  totalQuotas: number;
  unitAccountingValue: number;
  acquisitionDate: string;
  origin: QuotaLotOrigin;
  notes: string | null;
}

export interface TreasuryWriteOffRequest {
  quantity: number;
  reason: string;
}
