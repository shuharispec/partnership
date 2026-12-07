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

test.describe('Dashboard / Cap Table E2E', () => {
  test('renders KPIs, donut chart, shareholder table, filters by name, and recovers from API error', async ({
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

    await page.goto('/login');
    await page.getByLabel('Email').fill('admin@partnership.local');
    await page.getByLabel('Password').fill('Admin123!ChangeMe');
    await page.getByRole('button', { name: /sign in/i }).click();

    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Dashboard / Cap Table' })).toBeVisible();

    // First API call fails -> error banner + retry
    await expect(page.getByRole('alert')).toContainText('Temporary cap table failure.');
    await page.getByRole('button', { name: 'Tentar novamente' }).click();

    // Recovered -> KPIs, donut chart, and Cap Table rows visible
    await expect(page.getByText('100.000').first()).toBeVisible();
    await expect(page.getByText('35.000')).toBeVisible();
    await expect(page.getByText('65.000')).toBeVisible();
    await expect(page.getByRole('img', { name: /Distribuição societária/i })).toBeVisible();
    await expect(page.getByText('Ana Paula Mendes')).toBeVisible();
    await expect(page.getByText('Mariana Costa Ferreira')).toBeVisible();

    // Search filter
    await page.getByLabel('Buscar sócio').fill('Mariana');
    await expect(page.getByText('Mariana Costa Ferreira')).toBeVisible();
    await expect(page.getByText('Ana Paula Mendes')).toBeHidden();
  });
});
