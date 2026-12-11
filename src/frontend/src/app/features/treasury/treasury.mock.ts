import { QuotaLotDto } from '../../core/models/treasury.models';

export const MOCK_RESERVED_BY_ACTIVE_CAMPAIGNS = 1500;

export function createInitialTreasuryMocks(): QuotaLotDto[] {
  return [
    {
      id: 'lot-001',
      ownerType: 'Treasury',
      partnerId: null,
      partnerName: null,
      totalQuotas: 4500,
      availableQuotas: 3000,
      lockedQuotas: 0,
      inNegotiationQuotas: 1500,
      unitAccountingValue: 10.0,
      acquisitionDate: '2026-01-15',
      origin: 'Founding',
      status: 'Active',
      notes: 'Initial authorized founding treasury lot.',
      createdAt: '2026-01-15T10:00:00Z',
      updatedAt: '2026-11-20T14:30:00Z'
    },
    {
      id: 'lot-002',
      ownerType: 'Treasury',
      partnerId: null,
      partnerName: null,
      totalQuotas: 2000,
      availableQuotas: 2000,
      lockedQuotas: 0,
      inNegotiationQuotas: 0,
      unitAccountingValue: 14.5,
      acquisitionDate: '2026-09-01',
      origin: 'CapitalIncrease',
      status: 'Active',
      notes: 'Q3 authorized capital expansion approved by board.',
      createdAt: '2026-09-01T09:00:00Z',
      updatedAt: '2026-09-01T09:00:00Z'
    },
    {
      id: 'lot-003',
      ownerType: 'Partner',
      partnerId: 'partner-101',
      partnerName: 'Ana Clara Mendes',
      totalQuotas: 2500,
      availableQuotas: 1500,
      lockedQuotas: 1000,
      inNegotiationQuotas: 0,
      unitAccountingValue: 10.0,
      acquisitionDate: '2026-02-10',
      origin: 'Founding',
      status: 'Active',
      notes: 'Founding partner allocation (40% locked under 24m vesting).',
      createdAt: '2026-02-10T11:15:00Z',
      updatedAt: '2026-02-10T11:15:00Z'
    },
    {
      id: 'lot-004',
      ownerType: 'Partner',
      partnerId: 'partner-102',
      partnerName: 'Bruno Henrique Costa',
      totalQuotas: 1000,
      availableQuotas: 1000,
      lockedQuotas: 0,
      inNegotiationQuotas: 0,
      unitAccountingValue: 12.0,
      acquisitionDate: '2026-05-18',
      origin: 'CapitalIncrease',
      status: 'Active',
      notes: 'Series A partner subscription.',
      createdAt: '2026-05-18T16:00:00Z',
      updatedAt: '2026-05-18T16:00:00Z'
    },
    {
      id: 'lot-005',
      ownerType: 'Treasury',
      partnerId: null,
      partnerName: null,
      totalQuotas: 0,
      availableQuotas: 0,
      lockedQuotas: 0,
      inNegotiationQuotas: 0,
      unitAccountingValue: 10.0,
      acquisitionDate: '2026-03-04',
      origin: 'Adjustment',
      status: 'Cancelled',
      notes:
        'Temporary administrative reserve.\n[2026-04-02T12:00:00Z] Write-off -500: Reconciled duplicate founding entry.',
      createdAt: '2026-03-04T08:30:00Z',
      updatedAt: '2026-04-02T12:00:00Z'
    }
  ];
}
