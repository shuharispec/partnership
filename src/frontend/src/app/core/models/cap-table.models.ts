export type CapTablePartnerType = 'Ativo' | 'Eletivo';
export type CapTablePartnerStatus = 'Active' | 'Pending';

export interface CapTableEntry {
  partnerId: string;
  partnerName: string;
  partnerType: CapTablePartnerType;
  quotas: number;
  percentage: number;
  status: CapTablePartnerStatus;
}

export interface CapTableSummary {
  totalAuthorized: number;
  inTreasury: number;
  distributed: number;
  entries: CapTableEntry[];
}
