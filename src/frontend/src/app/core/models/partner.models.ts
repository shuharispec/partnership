export type PartnerTier = 'Bronze' | 'Silver' | 'Gold';

export type PartnerStatus = 'Pending' | 'Active' | 'Suspended';

export const PARTNER_TIERS: readonly PartnerTier[] = ['Bronze', 'Silver', 'Gold'];
export const PARTNER_STATUSES: readonly PartnerStatus[] = ['Pending', 'Active', 'Suspended'];

export interface Partner {
  id: string;
  name: string;
  taxId: string;
  email: string;
  tier: PartnerTier;
  status: PartnerStatus;
  createdAt: string;
  updatedAt: string;
  userId?: string;
  personId?: string;
}

export interface PersonSummary {
  id: string;
  name: string;
  taxId: string;
  email: string;
  userId: string;
  roles: string[];
  partnerId: string | null;
  partnerTier?: PartnerTier | null;
  partnerStatus?: PartnerStatus | null;
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface CreatePartnerRequest {
  personId: string;
  tier: PartnerTier;
  status?: PartnerStatus;
}

export interface UpdatePartnerRequest {
  name: string;
  taxId: string;
  email: string;
  tier: PartnerTier;
  status: PartnerStatus;
}

export interface PartnerListParams {
  search?: string;
  tier?: PartnerTier | '';
  status?: PartnerStatus | '';
  page?: number;
  pageSize?: number;
}

export interface ProblemDetails {
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
  errorCodes?: Record<string, string[]>;
}

export interface ParsedApiError {
  status: number;
  message: string;
  code?: string;
  fieldErrors: Record<string, string[]>;
  fieldErrorCodes?: Record<string, string[]>;
}
