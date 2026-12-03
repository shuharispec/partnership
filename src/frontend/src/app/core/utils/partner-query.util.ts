import { PartnerListParams } from '../models/partner.models';

export function buildPartnerQueryRecord(params: PartnerListParams): Record<string, string> {
  const query: Record<string, string> = {};

  if (params.search && params.search.trim().length > 0) {
    query['search'] = params.search.trim();
  }
  if (params.tier) {
    query['tier'] = params.tier;
  }
  if (params.status) {
    query['status'] = params.status;
  }
  if (params.page && params.page >= 1) {
    query['page'] = String(params.page);
  }
  if (params.pageSize && params.pageSize >= 1) {
    query['pageSize'] = String(params.pageSize);
  }

  return query;
}
