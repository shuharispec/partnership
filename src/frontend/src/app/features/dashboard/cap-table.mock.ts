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

export const CAP_TABLE_MOCK_DATA: CapTableSummary = {
  totalAuthorized: 100000,
  inTreasury: 35000,
  distributed: 65000,
  entries: [
    {
      partnerId: 'p-001',
      partnerName: 'Ana Paula Mendes',
      partnerType: 'Ativo',
      quotas: 25000,
      percentage: 25.0,
      status: 'Active'
    },
    {
      partnerId: 'p-002',
      partnerName: 'Carlos Eduardo Silva',
      partnerType: 'Ativo',
      quotas: 20000,
      percentage: 20.0,
      status: 'Active'
    },
    {
      partnerId: 'p-003',
      partnerName: 'Mariana Costa Ferreira',
      partnerType: 'Eletivo',
      quotas: 12000,
      percentage: 12.0,
      status: 'Active'
    },
    {
      partnerId: 'p-004',
      partnerName: 'Rafael Augusto Lima',
      partnerType: 'Eletivo',
      quotas: 8000,
      percentage: 8.0,
      status: 'Pending'
    }
  ]
};
