import { describe, expect, it } from 'vitest';
import { createInitialApprovalMocks } from './approvals.mock';

describe('approvals.mock', () => {
  it('provides pending, approved, rejected, insufficient-balance, and closed-campaign scenarios', () => {
    const items = createInitialApprovalMocks();

    expect(items.length).toBeGreaterThanOrEqual(5);
    expect(items.some((i) => i.status === 'Pending' && i.campaignStatus === 'Active' && i.requestedQuotas <= i.campaignRemainingQuotas)).toBe(true);
    expect(items.some((i) => i.status === 'Pending' && i.requestedQuotas > i.campaignRemainingQuotas)).toBe(true);
    expect(items.some((i) => i.status === 'Pending' && i.campaignStatus === 'Closed')).toBe(true);
    expect(items.some((i) => i.status === 'Approved')).toBe(true);
    expect(items.some((i) => i.status === 'Rejected' && Boolean(i.rejectionReason))).toBe(true);
  });

  it('returns a fresh mutable copy on every call', () => {
    const first = createInitialApprovalMocks();
    const second = createInitialApprovalMocks();

    expect(first).not.toBe(second);
    expect(first).toEqual(second);
  });
});
