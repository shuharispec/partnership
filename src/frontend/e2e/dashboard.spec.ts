import { expect, test } from '@playwright/test';

const MOCK_CAP_TABLE = {
  totalAuthorized: 100000,
  inTreasury: 35000,
  distributed: 65000,
  entries: [
    {
      partnerId: '11111111-1111-1111-1111-111111111111',
      partnerName: 'Ana Paula Mendes',
      partnerType: 'Ativo',
      quotas: 25000,
      percentage: 25.0,
      status: 'Active'
    },
    {
      partnerId: '22222222-2222-2222-2222-222222222222',
      partnerName: 'Mariana Costa Ferreira',
      partnerType: 'Eletivo',
      quotas: 12000,
      percentage: 12.0,
      status: 'Active'
    }
  ]
};

const MOCK_EVOLUTION = {
  range: '90d',
  fromDate: '2026-09-12',
  toDate: '2026-12-11',
  points: [
    { date: '2026-09-12', totalAuthorized: 100000, inTreasury: 100000, distributed: 0, eventCount: 0 },
    { date: '2026-10-15', totalAuthorized: 100000, inTreasury: 35000, distributed: 65000, eventCount: 2 },
    { date: '2026-12-11', totalAuthorized: 100000, inTreasury: 35000, distributed: 65000, eventCount: 0 }
  ]
};

const MOCK_LEDGER = {
  items: [
    {
      id: 'ledg-0002',
      sequenceNumber: 2,
      eventType: 'AdhesionAllocation',
      occurredAt: '2026-10-15T14:30:00Z',
      effectiveDate: null,
      actorUserId: '11111111-1111-1111-1111-111111111111',
      actorDisplayName: 'Admin User',
      sourceLotId: null,
      targetLotId: null,
      partnerId: '11111111-1111-1111-1111-111111111111',
      partnerName: 'Ana Paula Mendes',
      quantity: 25000,
      unitValue: 10.0,
      referenceType: 'AdhesionRequest',
      referenceId: 'adh-0001',
      notes: 'Approved adhesion for Q4 Program',
      totalAuthorizedBefore: 100000,
      inTreasuryBefore: 60000,
      distributedBefore: 40000,
      totalAuthorizedAfter: 100000,
      inTreasuryAfter: 35000,
      distributedAfter: 65000
    }
  ],
  page: 1,
  pageSize: 20,
  totalCount: 1,
  totalPages: 1
};

test.describe('Dashboard / Cap Table E2E', () => {
  test('renders KPIs, donut, evolution chart, drills down into Movement Ledger, and opens audit drawer', async ({
    page
  }) => {
    let shouldFailCapTable = true;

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
      if (shouldFailCapTable) {
        shouldFailCapTable = false;
        await route.fulfill({
          status: 500,
          contentType: 'application/problem+json',
          body: JSON.stringify({ title: 'Server Error', status: 500, detail: 'Temporary cap table failure.' })
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_CAP_TABLE)
      });
    });

    await page.route('**/api/v1/cap-table/evolution*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_EVOLUTION)
      });
    });

    await page.route('**/api/v1/cap-table/ledger?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_LEDGER)
      });
    });

    await page.goto('/login');
    await page.getByLabel('Email').fill('admin@partnership.local');
    await page.getByLabel('Password').fill('Admin123!ChangeMe');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Dashboard / Cap Table' })).toBeVisible();

    // First API call fails -> isolated error banner + retry
    await expect(page.getByRole('alert')).toContainText('Temporary cap table failure.');
    await page.getByRole('button', { name: 'Retry' }).click();

    // Recovered -> KPIs, donut chart, evolution chart, and Cap Table rows visible
    await expect(page.getByText('100,000').first()).toBeVisible();
    await expect(page.getByText('35,000').first()).toBeVisible();
    await expect(page.getByText('65,000').first()).toBeVisible();
    await expect(page.getByRole('img', { name: /Equity distribution across Treasury and partners/i })).toBeVisible();
    await expect(page.getByRole('img', { name: /Historical Cap Table equity evolution chart/i })).toBeVisible();
    await expect(page.getByText('Ana Paula Mendes')).toBeVisible();
    await expect(page.getByText('Mariana Costa Ferreira')).toBeVisible();

    // Search filter on shareholders table
    await page.getByLabel('Search partner').fill('Mariana');
    await expect(page.getByText('Mariana Costa Ferreira')).toBeVisible();
    await expect(page.getByText('Ana Paula Mendes')).toBeHidden();

    // Switch to Movement Ledger tab and inspect audit drawer
    await page.getByRole('tab', { name: /Movement Ledger/i }).click();
    await expect(page.getByRole('cell', { name: 'Adhesion Allocation' })).toBeVisible();
    await page.getByRole('button', { name: 'Details' }).click();
    await expect(page.getByRole('dialog', { name: /Cap Table ledger entry audit details/i })).toBeVisible();
    await expect(page.getByText('Approved adhesion for Q4 Program')).toBeVisible();
  });
});
