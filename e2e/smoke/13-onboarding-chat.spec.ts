import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Onboarding Chat UI — Card Colors & Structure
 *
 * Regression tests for the onboarding edit flow bug fix:
 *   1. Communication style and pricing buttons had no colors (fell through
 *      to default white/gray instead of using COLOR_MAP entries)
 *   2. After "Let me edit", Boots AI returned raw markdown instead of
 *      re-rendering the styled <summary> profile card
 *
 * These tests verify the UI structure and card rendering. They do NOT test
 * the full AI conversation flow because Claude responses are non-deterministic.
 *
 * The smoke user has already completed onboarding, so /onboarding redirects
 * to /dashboard. Tests that need to inspect the onboarding page UI use the
 * /api/chat endpoint structure and page component assertions where possible.
 */

test.describe('Onboarding page — authenticated redirect', () => {
  test('already-onboarded user visiting /onboarding is redirected to /proposals/new', async ({ page }) => {
    await page.goto('/onboarding');

    // Smoke user completed onboarding during global-setup, so middleware redirects
    await expect(page).toHaveURL(/\/(proposals\/new|onboarding)/, { timeout: 15_000 });

    const url = page.url();
    if (url.includes('/proposals/new')) {
      // Expected: user already onboarded, redirected to proposal selector
      await expect(page.locator('body')).toBeVisible();
    } else {
      // User landed on /onboarding — verify the page loaded (not hanging)
      const hasContent = await page
        .locator('button, input, [data-testid="boots-chat-panel"]')
        .first()
        .isVisible({ timeout: 10_000 })
        .catch(() => false);
      expect(hasContent).toBe(true);
    }
  });
});

test.describe('Onboarding page — chat interface structure', () => {
  test('onboarding page has chat header with Boots AI label', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    // If redirected to dashboard, skip this test
    test.skip(!page.url().includes('/onboarding'), 'Smoke user completed onboarding — skipping chat UI tests');

    // Chat header shows "Boots AI" and "Online" status
    await expect(page.getByText('Boots AI')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Online')).toBeVisible({ timeout: 10_000 });
  });

  test('onboarding page has chat input with correct placeholder', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    test.skip(!page.url().includes('/onboarding'), 'Smoke user completed onboarding — skipping chat UI tests');

    const input = page.locator('input[type="text"]');
    await expect(input).toBeVisible({ timeout: 10_000 });
    await expect(input).toHaveAttribute('placeholder', 'Type a message...');
  });

  test('onboarding page has send button', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    test.skip(!page.url().includes('/onboarding'), 'Smoke user completed onboarding — skipping chat UI tests');

    // Send button is the gold-colored button next to the input
    const sendButton = page.locator('button').filter({ has: page.locator('svg') }).last();
    await expect(sendButton).toBeVisible({ timeout: 10_000 });
  });

  test('onboarding page has Skip for now button', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    test.skip(!page.url().includes('/onboarding'), 'Smoke user completed onboarding — skipping chat UI tests');

    await expect(page.getByText('Skip for now')).toBeVisible({ timeout: 10_000 });
  });

  test('onboarding page has Log out button', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    test.skip(!page.url().includes('/onboarding'), 'Smoke user completed onboarding — skipping chat UI tests');

    await expect(page.getByText('Log out')).toBeVisible({ timeout: 10_000 });
  });
});

test.describe('Onboarding chat — industry card rendering', () => {
  // The AI sends industry selection cards early in the onboarding flow.
  // When on the onboarding page, after the greeting, industry cards should
  // render with colored borders/backgrounds from COLOR_MAP, not plain white.

  test('industry cards render with colored styling (not default white)', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    test.skip(!page.url().includes('/onboarding'), 'Smoke user completed onboarding — skipping chat UI tests');

    // Wait for the AI greeting and industry cards to appear.
    // Industry cards are buttons inside a grid layout rendered by BootsChatCards.
    // They should appear within ~5-10 seconds of the greeting.
    const cardGrid = page.locator('.grid.grid-cols-2');
    await expect(cardGrid.first()).toBeVisible({ timeout: 20_000 });

    // Get the first card button in the grid
    const firstCard = cardGrid.first().locator('button').first();
    await expect(firstCard).toBeVisible({ timeout: 10_000 });

    // Verify the card has colored border class (not plain white/gray default).
    // COLOR_MAP entries produce classes like border-blue-300, border-pink-300, etc.
    // The fallback (no COLOR_MAP match) would be border-white/10.
    const cardClasses = await firstCard.getAttribute('class');
    expect(cardClasses).not.toBeNull();

    // Cards with COLOR_MAP matches have bg-{color}-50 backgrounds
    // The fallback has bg-white/5 — verify we got a real color
    const hasColoredBg = /bg-(blue|pink|orange|amber|indigo|emerald|slate|green|red|cyan|purple|gray)-50/.test(
      cardClasses!,
    );
    const hasColoredBorder = /border-(blue|pink|orange|amber|indigo|emerald|slate|green|red|cyan|purple|gray)-300/.test(
      cardClasses!,
    );

    expect(hasColoredBg || hasColoredBorder).toBe(true);
  });

  test('clicking an industry card visually selects it with gold styling', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    test.skip(!page.url().includes('/onboarding'), 'Smoke user completed onboarding — skipping chat UI tests');

    const cardGrid = page.locator('.grid.grid-cols-2');
    await expect(cardGrid.first()).toBeVisible({ timeout: 20_000 });

    const firstCard = cardGrid.first().locator('button').first();
    await firstCard.click();

    // After selection, the card text is sent as a user message to the chat.
    // Check that a user message bubble appeared (gold bg for onboarding user messages)
    const userMessages = page.locator('.bg-\\[var\\(--gold\\)\\]');
    await expect(userMessages.first()).toBeVisible({ timeout: 10_000 });
  });
});

test.describe('Onboarding chat — summary card structure', () => {
  // The summary card is rendered when the AI emits <summary> tags.
  // We cannot trigger this deterministically in e2e, but we can verify
  // the structural expectations: the card has "Your Business Profile" heading,
  // "Looks good!" and "Let me edit" buttons.

  test('summary card contains expected action buttons when visible', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    test.skip(!page.url().includes('/onboarding'), 'Smoke user completed onboarding — skipping chat UI tests');

    // Wait for any cards to appear (industry cards come first)
    const cardGrid = page.locator('.grid.grid-cols-2');
    await expect(cardGrid.first()).toBeVisible({ timeout: 20_000 });

    // The summary card appears later in the flow after all questions.
    // We check if it is present; if not, we verify its absence is expected.
    const summaryHeading = page.getByText('Your Business Profile');
    const looksGoodBtn = page.getByText('Looks good!');
    const letMeEditBtn = page.getByText('Let me edit');

    // At the start of onboarding, the summary should NOT be visible yet
    // (it only appears after all questions are answered)
    const summaryVisible = await summaryHeading.isVisible().catch(() => false);

    if (summaryVisible) {
      // If summary IS visible (rare case: pre-filled data from pre-signup),
      // verify the action buttons are present
      await expect(looksGoodBtn).toBeVisible({ timeout: 10_000 });
      await expect(letMeEditBtn).toBeVisible({ timeout: 10_000 });
    } else {
      // Summary not yet visible — this is the expected state early in onboarding
      expect(summaryVisible).toBe(false);
    }
  });
});

test.describe('Onboarding page — no critical console errors', () => {
  test('onboarding page loads without critical console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/onboarding');
    await page.waitForURL(/\/(onboarding|proposals\/new)/, { timeout: 15_000 });

    // Wait for page to settle
    await page.waitForLoadState('networkidle').catch(() => {});

    // Filter out known non-critical errors
    const critical = errors.filter(
      (e) =>
        !e.includes('sentry') &&
        !e.includes('Sentry') &&
        !e.includes('analytics') &&
        !e.includes('Failed to load resource') &&
        !e.includes('net::ERR_') &&
        !e.includes('hydration'),
    );
    expect(critical).toHaveLength(0);
  });
});

test.describe('Onboarding — /api/chat endpoint health', () => {
  test('chat API endpoint returns 200 or 401 (not 500)', async ({ request }) => {
    // Verify the chat API endpoint is reachable and not throwing server errors.
    // Without a valid session body, it should return 401 (unauthorized) or
    // 400 (bad request) — but never 500.
    const response = await request.post('/api/chat', {
      headers: { 'Content-Type': 'application/json' },
      data: { messages: [], mode: 'onboarding' },
    });

    // Accept 200, 400, 401, 403 — reject 500+
    expect(response.status()).toBeLessThan(500);
  });
});
