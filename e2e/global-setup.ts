import { test as setup } from '@playwright/test';

setup('authenticate smoke test user', async ({ page }) => {
  await page.goto('/login');

  await page.fill('input#email', process.env.SMOKE_TEST_EMAIL!);
  await page.fill('input#password', process.env.SMOKE_TEST_PASSWORD!);
  await page.click('button[type="submit"]');

  // Wait for successful redirect to dashboard
  await page.waitForURL('**/dashboard', { timeout: 15_000 });

  // Save auth state for all subsequent tests
  await page.context().storageState({ path: './e2e/.auth/smoke-user.json' });
});
