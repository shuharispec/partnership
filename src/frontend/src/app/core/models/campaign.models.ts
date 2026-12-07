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
