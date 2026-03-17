import { test as setup } from '@playwright/test';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';

setup('authenticate smoke test user', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(process.env.SMOKE_TEST_EMAIL!, process.env.SMOKE_TEST_PASSWORD!);

  // After login, user lands on /dashboard OR /onboarding (if cookie expired)
  await page.waitForURL(/\/(dashboard|onboarding)/, { timeout: 15_000 });

  if (page.url().includes('/onboarding')) {
    const onboarding = new OnboardingPage(page);
    await onboarding.skipOnboarding();
  }

  // Save auth state for all subsequent tests
  await page.context().storageState({ path: './e2e/.auth/smoke-user.json' });
});
