import { expect, test } from '@playwright/test';

const RAW_KEY_PATTERN =
  /\b(shell|common|enums|errors|auth|dashboard|campaigns|approvals|treasury|partners|designSystem)\.[a-zA-Z][a-zA-Z0-9_.-]+\b/;

test.describe('PartnerShip i18n (pt-BR default + runtime PT | EN switcher)', () => {
  test('defaults to pt-BR on /login, switches to en at runtime, and persists across reload', async ({ page }) => {
    const consoleWarnings: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'warning' && msg.text().includes('Missing translation')) {
        consoleWarnings.push(msg.text());
      }
    });

    await page.goto('/login');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.getByRole('heading', { name: 'Entrar no PartnerShip' })).toBeVisible();
    await expect(page.getByTestId('language-switcher')).toBeVisible();

    // Switch to EN at runtime without reload
    await page.getByTestId('lang-en').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { name: 'Sign in to Partnership' })).toBeVisible();

    // Reload and confirm persistence
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { name: 'Sign in to Partnership' })).toBeVisible();

    // Switch back to pt-BR
    await page.getByTestId('lang-pt-br').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.getByRole('heading', { name: 'Entrar no PartnerShip' })).toBeVisible();

    // Verify translated domain error on invalid login
    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          status: 401,
          title: 'Unauthorized',
          detail: 'Invalid email or password.',
          code: 'auth.invalid_credentials'
        })
      });
    });

    await page.locator('#login-email').fill('wrong@partnership.local');
    await page.locator('#login-password').fill('WrongPass123!');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible();
    expect(consoleWarnings).toEqual([]);
  });

  test('renders /register and /design-system in pt-BR by default with no raw i18n keys', async ({ page }) => {
    await page.goto('/register');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.getByRole('heading', { name: 'Criar Conta' })).toBeVisible();
    expect(await page.locator('body').innerText()).not.toMatch(RAW_KEY_PATTERN);

    await page.goto('/design-system');
    await expect(page.getByRole('heading', { name: 'Catálogo do Design System' })).toBeVisible();
    expect(await page.locator('body').innerText()).not.toMatch(RAW_KEY_PATTERN);
  });

  test('renders all authenticated Admin routes in pt-BR with zero raw i18n keys or missing-key warnings', async ({
    page
  }) => {
    const consoleWarnings: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'warning' && msg.text().includes('Missing translation')) {
        consoleWarnings.push(msg.text());
      }
    });

    await page.goto('/login');
    await page.getByRole('button', { name: 'Usar Admin' }).click();
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    const routesToCheck: Array<{ path: string; heading: string; postAction?: () => Promise<void> }> = [
      {
        path: '/dashboard',
        heading: 'Quadro Societário',
        postAction: async () => {
          await page.getByRole('tab', { name: /Livro-Razão de Movimentações/ }).click();
          await expect(page.getByText('Registrado (UTC)')).toBeVisible();
        }
      },
      { path: '/campaigns', heading: 'Campanhas de Aquisição de Cotas' },
      { path: '/approvals', heading: 'Fila de Aprovações' },
      { path: '/treasury', heading: 'Tesouraria e Lotes de Cotas' },
      { path: '/partners', heading: 'Pessoas e Sócios' }
    ];

    for (const r of routesToCheck) {
      await page.goto(r.path);
      await expect(page.getByRole('heading', { name: r.heading, exact: true })).toBeVisible();
      if (r.postAction) {
        await r.postAction();
      }
      const bodyText = await page.locator('body').innerText();
      expect(bodyText, `Raw i18n key leaked on ${r.path}`).not.toMatch(RAW_KEY_PATTERN);
    }

    expect(consoleWarnings).toEqual([]);
  });
});
