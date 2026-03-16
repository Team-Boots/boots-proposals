import { test, expect } from '@playwright/test';

test.describe('Landing page — Product Hunt readiness', () => {
  test('loads with hero headline', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    // Hero headline should be visible
    const heading = page.locator('h1').first();
    await expect(heading).toBeVisible({ timeout: 10_000 });
  });

  test('SalesChat widget is visible', async ({ page }) => {
    await page.goto('/');
    // SalesChat renders a chat bubble or widget
    const chat = page.locator('[data-testid="sales-chat"], [data-testid="chat-bubble"]').first();
    await expect(chat).toBeVisible({ timeout: 10_000 });
  });

  test('pricing section renders plan names', async ({ page }) => {
    await page.goto('/pricing');
    await page.waitForLoadState('domcontentloaded');

    // Should contain at least one plan name
    const body = await page.textContent('body');
    const hasPlans = body?.includes('Starter') || body?.includes('Professional') || body?.includes('Enterprise') || body?.includes('Free');
    expect(hasPlans).toBeTruthy();
  });

  test('no console errors on landing page', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    // Filter out known non-critical errors (e.g., Sentry, analytics)
    const critical = errors.filter(
      e => !e.includes('sentry') && !e.includes('Sentry') && !e.includes('analytics') && !e.includes('Failed to load resource')
    );
    expect(critical).toHaveLength(0);
  });

  test('key CTAs are visible and linked', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    // Look for primary CTA links/buttons
    const body = await page.textContent('body');
    expect(body).toBeTruthy();

    // At least one CTA should exist pointing to signup or pricing
    const signupLink = page.locator('a[href*="signup"], a[href*="pricing"], button:has-text("Start"), button:has-text("Try")').first();
    await expect(signupLink).toBeVisible({ timeout: 5_000 });
  });
});
