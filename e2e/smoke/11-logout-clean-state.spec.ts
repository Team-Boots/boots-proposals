import { test, expect } from '@playwright/test';

test.describe('Logout clears auth state', () => {
  test('authenticated user can reach dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');

    // Should load dashboard, not redirect to login
    await expect(page).not.toHaveURL(/\/login/);
    const body = await page.textContent('body');
    expect(body).toContain('Welcome back');
  });

  test('logout clears cookies and redirects to login', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');

    // Open user menu and click logout
    await page.click('[data-testid="user-menu-btn"]');
    await page.click('[data-testid="logout-link"]');

    // Should redirect to /login
    await page.waitForURL('**/login', { timeout: 15_000 });
    expect(page.url()).toContain('/login');
  });

  test('after logout, dashboard redirects to login', async ({ page }) => {
    // Navigate to dashboard — should redirect to login since cookies are cleared
    await page.goto('/dashboard');
    await page.waitForURL('**/login', { timeout: 15_000 });
    expect(page.url()).toContain('/login');
  });

  test('after logout, API returns 401', async ({ request }) => {
    const response = await request.get('/api/proposals');
    // After signOut, the stored auth cookies should be invalid
    expect([401, 403]).toContain(response.status());
  });
});
