export type CampaignStatus = 'Draft' | 'Active' | 'Closed';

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
