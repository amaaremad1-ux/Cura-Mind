import { expect, test } from '@playwright/test';

test('application shell loads without uncaught errors', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle(/Patient Health/i);
  await expect(page.locator('#root')).not.toBeEmpty();

  expect(pageErrors).toEqual([]);
});

test('model registry renders the registered UCI benchmark', async ({ page }) => {
  await page.goto('/models', { waitUntil: 'domcontentloaded' });

  await expect(
    page.getByText('UCI 30-day readmission benchmark', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Not for clinical use').first()).toBeVisible();
  await expect(page.getByText('No external validation', { exact: true }).first()).toBeVisible();
});

test('data-mode badge does not leak provider credentials', async ({ page }) => {
  await page.goto('/settings', { waitUntil: 'domcontentloaded' });
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(/sk-[A-Za-z0-9_-]{20,}/);
});
