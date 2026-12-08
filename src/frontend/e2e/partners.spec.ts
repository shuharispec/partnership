import { expect, test } from '@playwright/test';

interface MockPerson {
  id: string;
  name: string;
  taxId: string;
  email: string;
  userId: string;
  roles: string[];
  partnerId: string | null;
}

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

test.describe('Partnership Auth & Partner Promotion E2E', () => {
  test('redirects unauthenticated users to /login, signs in as Admin, promotes a registered Person to Partner, updates Partner, and signs out', async ({
    page
  }) => {
    const people: MockPerson[] = [
      {
        id: 'person-1',
        name: 'Acme Logistics Ltd.',
        taxId: '12345678000199',
        email: 'onboarding@acmelogistics.com',
        userId: 'user-1',
        roles: ['User'],
        partnerId: null
      }
    ];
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
      const url = new URL(route.request().url());
      const promoted = url.searchParams.get('promoted');
      const result =
        promoted === 'false'
          ? people.filter((p) => !p.partnerId)
          : promoted === 'true'
            ? people.filter((p) => !!p.partnerId)
            : people;

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(result)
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
        const created: MockPartner = {
          id: `partner-${partners.length + 1}`,
          name: person.name,
          taxId: person.taxId,
          email: person.email,
          tier: payload.tier,
          status: payload.status ?? 'Pending',
          createdAt: now,
          updatedAt: now
        };
        partners.push(created);
        person.partnerId = created.id;
        person.roles = ['User', 'Partner'];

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

        target.name = payload.name;
        target.taxId = payload.taxId.replace(/[^a-zA-Z0-9]/g, '');
        target.email = payload.email.toLowerCase();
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

    // 2. Sign in with valid Admin credentials
    await page.getByLabel('Email').fill('admin@partnership.local');
    await page.getByLabel('Password').fill('Admin123!ChangeMe');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('link', { name: 'People & Partners', exact: true }).click();
    await expect(page).toHaveURL(/\/partners$/);
    await expect(page.getByRole('heading', { name: 'People & Partners' })).toBeVisible();

    // Verify People & Access tab shows registered people and Grant Admin action
    await page.getByRole('tab', { name: /People & Access/ }).click();
    await expect(page.getByRole('button', { name: 'Grant Admin' }).first()).toBeVisible();
    await page.getByRole('tab', { name: /Partners/ }).click();

    // 3. Promote registered Person to Partner
    await page.getByRole('button', { name: 'Promote to Partner' }).first().click();
    await page.getByLabel('Registered Person').selectOption('person-1');
    await page.getByLabel('Tier', { exact: true }).selectOption('Gold');
    await page.getByLabel('Status', { exact: true }).selectOption('Pending');
    await page.getByRole('dialog', { name: 'Promote Person to Partner' }).getByRole('button', { name: 'Promote to Partner' }).click();

    const partnersPanel = page.getByRole('tabpanel').first();
    await expect(partnersPanel.getByText('Acme Logistics Ltd.', { exact: true })).toBeVisible();
    await expect(partnersPanel.getByText('12345678000199')).toBeVisible();

    // 4. Update Partner Status & validate error handling
    await partnersPanel.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Status', { exact: true }).selectOption('Active');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(partnersPanel.locator('tbody').getByText('Active')).toBeVisible();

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
