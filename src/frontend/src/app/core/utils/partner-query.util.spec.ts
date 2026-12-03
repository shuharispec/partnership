import { describe, expect, it } from 'vitest';
import { buildPartnerQueryRecord } from './partner-query.util';

describe('buildPartnerQueryRecord', () => {
  it('serializes trimmed search, tier, status, and pagination parameters', () => {
    const query = buildPartnerQueryRecord({
      search: '  acme  ',
      tier: 'Gold',
      status: 'Active',
      page: 2,
      pageSize: 10
    });

    expect(query).toEqual({
      search: 'acme',
      tier: 'Gold',
      status: 'Active',
      page: '2',
      pageSize: '10'
    });
  });

  it('omits empty or undefined filters', () => {
    const query = buildPartnerQueryRecord({
      search: '   ',
      tier: '',
      status: ''
    });

    expect(query).toEqual({});
  });
});
