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

  // After login, user lands on /proposals/new (via /dashboard redirect) OR /onboarding.
  // If the login itself fails (e.g. stale CI creds), Supabase shows an inline error and
  // never redirects — surface that error instead of a generic 30s timeout.
  try {
    await page.waitForURL(/\/(dashboard|proposals\/new|onboarding)/, { timeout: 30_000 });
  } catch (err) {
    const visibleError = await page
      .locator('p.text-red-600')
      .first()
      .textContent({ timeout: 1_000 })
      .catch(() => null);
    const currentUrl = page.url();
    await browser.close();
    throw new Error(
      `Smoke login failed for ${email}.\n` +
      `  - Final URL: ${currentUrl}\n` +
      `  - Visible error on page: ${visibleError ?? '(none)'}\n` +
      `  - Original: ${(err as Error).message}`,
    );
  }

  if (page.url().includes('/onboarding')) {
    const onboarding = new OnboardingPage(page);
    await onboarding.skipOnboarding();
  }

  await context.storageState({ path: storageStatePath });
  await browser.close();
}

setup('authenticate smoke test users', async () => {
  const baseURL = process.env.SMOKE_TEST_URL || 'https://agentboots.ai';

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
