import { QuotaLotOrigin } from './treasury.models';

export type CampaignStatus = 'Draft' | 'Active' | 'Closed';

export interface CampaignLotAllocationInput {
  lotId: string;
  allocatedQuotas: number;
}

export interface CampaignBoundLotDto {
  lotId: string;
  origin: QuotaLotOrigin;
  acquisitionDate: string; // ISO YYYY-MM-DD
  allocatedQuotas: number;
  consumedQuotas: number;
  remainingQuotas: number;
}

export interface Campaign {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  totalQuotas: number;
  remainingQuotas: number;
  unitPrice: number;
  vestingMonths: number;
  lockUpMonths: number;
  status: CampaignStatus;
  isLotBound?: boolean;
  boundLotCount?: number;
  boundLots?: readonly CampaignBoundLotDto[];
}

export interface CampaignsSummary {
  items: Campaign[];
  availableInTreasury: number;
}

export interface UpsertCampaignRequest {
  name: string;
  startDate: string;
  endDate: string;
  totalQuotas: number;
  unitPrice: number;
  vestingMonths: number;
  lockUpMonths: number;
  lotAllocations?: readonly CampaignLotAllocationInput[] | null;
}

export type AdhesionStatus = 'Pending' | 'Approved' | 'Rejected';

export interface AdhesionRequest {
  id: string;
  campaignId: string;
  userId: string;
  partnerName: string;
  requestedQuotas: number;
  unitPrice: number;
  totalAmount: number;
  status: AdhesionStatus;
  rejectionReason?: string | null;
  createdAt: string;
}

export interface CampaignDetail {
  campaign: Campaign;
  companyTotalAuthorized: number;
  partnerCurrentQuotas: number;
  existingPendingRequest: AdhesionRequest | null;
}

export interface SubmitAdhesionRequest {
  requestedQuotas: number;
}
