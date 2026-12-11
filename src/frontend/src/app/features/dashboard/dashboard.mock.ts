import {
  CapTableEvolutionPoint,
  CapTableEvolutionRange,
  CapTableLedgerEntry,
  CapTableLedgerFilter,
  CapTableSummary
} from '../../core/models/cap-table.models';

export const MOCK_CAP_TABLE_SUMMARY: CapTableSummary = {
  totalAuthorized: 115000,
  inTreasury: 50000,
  distributed: 65000,
  entries: [
    {
      partnerId: '11111111-1111-1111-1111-111111111111',
      partnerName: 'Ana Paula Mendes',
      partnerType: 'Ativo',
      quotas: 25000,
      percentage: 21.74,
      status: 'Active'
    },
    {
      partnerId: '22222222-2222-2222-2222-222222222222',
      partnerName: 'Carlos Eduardo Silva',
      partnerType: 'Ativo',
      quotas: 20000,
      percentage: 17.39,
      status: 'Active'
    },
    {
      partnerId: '33333333-3333-3333-3333-333333333333',
      partnerName: 'Mariana Costa Ferreira',
      partnerType: 'Eletivo',
      quotas: 12000,
      percentage: 10.43,
      status: 'Active'
    },
    {
      partnerId: '44444444-4444-4444-4444-444444444444',
      partnerName: 'Rafael Augusto Lima',
      partnerType: 'Eletivo',
      quotas: 8000,
      percentage: 6.96,
      status: 'Pending'
    }
  ]
};

/**
 * Chronologically consistent append-only mock ledger entries whose final snapshot
 * matches MOCK_CAP_TABLE_SUMMARY (115,000 authorized = 50,000 treasury + 65,000 distributed).
 */
export const MOCK_LEDGER_ENTRIES: readonly CapTableLedgerEntry[] = [
  {
    id: 'ledg-0001-founding',
    sequenceNumber: 1,
    eventType: 'Intake',
    occurredAt: '2026-08-20T12:00:00Z',
    effectiveDate: '2026-08-15',
    actorUserId: null,
    actorDisplayName: 'System Seed',
    sourceLotId: null,
    targetLotId: 'lot-treasury-0001',
    partnerId: null,
    partnerName: null,
    quantity: 100000,
    unitValue: 10.0,
    referenceType: 'SeedBaseline',
    referenceId: 'lot-treasury-0001',
    notes: 'Founding authorized capital stock registered in Treasury.',
    totalAuthorizedBefore: 0,
    inTreasuryBefore: 0,
    distributedBefore: 0,
    totalAuthorizedAfter: 100000,
    inTreasuryAfter: 100000,
    distributedAfter: 0
  },
  {
    id: 'ledg-0002-ana',
    sequenceNumber: 2,
    eventType: 'AdhesionAllocation',
    occurredAt: '2026-09-18T14:15:00Z',
    effectiveDate: null,
    actorUserId: 'admin-0001',
    actorDisplayName: 'Wladimir Lotufo Filho',
    sourceLotId: null,
    targetLotId: null,
    partnerId: '11111111-1111-1111-1111-111111111111',
    partnerName: 'Ana Paula Mendes',
    quantity: 25000,
    unitValue: 10.0,
    referenceType: 'AdhesionRequest',
    referenceId: 'adh-2026-0001',
    notes: 'Approved founding partner adhesion under Q3 Equity Program.',
    totalAuthorizedBefore: 100000,
    inTreasuryBefore: 100000,
    distributedBefore: 0,
    totalAuthorizedAfter: 100000,
    inTreasuryAfter: 75000,
    distributedAfter: 25000
  },
  {
    id: 'ledg-0003-carlos',
    sequenceNumber: 3,
    eventType: 'AdhesionAllocation',
    occurredAt: '2026-09-18T16:40:00Z',
    effectiveDate: null,
    actorUserId: 'admin-0001',
    actorDisplayName: 'Wladimir Lotufo Filho',
    sourceLotId: null,
    targetLotId: null,
    partnerId: '22222222-2222-2222-2222-222222222222',
    partnerName: 'Carlos Eduardo Silva',
    quantity: 20000,
    unitValue: 10.0,
    referenceType: 'AdhesionRequest',
    referenceId: 'adh-2026-0002',
    notes: 'Approved executive partner allocation under Q3 Equity Program.',
    totalAuthorizedBefore: 100000,
    inTreasuryBefore: 75000,
    distributedBefore: 25000,
    totalAuthorizedAfter: 100000,
    inTreasuryAfter: 55000,
    distributedAfter: 45000
  },
  {
    id: 'ledg-0004-mariana',
    sequenceNumber: 4,
    eventType: 'AdhesionAllocation',
    occurredAt: '2026-10-14T11:20:00Z',
    effectiveDate: null,
    actorUserId: 'admin-0001',
    actorDisplayName: 'Wladimir Lotufo Filho',
    sourceLotId: null,
    targetLotId: null,
    partnerId: '33333333-3333-3333-3333-333333333333',
    partnerName: 'Mariana Costa Ferreira',
    quantity: 12000,
    unitValue: 11.5,
    referenceType: 'AdhesionRequest',
    referenceId: 'adh-2026-0003',
    notes: 'Approved Q4 Elective Partner adhesion cycle.',
    totalAuthorizedBefore: 100000,
    inTreasuryBefore: 55000,
    distributedBefore: 45000,
    totalAuthorizedAfter: 100000,
    inTreasuryAfter: 43000,
    distributedAfter: 57000
  },
  {
    id: 'ledg-0005-intake-cap',
    sequenceNumber: 5,
    eventType: 'Intake',
    occurredAt: '2026-11-05T15:00:00Z',
    effectiveDate: '2026-10-31',
    actorUserId: 'admin-0001',
    actorDisplayName: 'Wladimir Lotufo Filho',
    sourceLotId: null,
    targetLotId: 'lot-treasury-0002',
    partnerId: null,
    partnerName: null,
    quantity: 20000,
    unitValue: 12.0,
    referenceType: 'QuotaLot',
    referenceId: 'lot-treasury-0002',
    notes: 'Board-approved Series A treasury expansion (effective Oct 31, 2026).',
    totalAuthorizedBefore: 100000,
    inTreasuryBefore: 43000,
    distributedBefore: 57000,
    totalAuthorizedAfter: 120000,
    inTreasuryAfter: 63000,
    distributedAfter: 57000
  },
  {
    id: 'ledg-0006-rafael',
    sequenceNumber: 6,
    eventType: 'AdhesionAllocation',
    occurredAt: '2026-11-22T18:10:00Z',
    effectiveDate: null,
    actorUserId: 'admin-0002',
    actorDisplayName: 'Camila Rocha (CFO)',
    sourceLotId: null,
    targetLotId: null,
    partnerId: '44444444-4444-4444-4444-444444444444',
    partnerName: 'Rafael Augusto Lima',
    quantity: 8000,
    unitValue: 12.0,
    referenceType: 'AdhesionRequest',
    referenceId: 'adh-2026-0004',
    notes: 'Approved Bronze tier adhesion after committee verification.',
    totalAuthorizedBefore: 120000,
    inTreasuryBefore: 63000,
    distributedBefore: 57000,
    totalAuthorizedAfter: 120000,
    inTreasuryAfter: 55000,
    distributedAfter: 65000
  },
  {
    id: 'ledg-0007-writeoff',
    sequenceNumber: 7,
    eventType: 'WriteOff',
    occurredAt: '2026-12-03T13:45:00Z',
    effectiveDate: null,
    actorUserId: 'admin-0002',
    actorDisplayName: 'Camila Rocha (CFO)',
    sourceLotId: 'lot-treasury-0002',
    targetLotId: null,
    partnerId: null,
    partnerName: null,
    quantity: 5000,
    unitValue: 12.0,
    referenceType: 'QuotaLot',
    referenceId: 'lot-treasury-0002',
    notes: 'Cancelled unallocated treasury buffer per Extraordinary General Meeting minute #2026-12.',
    totalAuthorizedBefore: 120000,
    inTreasuryBefore: 55000,
    distributedBefore: 65000,
    totalAuthorizedAfter: 115000,
    inTreasuryAfter: 50000,
    distributedAfter: 65000
  }
];

function toUtcDateOnly(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 10);
}

function addDaysUtc(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function buildMockEvolution(
  entries: readonly CapTableLedgerEntry[],
  range: CapTableEvolutionRange,
  todayUtc = '2026-12-11'
): CapTableEvolutionPoint[] {
  if (entries.length === 0) return [];

  const sorted = [...entries].sort((a, b) => {
    const cmp = a.occurredAt.localeCompare(b.occurredAt);
    return cmp !== 0 ? cmp : a.sequenceNumber - b.sequenceNumber;
  });

  let windowStart: string;
  if (range === '30d') {
    windowStart = addDaysUtc(todayUtc, -30);
  } else if (range === '90d') {
    windowStart = addDaysUtc(todayUtc, -90);
  } else if (range === '12m') {
    windowStart = addDaysUtc(todayUtc, -365);
  } else {
    windowStart = toUtcDateOnly(sorted[0].occurredAt);
  }

  const points: CapTableEvolutionPoint[] = [];

  // Opening carry-forward point from last event strictly before windowStart
  const prior = sorted.filter((e) => toUtcDateOnly(e.occurredAt) < windowStart);
  if (prior.length > 0) {
    const lastPrior = prior[prior.length - 1];
    points.push({
      date: windowStart,
      totalAuthorized: lastPrior.totalAuthorizedAfter,
      inTreasury: lastPrior.inTreasuryAfter,
      distributed: lastPrior.distributedAfter,
      eventCount: 0
    });
  }

  // Group in-window entries by UTC calendar day and take last snapshot per day
  const byDay = new Map<string, { last: CapTableLedgerEntry; count: number }>();
  for (const entry of sorted) {
    const day = toUtcDateOnly(entry.occurredAt);
    if (day < windowStart || day > todayUtc) continue;
    const existing = byDay.get(day);
    if (!existing) {
      byDay.set(day, { last: entry, count: 1 });
    } else {
      byDay.set(day, { last: entry, count: existing.count + 1 });
    }
  }

  for (const [day, bucket] of [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    // If windowStart already had a carry-forward point and also has events on windowStart, replace it
    if (points.length > 0 && points[points.length - 1].date === day) {
      points.pop();
    }
    points.push({
      date: day,
      totalAuthorized: bucket.last.totalAuthorizedAfter,
      inTreasury: bucket.last.inTreasuryAfter,
      distributed: bucket.last.distributedAfter,
      eventCount: bucket.count
    });
  }

  // Flat carry-forward endpoint to todayUtc if latest point predates todayUtc
  if (points.length > 0 && points[points.length - 1].date < todayUtc) {
    const latest = points[points.length - 1];
    points.push({
      date: todayUtc,
      totalAuthorized: latest.totalAuthorized,
      inTreasury: latest.inTreasury,
      distributed: latest.distributed,
      eventCount: 0
    });
  }

  return points;
}

export function filterMockLedger(
  entries: readonly CapTableLedgerEntry[],
  filter: CapTableLedgerFilter
): CapTableLedgerEntry[] {
  const search = filter.search.trim().toLowerCase();

  return [...entries]
    .filter((entry) => {
      if (filter.eventType !== 'All' && entry.eventType !== filter.eventType) {
        return false;
      }
      if (filter.partnerId && entry.partnerId !== filter.partnerId) {
        return false;
      }
      const day = toUtcDateOnly(entry.occurredAt);
      if (filter.from && day < filter.from) {
        return false;
      }
      if (filter.to && day > filter.to) {
        return false;
      }
      if (search) {
        const haystack = [
          entry.partnerName ?? '',
          entry.actorDisplayName,
          entry.referenceType,
          entry.referenceId ?? '',
          entry.notes ?? '',
          entry.eventType
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      const cmp = b.occurredAt.localeCompare(a.occurredAt);
      return cmp !== 0 ? cmp : b.sequenceNumber - a.sequenceNumber;
    });
}

function sanitizeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  // Neutralize CSV formula injection (Excel/Calc)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSafeLedgerCsv(entries: readonly CapTableLedgerEntry[], maxRows = 1000): string {
  const headers = [
    'Sequence',
    'OccurredAtUtc',
    'EffectiveDate',
    'EventType',
    'Partner',
    'Actor',
    'Quantity',
    'UnitValue',
    'TotalAuthorizedAfter',
    'InTreasuryAfter',
    'DistributedAfter',
    'ReferenceType',
    'ReferenceId',
    'Notes'
  ];

  const rows = entries.slice(0, maxRows).map((e) =>
    [
      e.sequenceNumber,
      e.occurredAt,
      e.effectiveDate ?? '',
      e.eventType,
      e.partnerName ?? '',
      e.actorDisplayName,
      e.quantity,
      e.unitValue ?? '',
      e.totalAuthorizedAfter,
      e.inTreasuryAfter,
      e.distributedAfter,
      e.referenceType,
      e.referenceId ?? '',
      e.notes ?? ''
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}
