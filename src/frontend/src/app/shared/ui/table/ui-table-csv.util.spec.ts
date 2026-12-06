import { describe, expect, it } from 'vitest';
import { buildCsvContent } from './ui-table-csv.util';

describe('ui-table-csv.util', () => {
  it('builds RFC 4180 CSV with header and proper quoting', () => {
    const csv = buildCsvContent(
      [
        { name: 'Acme, "Logistics"', taxId: '12345678000199', tier: 'Gold' },
        { name: 'Beta Corp', taxId: null, tier: 'Silver' }
      ],
      [
        { key: 'name', header: 'Partner' },
        { key: 'taxId', header: 'Tax ID' },
        { key: 'tier', header: 'Tier' }
      ]
    );

    expect(csv).toBe(
      'Partner,Tax ID,Tier\r\n"Acme, ""Logistics""",12345678000199,Gold\r\nBeta Corp,,Silver'
    );
  });
});
