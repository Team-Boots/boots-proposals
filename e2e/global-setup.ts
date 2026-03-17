import { test as setup } from '@playwright/test';

setup('authenticate smoke test user', async ({ page }) => {
  await page.goto('/login');

  await page.fill('input#email', process.env.SMOKE_TEST_EMAIL!);
  await page.fill('input#password', process.env.SMOKE_TEST_PASSWORD!);
  await page.click('button[type="submit"]');

  // After login, user lands on /dashboard OR /onboarding (if cookie expired)
  await page.waitForURL(/\/(dashboard|onboarding)/, { timeout: 15_000 });

  if (page.url().includes('/onboarding')) {
    // New user or expired cookie — skip onboarding to get to dashboard
    const skipBtn = page.getByText('Skip for now');
    await skipBtn.click({ timeout: 10_000 });
    await page.waitForURL('**/dashboard', { timeout: 10_000 });
  }

  // Save auth state for all subsequent tests
  await page.context().storageState({ path: './e2e/.auth/smoke-user.json' });
});
