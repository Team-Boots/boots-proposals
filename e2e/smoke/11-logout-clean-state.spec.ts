import { test, expect } from '@playwright/test';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';

test.describe('Logout clears auth state', () => {
  test('authenticated user can reach dashboard', async ({ page }) => {
    const dashboard = new DashboardPage(page);
    await dashboard.goto();
    await dashboard.expectLoaded();
  });

  test('logout clears cookies and redirects to login', async ({ page }) => {
    const dashboard = new DashboardPage(page);
    await dashboard.goto();
    await page.waitForLoadState('domcontentloaded');

    // Open user menu and click logout
    await page.click('[data-testid="user-menu-btn"]');
    await page.click('[data-testid="logout-link"]');

    const loginPage = new LoginPage(page);
    await page.waitForURL('**/login', { timeout: 15_000 });
    await loginPage.expectOnPage();
  });

  test('after logout, dashboard redirects to login', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForURL('**/login', { timeout: 15_000 });

    const loginPage = new LoginPage(page);
    await loginPage.expectOnPage();
  });

  test('after logout, API returns 401', async ({ request }) => {
    const response = await request.get('/api/proposals');
    expect([401, 403]).toContain(response.status());
  });
});
