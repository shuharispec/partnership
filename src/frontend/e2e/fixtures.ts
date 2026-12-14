import { expect, test as base } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('partnership.lang', 'en');
    });
    await use(page);
  }
});

export { expect };
