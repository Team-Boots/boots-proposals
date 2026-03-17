import { test as setup, chromium } from '@playwright/test';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';

async function authenticateUser(
  baseURL: string,
  email: string,
  password: string,
  storageStatePath: string,
) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();

  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(email, password);

  // After login, user lands on /dashboard OR /onboarding (if cookie expired)
  await page.waitForURL(/\/(dashboard|onboarding)/, { timeout: 15_000 });

  if (page.url().includes('/onboarding')) {
    const onboarding = new OnboardingPage(page);
    await onboarding.skipOnboarding();
  }

  await context.storageState({ path: storageStatePath });
  await browser.close();
}

setup('authenticate smoke test users', async () => {
  const baseURL = process.env.SMOKE_TEST_URL || 'https://boots-proposals.vercel.app';

  // Tenant A — primary smoke test user
  await authenticateUser(
    baseURL,
    process.env.SMOKE_TEST_EMAIL!,
    process.env.SMOKE_TEST_PASSWORD!,
    './e2e/.auth/smoke-user.json',
  );

  // Tenant B — second org user for isolation tests
  if (process.env.SMOKE_TEST_B_EMAIL && process.env.SMOKE_TEST_B_PASSWORD) {
    await authenticateUser(
      baseURL,
      process.env.SMOKE_TEST_B_EMAIL,
      process.env.SMOKE_TEST_B_PASSWORD,
      './e2e/.auth/tenant-b-user.json',
    );
  }
});
