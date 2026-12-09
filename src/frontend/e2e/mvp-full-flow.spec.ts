import { expect, Page, test } from '@playwright/test';

interface E2eCampaign {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  totalQuotas: number;
  remainingQuotas: number;
  unitPrice: number;
  vestingMonths: number;
  lockUpMonths: number;
  status: 'Draft' | 'Active' | 'Closed';
}

interface E2eAdhesion {
  id: string;
  campaignId: string;
  partnerId: string;
  partnerName: string;
  requestedQuotas: number;
  unitPrice: number;
  totalAmount: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

interface E2eCapTableEntry {
  partnerId: string;
  partnerName: string;
  partnerType: 'Ativo' | 'Eletivo';
  quotas: number;
  percentage: number;
}

function setupStatefulMvpRoutes(page: Page) {
  const totalAuthorized = 100000;
  const campaigns: E2eCampaign[] = [];
  const adhesions: E2eAdhesion[] = [];
  const capTableEntries: E2eCapTableEntry[] = [
    {
      partnerId: 'partner-existing',
      partnerName: 'Founder Partner',
      partnerType: 'Ativo',
      quotas: 50000,
      percentage: 50
    }
  ];

  let nextCampaignSeq = 1;
  let nextAdhesionSeq = 1;

  const getDistributed = () => capTableEntries.reduce((sum, e) => sum + e.quotas, 0);
  const getReservedByActive = () =>
    campaigns
      .filter((c) => c.status === 'Active')
      .reduce((sum, c) => sum + c.remainingQuotas, 0);

  return Promise.all([
    page.route('**/api/v1/auth/login', async (route) => {
      const body = route.request().postDataJSON() as { email: string };
      const isPartner = body.email.toLowerCase().startsWith('partner@');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: isPartner ? 'e2e-partner-jwt' : 'e2e-admin-jwt',
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          userId: isPartner
            ? '22222222-2222-2222-2222-222222222222'
            : '11111111-1111-1111-1111-111111111111',
          email: body.email,
          roles: isPartner ? ['Partner'] : ['Admin'],
          partnerId: isPartner ? 'partner-ana' : null
        })
      });
    }),

    page.route('**/api/v1/cap-table', async (route) => {
      const distributed = getDistributed();
      const entries = capTableEntries.map((e) => ({
        ...e,
        percentage: Math.round((e.quotas / totalAuthorized) * 10000) / 100
      }));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalAuthorized,
          inTreasury: totalAuthorized - distributed,
          distributed,
          entries
        })
      });
    }),

    page.route(/\/api\/v1\/campaigns(\/.*)?$/, async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;

      if (req.method() === 'GET' && path.endsWith('/campaigns')) {
        const availableInTreasury = totalAuthorized - getDistributed() - getReservedByActive();
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ items: campaigns, availableInTreasury })
        });
        return;
      }

      if (req.method() === 'POST' && path.endsWith('/campaigns')) {
        const body = req.postDataJSON() as Omit<E2eCampaign, 'id' | 'remainingQuotas' | 'status'>;
        const created: E2eCampaign = {
          ...body,
          id: `cmp-e2e-${nextCampaignSeq++}`,
          remainingQuotas: body.totalQuotas,
          status: 'Draft'
        };
        campaigns.unshift(created);
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(created) });
        return;
      }

      if (req.method() === 'POST' && path.endsWith('/publish')) {
        const id = path.split('/').slice(-2)[0];
        const target = campaigns.find((c) => c.id === id)!;
        target.status = 'Active';
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(target) });
        return;
      }

      if (req.method() === 'POST' && path.endsWith('/adhesions')) {
        const campaignId = path.split('/').slice(-2)[0];
        const campaign = campaigns.find((c) => c.id === campaignId)!;
        const body = req.postDataJSON() as { requestedQuotas: number };
        const now = new Date().toISOString();
        const created: E2eAdhesion = {
          id: `adh-e2e-${nextAdhesionSeq++}`,
          campaignId: campaign.id,
          partnerId: 'partner-ana',
          partnerName: 'Ana Clara Partner',
          requestedQuotas: body.requestedQuotas,
          unitPrice: campaign.unitPrice,
          totalAmount: body.requestedQuotas * campaign.unitPrice,
          status: 'Pending',
          rejectionReason: null,
          createdAt: now,
          updatedAt: now
        };
        adhesions.push(created);
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(created) });
        return;
      }

      if (req.method() === 'GET') {
        const id = path.split('/').pop()!;
        const campaign = campaigns.find((c) => c.id === id)!;
        const existingPending =
          adhesions.find((a) => a.campaignId === id && a.partnerId === 'partner-ana' && a.status === 'Pending') ?? null;
        const partnerEntry = capTableEntries.find((e) => e.partnerId === 'partner-ana');
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            campaign,
            companyTotalAuthorized: totalAuthorized,
            partnerCurrentQuotas: partnerEntry?.quotas ?? 0,
            existingPendingRequest: existingPending
          })
        });
        return;
      }

      await route.continue();
    }),

    page.route(/\/api\/v1\/adhesions(\/.*)?$/, async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;

      if (req.method() === 'GET') {
        const items = adhesions.map((a) => {
          const campaign = campaigns.find((c) => c.id === a.campaignId)!;
          return {
            ...a,
            campaignName: campaign.name,
            campaignStatus: campaign.status,
            campaignRemainingQuotas: campaign.remainingQuotas
          };
        });
        const pending = items.filter((i) => i.status === 'Pending');
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            pendingCount: pending.length,
            approvedCount: items.filter((i) => i.status === 'Approved').length,
            rejectedCount: items.filter((i) => i.status === 'Rejected').length,
            pendingQuotas: pending.reduce((sum, i) => sum + i.requestedQuotas, 0),
            pendingAmount: pending.reduce((sum, i) => sum + i.totalAmount, 0),
            items
          })
        });
        return;
      }

      if (req.method() === 'POST' && path.endsWith('/approve')) {
        const id = path.split('/').slice(-2)[0];
        const adhesion = adhesions.find((a) => a.id === id)!;
        const campaign = campaigns.find((c) => c.id === adhesion.campaignId)!;
        campaign.remainingQuotas -= adhesion.requestedQuotas;
        adhesion.status = 'Approved';
        adhesion.updatedAt = new Date().toISOString();

        const existingEntry = capTableEntries.find((e) => e.partnerId === adhesion.partnerId);
        if (existingEntry) {
          existingEntry.quotas += adhesion.requestedQuotas;
        } else {
          capTableEntries.push({
            partnerId: adhesion.partnerId,
            partnerName: adhesion.partnerName,
            partnerType: 'Ativo',
            quotas: adhesion.requestedQuotas,
            percentage: 0
          });
        }

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ...adhesion,
            campaignName: campaign.name,
            campaignStatus: campaign.status,
            campaignRemainingQuotas: campaign.remainingQuotas
          })
        });
        return;
      }

      if (req.method() === 'POST' && path.endsWith('/reject')) {
        const id = path.split('/').slice(-2)[0];
        const body = req.postDataJSON() as { reason: string };
        const adhesion = adhesions.find((a) => a.id === id)!;
        const campaign = campaigns.find((c) => c.id === adhesion.campaignId)!;
        adhesion.status = 'Rejected';
        adhesion.rejectionReason = body.reason;
        adhesion.updatedAt = new Date().toISOString();

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ...adhesion,
            campaignName: campaign.name,
            campaignStatus: campaign.status,
            campaignRemainingQuotas: campaign.remainingQuotas
          })
        });
        return;
      }

      await route.continue();
    })
  ]);
}

async function loginAs(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('Password123!ChangeMe');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe('MVP Full Flow E2E (Campaign -> Adhesion -> Approval -> Cap Table)', () => {
  test('completes campaign creation, partner adhesion, admin approval, and cap table update', async ({
    page
  }) => {
    await setupStatefulMvpRoutes(page);

    // 1. Admin creates and publishes a campaign
    await loginAs(page, 'admin@partnership.local');
    await page.getByRole('link', { name: 'Campaigns' }).click();
    await expect(page).toHaveURL(/\/campaigns$/);

    await page.getByRole('button', { name: '+ New Campaign' }).click();
    await page.getByLabel('Campaign Name').fill('MVP Slice 4 Campaign');
    await page.getByLabel('Total Quotas').fill('10000');
    await page.getByRole('button', { name: 'Save Draft' }).click();

    await expect(page.getByText('MVP Slice 4 Campaign')).toBeVisible();
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText('Active').first()).toBeVisible();

    // 2. Partner submits a Pending adhesion request
    await page.getByRole('button', { name: /Sign out/i }).click();
    await loginAs(page, 'partner@partnership.local');

    // Partner cannot access /approvals (adminGuard redirects to /dashboard)
    await page.goto('/approvals');
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole('link', { name: 'Campaigns' }).click();
    await page.getByRole('button', { name: 'View Details' }).click();
    await expect(page).toHaveURL(/\/campaigns\/cmp-e2e-1$/);

    await page.getByLabel('Quotas to Acquire').fill('1000');
    await page.getByRole('button', { name: 'Request Adhesion' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Submit Request' }).click();
    await expect(page.getByText('Pending adhesion request on file')).toBeVisible();

    // 3. Admin approves the request in /approvals
    await page.getByRole('button', { name: /Sign out/i }).click();
    await loginAs(page, 'admin@partnership.local');
    await page.getByRole('link', { name: 'Approvals' }).click();
    await expect(page).toHaveURL(/\/approvals$/);
    await expect(page.getByText('Ana Clara Partner', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Approve' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve Adhesion' }).click();
    await expect(page.getByText(/Cap Table updated/i)).toBeVisible();

    // 4. Cap Table reflects +1,000 quotas for Ana Clara Partner
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText('Ana Clara Partner', { exact: true })).toBeVisible();
    await expect(page.getByText('1,000').first()).toBeVisible();
  });

  test('enforces mandatory justification on rejection and leaves Cap Table unchanged', async ({
    page
  }) => {
    await setupStatefulMvpRoutes(page);

    // Seed campaign + pending adhesion via Admin & Partner
    await loginAs(page, 'admin@partnership.local');
    await page.getByRole('link', { name: 'Campaigns' }).click();
    await page.getByRole('button', { name: '+ New Campaign' }).click();
    await page.getByLabel('Campaign Name').fill('Rejection Test Campaign');
    await page.getByLabel('Total Quotas').fill('5000');
    await page.getByRole('button', { name: 'Save Draft' }).click();
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();

    await page.getByRole('button', { name: /Sign out/i }).click();
    await loginAs(page, 'partner@partnership.local');
    await page.getByRole('link', { name: 'Campaigns' }).click();
    await page.getByRole('button', { name: 'View Details' }).click();
    await page.getByLabel('Quotas to Acquire').fill('500');
    await page.getByRole('button', { name: 'Request Adhesion' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Submit Request' }).click();

    // Admin rejects with validation check
    await page.getByRole('button', { name: /Sign out/i }).click();
    await loginAs(page, 'admin@partnership.local');
    await page.getByRole('link', { name: 'Approvals' }).click();

    await page.getByRole('button', { name: 'Reject' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm Rejection' }).click();
    await expect(page.getByText(/Justification must be at least 3 characters/i)).toBeVisible();

    await page.getByLabel('Rejection justification').fill('Compliance docs expired.');
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm Rejection' }).click();
    await expect(page.getByText(/Rejected adhesion request/i)).toBeVisible();

    // Cap Table does NOT include Ana Clara Partner
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page.getByText('Ana Clara Partner')).toHaveCount(0);
  });
});
