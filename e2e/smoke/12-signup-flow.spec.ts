import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Signup Page Form Rendering & Validation
 *
 * These tests verify the /signup page renders correctly and handles
 * client-side validation. They do NOT submit the form to avoid
 * consuming real invite codes or creating real users in production.
 *
 * Auth method tabs: Email (default) and Phone
 * OAuth: "Continue with Google" button
 * Redirect: Authenticated users visiting /signup -> /dashboard
 */

test.describe('Signup page — form rendering (unauthenticated)', () => {
  // Override storageState for this describe block so tests run unauthenticated.
  // The smoke project injects auth cookies; we need to clear them for signup tests.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('signup page loads and displays heading', async ({ page }) => {
    const response = await page.goto('/signup');
    expect(response?.status()).toBeLessThan(500);

    const heading = page.locator('h1');
    await expect(heading).toHaveText('Create your account', { timeout: 10_000 });
  });

  test('email tab is selected by default with all required fields', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    // Invite code field
    const inviteCode = page.locator('input#inviteCode');
    await expect(inviteCode).toBeVisible();
    await expect(inviteCode).toHaveAttribute('required', '');

    // Full name field
    const fullName = page.locator('input#fullName');
    await expect(fullName).toBeVisible();
    await expect(fullName).toHaveAttribute('required', '');

    // Company name field (optional — no required attribute)
    const orgName = page.locator('input#orgName');
    await expect(orgName).toBeVisible();

    // Email field
    const emailInput = page.locator('input#email');
    await expect(emailInput).toBeVisible();
    await expect(emailInput).toHaveAttribute('type', 'email');
    await expect(emailInput).toHaveAttribute('required', '');

    // Password field
    const passwordInput = page.locator('input#password');
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(passwordInput).toHaveAttribute('required', '');
  });

  test('Create Account button is present', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeVisible();
    await expect(submitBtn).toHaveText('Create Account');
  });

  test('Continue with Google button is present', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const googleBtn = page.getByText('Continue with Google');
    await expect(googleBtn).toBeVisible();
  });

  test('terms checkbox toggles correctly', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const checkbox = page.locator('input[type="checkbox"]').first();
    await expect(checkbox).not.toBeChecked();

    await checkbox.check();
    await expect(checkbox).toBeChecked();

    await checkbox.uncheck();
    await expect(checkbox).not.toBeChecked();
  });

  test('terms links point to /terms and /privacy', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const termsLink = page.locator('a[href="/terms"]').first();
    await expect(termsLink).toBeVisible();
    await expect(termsLink).toHaveText('terms of service');

    const privacyLink = page.locator('a[href="/privacy"]').first();
    await expect(privacyLink).toBeVisible();
    await expect(privacyLink).toHaveText('privacy policy');
  });

  test('invite code input auto-uppercases typed text', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const inviteCode = page.locator('input#inviteCode');
    await inviteCode.fill('boots-test-abc');

    // The onChange handler calls .toUpperCase() on the value
    await expect(inviteCode).toHaveValue('BOOTS-TEST-ABC');
  });

  test('Request Access mailto link is present', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const requestLink = page.locator('a[href^="mailto:damara@bootsagentai.com"]').first();
    await expect(requestLink).toBeVisible();
    await expect(requestLink).toContainText('Request Access');
  });

  test('Log in link points to /login', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const loginLink = page.locator('a[href="/login"]');
    await expect(loginLink).toBeVisible();
    await expect(loginLink).toHaveText('Log in');
  });

  test('plan query param shows selected plan', async ({ page }) => {
    await page.goto('/signup?plan=starter');
    await page.waitForLoadState('domcontentloaded');

    const planText = page.getByText('Selected plan: Starter');
    await expect(planText).toBeVisible();
  });

  test('company name field is optional (no required attribute)', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const orgName = page.locator('input#orgName');
    const hasRequired = await orgName.getAttribute('required');
    expect(hasRequired).toBeNull();
  });

  test('password field enforces minLength of 8', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    const passwordInput = page.locator('input#password');
    const minLength = await passwordInput.getAttribute('minlength');
    expect(minLength).toBe('8');
  });
});

test.describe('Signup page — phone auth tab', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('switching to Phone tab shows phone-specific fields', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    // Click the Phone tab
    const phoneTab = page.getByRole('button', { name: 'Phone' });
    await phoneTab.click();

    // Phone tab should now be active — email/password fields disappear
    await expect(page.locator('input#email')).not.toBeVisible();
    await expect(page.locator('input#password')).not.toBeVisible();

    // Phone-specific fields appear
    const inviteCodePhone = page.locator('input#inviteCodePhone');
    await expect(inviteCodePhone).toBeVisible();

    const fullNamePhone = page.locator('input#fullNamePhone');
    await expect(fullNamePhone).toBeVisible();

    const orgNamePhone = page.locator('input#orgNamePhone');
    await expect(orgNamePhone).toBeVisible();

    // Send Verification Code button should be present
    const sendBtn = page.getByText('Send Verification Code');
    await expect(sendBtn).toBeVisible();
  });

  test('switching back to Email tab restores email fields', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    // Switch to Phone
    await page.getByRole('button', { name: 'Phone' }).click();
    await expect(page.locator('input#email')).not.toBeVisible();

    // Switch back to Email
    await page.getByRole('button', { name: 'Email' }).click();
    await expect(page.locator('input#email')).toBeVisible();
    await expect(page.locator('input#password')).toBeVisible();

    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toHaveText('Create Account');
  });
});

test.describe('Signup page — form validation (unauthenticated)', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('submitting without terms agreement shows error', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    // Fill all required fields but do NOT check the terms checkbox
    await page.locator('input#inviteCode').fill('BOOTS-TEST-001');
    await page.locator('input#fullName').fill('Test User');
    await page.locator('input#email').fill('test@example.com');
    await page.locator('input#password').fill('testpassword123');

    // Intercept the fetch to prevent actual API call
    await page.route('**/api/auth/signup', route => route.abort());

    // Submit the form
    await page.locator('button[type="submit"]').click();

    // Should show terms error (client-side validation, no network call)
    const errorMsg = page.locator('text=Please agree to the terms of service');
    await expect(errorMsg).toBeVisible({ timeout: 5_000 });
  });

  test('browser-native validation prevents submit when required fields empty', async ({ page }) => {
    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    // Intercept fetch to confirm no API call is made
    let apiCalled = false;
    await page.route('**/api/auth/signup', () => { apiCalled = true; });

    // Click submit without filling anything
    await page.locator('button[type="submit"]').click();

    // Browser native validation should prevent form submission
    // (required fields trigger :invalid pseudo-class)
    expect(apiCalled).toBe(false);
  });
});

test.describe('Signup page — authenticated user redirect', () => {
  // This block uses the default smoke project storageState (authenticated)
  // so it must NOT use test.use({ storageState: ... })

  test('authenticated user visiting /signup is redirected to /dashboard', async ({ page }) => {
    await page.goto('/signup');

    // Middleware redirects authenticated users from /signup to /dashboard
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
  });
});

test.describe('Signup page — no console errors', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('signup page loads without critical console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/signup');
    await page.waitForLoadState('domcontentloaded');

    // Filter out known non-critical errors (Sentry, analytics, resource loading)
    const critical = errors.filter(
      e =>
        !e.includes('sentry') &&
        !e.includes('Sentry') &&
        !e.includes('analytics') &&
        !e.includes('Failed to load resource'),
    );
    expect(critical).toHaveLength(0);
  });
});
