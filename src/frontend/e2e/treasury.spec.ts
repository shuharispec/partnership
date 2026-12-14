import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env['E2E_ADMIN_EMAIL'] || 'admin@partnership.local';
const ADMIN_PASSWORD = process.env['E2E_ADMIN_PASSWORD'] || 'Admin123!ChangeMe';

test.describe('Treasury Lot Transfer, Split & Lineage E2E (#39)', () => {
  test.skip(
    !process.env['PLAYWRIGHT_BASE_URL'],
    'Requires live full-stack environment with backend API (set PLAYWRIGHT_BASE_URL)'
  );

  test('splits a synthetic Treasury lot via UI, navigates Parent/Child lineage, and verifies Movement Ledger', async ({
    page,
    request
  }) => {
    const runTag = `QA39-${Date.now()}`;

    // 1. Login as Admin via UI
    await page.goto('/login');
    await page.locator('input[type="email"], input#email').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"], input#password').first().fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in|login|entrar/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Grab JWT from localStorage/sessionStorage or login via API for synthetic intake setup
    const loginRes = await request.post('/api/v1/auth/login', {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }
    });
    expect(loginRes.ok()).toBeTruthy();
    const { accessToken } = (await loginRes.json()) as { accessToken: string };
    const authHeaders = { Authorization: `Bearer ${accessToken}` };

    // 2. Create a dedicated synthetic Treasury lot (leaves seeded baseline untouched)
    const todayIso = new Date().toISOString().slice(0, 10);
    const intakeRes = await request.post('/api/v1/treasury/lots/intake', {
      headers: authHeaders,
      data: {
        totalQuotas: 100,
        unitAccountingValue: 12.5,
        acquisitionDate: todayIso,
        origin: 'CapitalIncrease',
        notes: `Synthetic lot for ${runTag}`
      }
    });
    expect(intakeRes.status()).toBe(201);
    const createdLot = (await intakeRes.json()) as { id: string };

    // 3. Open /treasury and verify zero prototype scaffolding
    await page.goto('/treasury');
    await expect(page.getByRole('heading', { name: /Treasury & Quota Lots/i })).toBeVisible();
    await expect(page.locator('#treasury-proto-state')).toHaveCount(0);

    // 4. Filter to our synthetic lot and open Transfer dialog
    await page.locator('#treasury-search input, input#treasury-search').first().fill(createdLot.id);
    const lotRow = page.locator('tr', { hasText: createdLot.id }).first();
    await expect(lotRow).toBeVisible();
    await lotRow.getByRole('button', { name: 'Transfer' }).click();

    await expect(page.getByRole('heading', { name: /Transfer \/ Split Quota Lot/i })).toBeVisible();

    // Select first active partner from combobox
    const combobox = page.locator('#transfer-target-partner');
    await combobox.click();
    const firstOption = page.locator('[role="option"]').first();
    await expect(firstOption).toBeVisible();
    await firstOption.click();

    // Enter partial quantity (40 of 100) and verify Split live preview
    await page.locator('#transfer-quantity input, input#transfer-quantity').first().fill('40');
    await expect(page.getByText(/Partial Transfer \(Ledger: Split\)/i)).toBeVisible();

    await page
      .locator('#transfer-reason textarea, textarea#transfer-reason')
      .first()
      .fill(`Partial split E2E verification ${runTag}`);

    await page.getByRole('button', { name: /Confirm Split Transfer/i }).click();

    // Confirm UiConfirmService modal
    await expect(page.getByRole('heading', { name: /Confirm Partial Lot Split\?/i })).toBeVisible();
    await page.getByRole('button', { name: /Split & Transfer/i }).click();

    // Verify toast and updated source lot (60 quotas remaining)
    await expect(page.getByText(/Split 40 quotas into child lot/i)).toBeVisible();
    await expect(lotRow).toContainText('60');

    // 5. Open Lot Details -> verify Child Lot lineage -> click Inspect to navigate to child lot
    await lotRow.getByRole('button', { name: 'View' }).click();
    await expect(page.getByText(/Lot Lineage/i)).toBeVisible();
    await expect(page.getByText(/Child Lots \(1\)/i)).toBeVisible();
    await page.getByRole('button', { name: 'Inspect' }).first().click();

    // Now viewing child lot -> verify Split Child badge and Parent Lot link
    await expect(page.getByText('Split Child', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(createdLot.id) })).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    // 6. Verify Movement Ledger on /dashboard records the Split event and shows full reason in Audit Drawer
    await page.goto('/dashboard');
    await page.getByRole('tab', { name: /Movement Ledger/i }).click();
    const splitRow = page.locator('tr', { hasText: 'Split' }).first();
    await expect(splitRow).toBeVisible();
    await splitRow.getByRole('button', { name: /Details/i }).click();
    await expect(page.getByText(new RegExp(runTag)).first()).toBeVisible();
  });
});
