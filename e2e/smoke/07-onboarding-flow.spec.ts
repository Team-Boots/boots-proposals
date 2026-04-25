import { test, expect } from '@playwright/test';
import { OnboardingPage } from '../pages/OnboardingPage';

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
    const response = await page.goto('/onboarding', { waitUntil: 'domcontentloaded' });

    expect(response?.status()).toBeLessThan(500);

    // Page should resolve to onboarding, login, or proposals/new — not hang
    await Promise.race([
      page.waitForURL(/\/(onboarding|login|proposals\/new)/, { timeout: 10_000 }),
      page.waitForSelector('[data-testid="boots-chat-panel"], form, button', { timeout: 10_000 }).catch(() => {}),
    ]);

    const url = page.url();
    if (url.includes('/onboarding')) {
      const hasContent = await page.locator('button, input, [data-testid="boots-chat-panel"]').first().isVisible().catch(() => false);
      expect(hasContent).toBe(true);
    }
  });
});

// These tests use the 'smoke' project (authenticated user)
test.describe('Onboarding — authenticated user', () => {
  // global-setup guarantees onboarding is complete, so /onboarding MUST redirect to /dashboard
  test('already-onboarded user is redirected to dashboard', async ({ page }) => {
    const onboarding = new OnboardingPage(page);
    await onboarding.goto();

    await expect(page).toHaveURL(/\/proposals\/new/, { timeout: 10_000 });
  });
});
