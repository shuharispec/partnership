export type QuotaLotOwnerType = 'Treasury' | 'Partner';

export type QuotaLotOrigin =
  | 'Founding'
  | 'CapitalIncrease'
  | 'Buyback'
  | 'Adjustment'
  | 'Other';

export type QuotaLotStatus = 'Active' | 'Exhausted' | 'Cancelled';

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
  createdAt: string;
  updatedAt: string;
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
