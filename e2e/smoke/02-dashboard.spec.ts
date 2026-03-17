import { test, expect } from '@playwright/test';
import { DashboardPage } from '../pages/DashboardPage';

test.describe('Dashboard', () => {
  test('dashboard loads with welcome message', async ({ page }) => {
    const dashboard = new DashboardPage(page);
    await dashboard.goto();
    await dashboard.expectLoaded();
  });

  test('navigation links are visible', async ({ page }) => {
    const dashboard = new DashboardPage(page);
    await dashboard.goto();

    await expect(dashboard.proposalsTab).toBeVisible();
    await expect(dashboard.contractsTab).toBeVisible();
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
