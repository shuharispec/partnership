import { expect, test } from '@playwright/test';

interface MockCampaign {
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

test.describe('Campaigns E2E', () => {
  test('lists, creates Draft, publishes to Active (locks edit), and closes campaign', async ({
    page
  }) => {
    const campaigns: MockCampaign[] = [
      {
        id: 'camp-001',
        name: '2026 H2 Partnership Expansion',
        startDate: '2026-12-01',
        endDate: '2027-02-28',
        totalQuotas: 15000,
        remainingQuotas: 10500,
        unitPrice: 12.5,
        vestingMonths: 36,
        lockUpMonths: 12,
        status: 'Active'
      }
    ];

    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'e2e-mock-jwt-token',
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          userId: '11111111-1111-1111-1111-111111111111',
          email: 'admin@partnership.local',
          roles: ['Admin']
        })
      });
    });

    await page.route('**/api/v1/cap-table', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ totalAuthorized: 100000, inTreasury: 35000, distributed: 65000, entries: [] })
      });
    });

    await page.route(/\/api\/v1\/campaigns(\/.*)?$/, async (route) => {
      const req = route.request();
      const url = new URL(req.url());

      if (req.method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ items: campaigns, availableInTreasury: 20000 })
        });
        return;
      }

      if (req.method() === 'POST' && url.pathname.endsWith('/campaigns')) {
        const body = req.postDataJSON() as Omit<MockCampaign, 'id' | 'remainingQuotas' | 'status'>;
        if (body.totalQuotas > 20000) {
          await route.fulfill({
            status: 422,
            contentType: 'application/problem+json',
            body: JSON.stringify({
              title: 'Business rule violation',
              status: 422,
              detail: 'Requested quotas exceed available treasury balance.'
            })
          });
          return;
        }
        const created: MockCampaign = {
          ...body,
          id: 'camp-new',
          remainingQuotas: body.totalQuotas,
          status: 'Draft'
        };
        campaigns.unshift(created);
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(created) });
        return;
      }

      if (req.method() === 'POST' && url.pathname.endsWith('/publish')) {
        const id = url.pathname.split('/').slice(-2)[0];
        const target = campaigns.find((c) => c.id === id)!;
        target.status = 'Active';
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(target) });
        return;
      }

      if (req.method() === 'POST' && url.pathname.endsWith('/close')) {
        const id = url.pathname.split('/').slice(-2)[0];
        const target = campaigns.find((c) => c.id === id)!;
        target.status = 'Closed';
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(target) });
        return;
      }

      await route.continue();
    });

    await page.goto('/login');
    await page.getByLabel('Email').fill('admin@partnership.local');
    await page.getByLabel('Password').fill('Admin123!ChangeMe');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('link', { name: 'Campaigns' }).click();
    await expect(page).toHaveURL(/\/campaigns$/);
    await expect(page.getByText('2026 H2 Partnership Expansion')).toBeVisible();

    // Create Draft (exceeding treasury first, then valid)
    await page.getByRole('button', { name: '+ New Campaign' }).click();
    await page.getByLabel('Campaign Name').fill('2027 Executive Round');
    await page.getByLabel('Total Quotas').fill('30000');
    await page.getByRole('button', { name: 'Save Draft' }).click();
    await expect(page.getByText('Requested quotas exceed available treasury balance.')).toBeVisible();

    await page.getByLabel('Total Quotas').fill('4000');
    await page.getByRole('button', { name: 'Save Draft' }).click();
    await expect(page.getByText('2027 Executive Round')).toBeVisible();

    // Publish Draft -> Active (Edit disappears, Close appears)
    const draftRow = page.locator('tr', { hasText: '2027 Executive Round' });
    await draftRow.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
    await expect(draftRow.getByText('Active')).toBeVisible();
    await expect(draftRow.getByRole('button', { name: 'Edit' })).toBeHidden();

    // Close Active -> Closed
    await draftRow.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Close Campaign' }).click();
    await expect(draftRow.getByText('Closed')).toBeVisible();
  });
});
