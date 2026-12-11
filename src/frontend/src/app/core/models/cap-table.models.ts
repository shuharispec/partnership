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

export type CapTableLedgerEventType =
  | 'Intake'
  | 'WriteOff'
  | 'AdhesionAllocation'
  | 'Transfer'
  | 'Split';

export type CapTableEvolutionRange = '30d' | '90d' | '12m' | 'all';

export interface CapTableLedgerEntry {
  id: string;
  sequenceNumber: number;
  eventType: CapTableLedgerEventType;
  occurredAt: string; // ISO-8601 UTC
  effectiveDate: string | null; // YYYY-MM-DD (informational, e.g., Intake AcquisitionDate)
  actorUserId: string | null;
  actorDisplayName: string;
  sourceLotId: string | null;
  targetLotId: string | null;
  partnerId: string | null;
  partnerName: string | null;
  quantity: number;
  unitValue: number | null;
  referenceType: string;
  referenceId: string | null;
  notes: string | null;
  totalAuthorizedBefore: number;
  inTreasuryBefore: number;
  distributedBefore: number;
  totalAuthorizedAfter: number;
  inTreasuryAfter: number;
  distributedAfter: number;
}

export interface CapTableEvolutionPoint {
  date: string; // YYYY-MM-DD (UTC)
  totalAuthorized: number;
  inTreasury: number;
  distributed: number;
  eventCount: number;
}

export interface CapTableEvolutionResponse {
  range: CapTableEvolutionRange;
  fromDate: string;
  toDate: string;
  points: CapTableEvolutionPoint[];
}

export interface CapTableLedgerFilter {
  eventType: CapTableLedgerEventType | 'All';
  partnerId: string | null;
  from: string | null;
  to: string | null;
  search: string;
}

export interface PagedCapTableLedgerResponse {
  items: CapTableLedgerEntry[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}
