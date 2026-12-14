import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env['E2E_ADMIN_EMAIL'] || 'admin@partnership.local';
const ADMIN_PASSWORD = process.env['E2E_ADMIN_PASSWORD'] || 'Admin123!ChangeMe';

test.describe('Campaign Lot Binding & Reservations E2E (#44)', () => {
  test.skip(
    !process.env['PLAYWRIGHT_BASE_URL'],
    'Requires live full-stack environment with backend API (set PLAYWRIGHT_BASE_URL)'
  );

  test('binds synthetic Treasury lot to Draft campaign, verifies Bound Lots panel and Treasury Campaign Reservations', async ({
    page,
    request
  }) => {
    const runTag = `QA44-${Date.now()}`;
    const campaignName = `Lot Bound ${runTag}`;

    // 1. Login as Admin via UI
    await page.goto('/login');
    await page.locator('input[type="email"], input#email').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"], input#password').first().fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in|login|entrar/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Create a synthetic Treasury lot via API
    const loginRes = await request.post('/api/v1/auth/login', {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }
    });
    expect(loginRes.ok()).toBeTruthy();
    const { accessToken } = (await loginRes.json()) as { accessToken: string };
    const authHeaders = { Authorization: `Bearer ${accessToken}` };

    const todayIso = new Date().toISOString().slice(0, 10);
    const intakeRes = await request.post('/api/v1/treasury/lots/intake', {
      headers: authHeaders,
      data: {
        totalQuotas: 100,
        unitAccountingValue: 15.0,
        acquisitionDate: todayIso,
        origin: 'CapitalIncrease',
        notes: `Synthetic lot for ${runTag}`
      }
    });
    expect(intakeRes.ok()).toBeTruthy();
    const syntheticLot = (await intakeRes.json()) as { id: string };

    // 3. Navigate to /campaigns and create a bound Draft campaign via UI
    await page.getByRole('link', { name: 'Campaigns' }).click();
    await expect(page).toHaveURL(/\/campaigns$/);

    await page.getByRole('button', { name: '+ New Campaign' }).click();
    await page.getByLabel('Campaign Name').fill(campaignName);
    await page.getByLabel('Total Quotas').fill('100');

    // Enable Bind Treasury Lots switch
    await page.getByRole('switch', { name: /bind lots/i }).click();
    const lotAllocInput = page.getByLabel(`Allocate quotas from ${syntheticLot.id}`);
    await expect(lotAllocInput).toBeVisible();
    await lotAllocInput.fill('100');

    await page.getByRole('button', { name: 'Save Draft' }).click();
    await expect(page.getByText(campaignName)).toBeVisible();
    const campaignRow = page.locator('tr', { hasText: campaignName });
    await expect(campaignRow.getByText('1 lot bound')).toBeVisible();

    // 4. Open Campaign Detail and verify Bound Treasury Lots panel
    await campaignRow.getByRole('button', { name: 'View Details' }).click();
    await expect(page.getByText('Bound Treasury Lots')).toBeVisible();
    await expect(page.getByText(syntheticLot.id, { exact: true })).toBeVisible();

    // 5. Open /treasury, inspect synthetic lot, and verify Campaign Reservations
    await page.getByRole('link', { name: 'Treasury' }).click();
    await expect(page).toHaveURL(/\/treasury$/);

    await page.getByLabel('Search').fill(syntheticLot.id);
    const lotRow = page.locator('tr', { hasText: syntheticLot.id });
    await expect(lotRow).toBeVisible();
    await lotRow.getByRole('button', { name: 'View' }).click();

    await expect(page.getByText('Campaign Reservations')).toBeVisible();
    await expect(page.getByText(campaignName)).toBeVisible();
  });
});
