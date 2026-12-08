import { expect, test } from '@playwright/test';

interface MockPartner {
  id: string;
  name: string;
  taxId: string;
  email: string;
  tier: 'Bronze' | 'Silver' | 'Gold';
  status: 'Pending' | 'Active' | 'Suspended';
  createdAt: string;
  updatedAt: string;
}

test.describe('Partnership Auth & Partner CRUD E2E', () => {
  test('redirects unauthenticated users to /login, logs in, manages partners, handles validation errors, and signs out', async ({
    page
  }) => {
    const partners: MockPartner[] = [];

    await page.route('**/api/v1/auth/login', async (route) => {
      const body = route.request().postDataJSON() as { email: string; password: string };
      if (body.email === 'admin@partnership.local' && body.password === 'Admin123!ChangeMe') {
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
        return;
      }

      await route.fulfill({
        status: 401,
        contentType: 'application/problem+json',
        body: JSON.stringify({ title: 'Unauthorized', status: 401, detail: 'Invalid email or password.' })
      });
    });

    await page.route('**/api/v1/cap-table', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ totalAuthorized: 100000, inTreasury: 100000, distributed: 0, entries: [] })
      });
    });

    await page.route(/\/api\/v1\/partners(\/|\?|$)/, async (route) => {
      const req = route.request();
      const authHeader = req.headers()['authorization'];
      if (authHeader !== 'Bearer e2e-mock-jwt-token') {
        await route.fulfill({ status: 401 });
        return;
      }

      if (req.method() === 'GET') {
        const url = new URL(req.url());
        const search = (url.searchParams.get('search') ?? '').toLowerCase();
        const tier = url.searchParams.get('tier') ?? '';

        const filtered = partners.filter((p) => {
          const matchesSearch =
            !search ||
            p.name.toLowerCase().includes(search) ||
            p.email.toLowerCase().includes(search) ||
            p.taxId.toLowerCase().includes(search);
          const matchesTier = !tier || p.tier === tier;
          return matchesSearch && matchesTier;
        });

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: filtered,
            page: 1,
            pageSize: 10,
            totalCount: filtered.length,
            totalPages: filtered.length > 0 ? 1 : 0
          })
        });
        return;
      }

      if (req.method() === 'POST') {
        const payload = req.postDataJSON() as Omit<MockPartner, 'id' | 'createdAt' | 'updatedAt'>;
        if (payload.taxId === '000') {
          await route.fulfill({
            status: 400,
            contentType: 'application/problem+json',
            body: JSON.stringify({
              title: 'One or more validation errors occurred.',
              status: 400,
              errors: {
                taxId: ['TaxId is required and must contain alphanumeric characters.']
              }
            })
          });
          return;
        }

        const now = new Date().toISOString();
        const created: MockPartner = {
          id: `partner-${partners.length + 1}`,
          name: payload.name,
          taxId: payload.taxId.replace(/[^a-zA-Z0-9]/g, ''),
          email: payload.email.toLowerCase(),
          tier: payload.tier,
          status: payload.status ?? 'Pending',
          createdAt: now,
          updatedAt: now
        };
        partners.push(created);

        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(created)
        });
        return;
      }

      if (req.method() === 'PUT') {
        const id = req.url().split('/').pop()!;
        const payload = req.postDataJSON() as Omit<MockPartner, 'id' | 'createdAt' | 'updatedAt'>;
        const target = partners.find((p) => p.id === id);
        if (!target) {
          await route.fulfill({ status: 404 });
          return;
        }
        target.name = payload.name;
        target.tier = payload.tier;
        target.status = payload.status;
        target.updatedAt = new Date().toISOString();

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(target)
        });
        return;
      }

      await route.continue();
    });

    // 1. Unauthenticated access redirects to /login
    await page.goto('/partners');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in to Partnership' })).toBeVisible();

    // 2. Sign in with valid credentials
    await page.getByLabel('Email').fill('admin@partnership.local');
    await page.getByLabel('Password').fill('Admin123!ChangeMe');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('link', { name: 'Partners', exact: true }).click();
    await expect(page).toHaveURL(/\/partners$/);
    await expect(page.getByRole('heading', { name: 'Partner Directory' })).toBeVisible();

    // 3. Backend ValidationProblemDetails error handling on Create
    await page.getByRole('button', { name: 'New Partner' }).click();
    await page.getByLabel('Company Name').fill('Acme Logistics Ltd.');
    await page.getByLabel('Tax ID').fill('000');
    await page.getByLabel('Contact Email').fill('onboarding@acmelogistics.com');
    await page.getByRole('button', { name: 'Create Partner' }).click();
    await expect(page.getByText('TaxId is required and must contain alphanumeric characters.')).toBeVisible();

    // 4. Create Partner successfully
    await page.getByLabel('Tax ID').fill('12.345.678/0001-99');
    await page.getByLabel('Tier', { exact: true }).selectOption('Gold');
    await page.getByRole('button', { name: 'Create Partner' }).click();
    await expect(page.getByText('Acme Logistics Ltd.')).toBeVisible();
    await expect(page.getByText('12345678000199')).toBeVisible();

    // 5. Update Partner Tier & Status
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Status', { exact: true }).selectOption('Active');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.locator('tbody').getByText('Active')).toBeVisible();

    // 6. Sign out returns to /login
    await page.getByRole('button', { name: 'Sign out' }).last().click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('renders the /design-system living showcase and switches MockStateService states', async ({ page }) => {
    await page.goto('/design-system');
    await expect(page.getByRole('heading', { name: 'Partnership Warp — Design System' })).toBeVisible();

    const stateSelect = page.getByLabel('Prototype View State');
    await stateSelect.selectOption('empty');
    await expect(page.getByText('No partners registered yet')).toBeVisible();

    await stateSelect.selectOption('error');
    await expect(page.getByText('Unable to load partner ledger')).toBeVisible();

    await page.getByRole('button', { name: 'Open Drawer Preview' }).click();
    await expect(page.getByRole('dialog', { name: 'Drawer Preview' })).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('dialog', { name: 'Drawer Preview' })).toBeHidden();
  });
});
