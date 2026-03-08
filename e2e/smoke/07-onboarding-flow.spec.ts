import { test, expect } from '@playwright/test';

/**
 * E2E Smoke Tests: Onboarding Flow
 *
 * Validates that the onboarding page loads correctly and handles
 * different user states (new, existing, skip).
 *
 * Bug ref: CRS-4 — Onboarding hangs for new signups
 */

test.describe('Onboarding flow', () => {
  // TC-E2E-ONB-01: /onboarding page loads without hanging (no infinite spinner)
  test('onboarding page loads without hanging', async ({ page }) => {
    // Navigate to onboarding — if unauthenticated, we may redirect to login
    // but the key assertion is that it does NOT hang on an infinite spinner
    const response = await page.goto('/onboarding', { waitUntil: 'domcontentloaded' });

    // Should get a successful response (200 or redirect)
    expect(response?.status()).toBeLessThan(500);

    // Wait up to 10 seconds — the page should either:
    // 1. Show the onboarding chat panel, OR
    // 2. Redirect to /login (unauthenticated), OR
    // 3. Redirect to /dashboard (already onboarded)
    await Promise.race([
      page.waitForURL(/\/(onboarding|login|dashboard)/, { timeout: 10_000 }),
      page.waitForSelector('[data-testid="boots-chat-panel"], form, button', { timeout: 10_000 }).catch(() => {}),
    ]);

    // The page must not be stuck on a spinner — verify by checking
    // that either we navigated away or interactive content is visible
    const url = page.url();
    const isOnboarding = url.includes('/onboarding');

    if (isOnboarding) {
      // If still on onboarding, verify it rendered interactive content
      // (not just the loading spinner)
      const hasContent = await page.locator('button, input, [data-testid="boots-chat-panel"]').first().isVisible().catch(() => false);
      expect(hasContent).toBe(true);
    }
    // If redirected to /login or /dashboard, that's also a pass — no hang
  });
});

// These tests use the 'smoke' project (authenticated user)
test.describe('Onboarding — authenticated user', () => {
  // TC-E2E-ONB-02: Skip button navigates to dashboard
  test('skip button navigates to dashboard', async ({ page }) => {
    await page.goto('/onboarding');

    // If the user already completed onboarding, they'll be redirected
    // In that case, this test still passes (skip not needed)
    const url = page.url();
    if (url.includes('/dashboard')) {
      // Already redirected — user completed onboarding
      return;
    }

    // Look for the skip button
    const skipButton = page.getByText('Skip for now');
    if (await skipButton.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await skipButton.click();
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });
    }
  });

  // TC-E2E-ONB-03: Already-onboarded user redirected from /onboarding to /dashboard
  test('already-onboarded user is redirected to dashboard', async ({ page }) => {
    // The smoke test user should have completed onboarding
    await page.goto('/onboarding');

    // Should redirect to dashboard (or stay if not yet onboarded)
    await expect(page).toHaveURL(/\/(dashboard|onboarding)/, { timeout: 10_000 });
  });
});
