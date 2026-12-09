import { CampaignStatus } from './campaign.models';

export type AdhesionStatus = 'Pending' | 'Approved' | 'Rejected';

export interface AdhesionQueueItem {
  readonly id: string;
  readonly campaignId: string;
  readonly campaignName: string;
  readonly campaignStatus: CampaignStatus;
  readonly campaignRemainingQuotas: number;
  readonly partnerId: string;
  readonly partnerName: string;
  readonly requestedQuotas: number;
  readonly unitPrice: number;
  readonly totalAmount: number;
  readonly status: AdhesionStatus;
  readonly rejectionReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AdhesionQueueSummary {
  readonly pendingCount: number;
  readonly approvedCount: number;
  readonly rejectedCount: number;
  readonly pendingQuotas: number;
  readonly pendingAmount: number;
  readonly items: readonly AdhesionQueueItem[];
}
