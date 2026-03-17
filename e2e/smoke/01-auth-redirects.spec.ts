import { test, expect } from '@playwright/test';

test.describe('Auth redirects @p0', () => {
  test('unauthenticated user visiting /dashboard is redirected to /login', async ({ page }) => {
    // This test runs in the "unauth" project — no storageState, no cookies
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('unauthenticated API call returns 401', async ({ request }) => {
    // request context also has no cookies in the "unauth" project
    const response = await request.get('/api/proposals');
    expect(response.status()).toBe(401);
  });
});
