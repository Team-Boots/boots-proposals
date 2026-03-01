import { test, expect } from '@playwright/test';

test.describe('Settings pages', () => {
  test('settings page loads', async ({ page }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.locator('body')).not.toContainText('Application error');
  });

  test('billing page loads', async ({ page }) => {
    await page.goto('/settings/billing');
    await expect(page).toHaveURL(/\/settings\/billing/);
    await expect(page.locator('body')).not.toContainText('Application error');
  });

  test('branding page loads', async ({ page }) => {
    await page.goto('/settings/branding');
    await expect(page).toHaveURL(/\/settings\/branding/);
    await expect(page.locator('body')).not.toContainText('Application error');
  });
});
