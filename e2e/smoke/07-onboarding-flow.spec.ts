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
  // TC-E2E-ONB-02: Already-onboarded user is redirected to dashboard
  // global-setup guarantees onboarding is complete, so /onboarding MUST redirect to /dashboard
  test('already-onboarded user is redirected to dashboard', async ({ page }) => {
    await page.goto('/onboarding');

    // Must redirect to dashboard — not stay on onboarding
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });
  });
});
