import { expect, test } from '@playwright/test';

interface MockPerson {
  id: string;
  name: string;
  taxId: string;
  email: string;
  userId: string;
  roles: string[];
  partnerId: string | null;
  partnerTier: 'Bronze' | 'Silver' | 'Gold' | null;
  partnerStatus: 'Pending' | 'Active' | 'Suspended' | null;
}

test.describe('Partnership Auth & People/Partner Unified Directory E2E', () => {
  test('redirects unauthenticated users to /login, signs in as Admin, filters People/Partners, promotes a Person from the row, updates Partner, and signs out', async ({
    page
  }) => {
    const people: MockPerson[] = [
      {
        id: 'person-1',
        name: 'Acme Logistics Ltd.',
        taxId: '12345678000199',
        email: 'onboarding@acmelogistics.com',
        userId: 'user-1',
        roles: ['NewUser'],
        partnerId: null,
        partnerTier: null,
        partnerStatus: null
      }
    ];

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
            roles: ['Admin'],
            personId: 'admin-person-1',
            partnerId: null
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

    await page.route(/\/api\/v1\/people(\?|$)/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(people)
      });
    });

    await page.route(/\/api\/v1\/partners(\/|\?|$)/, async (route) => {
      const req = route.request();
      const authHeader = req.headers()['authorization'];
      if (authHeader !== 'Bearer e2e-mock-jwt-token') {
        await route.fulfill({ status: 401 });
        return;
      }

      if (req.method() === 'POST') {
        const payload = req.postDataJSON() as {
          personId: string;
          tier: 'Bronze' | 'Silver' | 'Gold';
          status?: 'Pending' | 'Active' | 'Suspended';
        };
        const person = people.find((p) => p.id === payload.personId);
        if (!person) {
          await route.fulfill({ status: 422 });
          return;
        }

        const now = new Date().toISOString();
        const partnerId = 'partner-1';
        person.partnerId = partnerId;
        person.partnerTier = payload.tier;
        person.partnerStatus = payload.status ?? 'Pending';
        person.roles = ['Partner'];

        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            id: partnerId,
            name: person.name,
            taxId: person.taxId,
            email: person.email,
            tier: person.partnerTier,
            status: person.partnerStatus,
            createdAt: now,
            updatedAt: now
          })
        });
        return;
      }

      if (req.method() === 'PUT') {
        const id = req.url().split('/').pop()!;
        const payload = req.postDataJSON() as {
          name: string;
          taxId: string;
          email: string;
          tier: 'Bronze' | 'Silver' | 'Gold';
          status: 'Pending' | 'Active' | 'Suspended';
        };
        const person = people.find((p) => p.partnerId === id);
        if (!person) {
          await route.fulfill({ status: 404 });
          return;
        }

        person.name = payload.name;
        person.taxId = payload.taxId.replace(/[^a-zA-Z0-9]/g, '');
        person.email = payload.email.toLowerCase();
        person.partnerTier = payload.tier;
        person.partnerStatus = payload.status;

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id,
            name: person.name,
            taxId: person.taxId,
            email: person.email,
            tier: person.partnerTier,
            status: person.partnerStatus,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          })
        });
        return;
      }

      await route.continue();
    });

    // 1. Unauthenticated access redirects to /login
    await page.goto('/partners');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in to Partnership' })).toBeVisible();

    // 2. Verify high-contrast tooltip on demo quick-fill button, then sign in as Admin
    const useAdminButton = page.getByRole('button', { name: 'Use Admin' });
    await useAdminButton.hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('admin@partnership.local / Admin123!ChangeMe');
    const hasDistinctContrast = await tooltip.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return style.color !== style.backgroundColor;
    });
    expect(hasDistinctContrast).toBe(true);

    await useAdminButton.click();
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('link', { name: 'People & Partners', exact: true }).click();
    await expect(page).toHaveURL(/\/partners$/);
    await expect(page.getByRole('heading', { name: 'People & Partners' })).toBeVisible();

    // 3. Verify quick filters and promote Person directly from the table row
    await page.getByRole('button', { name: /Pending Promotion/ }).click();
    await expect(page.getByText('Acme Logistics Ltd.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Grant Admin' })).toBeVisible();

    await page.getByRole('button', { name: 'Promote to Partner' }).click();
    await page.getByLabel('Tier', { exact: true }).selectOption('Gold');
    await page.getByLabel('Status', { exact: true }).selectOption('Pending');
    await page.getByRole('dialog', { name: 'Promote Person to Partner' }).getByRole('button', { name: 'Promote to Partner' }).click();

    // 4. Filter to Partners and update status to Active
    await page.getByRole('button', { name: /Partners \(1\)/ }).click();
    await expect(page.locator('tbody').getByText('Acme Logistics Ltd.', { exact: true })).toBeVisible();
    await expect(page.locator('tbody').getByText('12345678000199')).toBeVisible();

    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Status', { exact: true }).selectOption('Active');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.locator('tbody').getByText('Active')).toBeVisible();

    // 5. Sign out returns to /login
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
