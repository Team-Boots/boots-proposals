import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test('dashboard loads with welcome message', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Welcome back')).toBeVisible();
  });

  test('navigation links are visible', async ({ page }) => {
    await page.goto('/dashboard');

    // PortalHeader nav tabs (rendered as buttons, not links)
    await expect(page.getByRole('button', { name: /proposals/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /contracts/i })).toBeVisible();
  });

  test('proposals list page loads without error', async ({ page }) => {
    await page.goto('/proposals');
    await expect(page).toHaveURL(/\/proposals/);
    await expect(page.locator('body')).not.toContainText('Application error');
  });

  test('contracts list page loads without error', async ({ page }) => {
    await page.goto('/contracts');
    await expect(page).toHaveURL(/\/contracts/);
    await expect(page.locator('body')).not.toContainText('Application error');
  });
});
