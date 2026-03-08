import { test, expect } from '@playwright/test';

/**
 * E2E Smoke Tests: CSP Compliance
 *
 * Validates that Content-Security-Policy headers include required domains
 * for Stripe, Google Fonts, Vercel toolbar, and Supabase.
 *
 * Bug ref: CRS-1 — CSP missing required domains (Stripe, fonts, Vercel toolbar)
 * Bug ref: CRS-3 — Design regression traced to CSP blocking assets
 */

test.describe('CSP compliance', () => {
  // TC-E2E-CSP-01: Landing page loads without CSP violations for required domains
  test('landing page has no CSP violations for critical domains', async ({ page }) => {
    const cspViolations: string[] = [];

    // Listen for console messages that indicate CSP violations
    page.on('console', (msg) => {
      const text = msg.text();
      if (text.includes('[Report Only]') || text.includes('Content-Security-Policy')) {
        cspViolations.push(text);
      }
    });

    await page.goto('/', { waitUntil: 'networkidle' });

    // Filter for violations we care about (Stripe, fonts, Vercel)
    const criticalViolations = cspViolations.filter((v) =>
      v.includes('js.stripe.com') ||
      v.includes('fonts.googleapis.com') ||
      v.includes('fonts.gstatic.com') ||
      v.includes('vercel.live') ||
      v.includes('vercel-insights.com')
    );

    // Report any violations found for debugging
    if (criticalViolations.length > 0) {
      console.log('CSP violations found:', criticalViolations);
    }

    expect(criticalViolations).toHaveLength(0);
  });

  // TC-E2E-CSP-02: Response headers include expected CSP directives
  test('CSP headers include required domains', async ({ request }) => {
    const response = await request.get('/');
    const cspHeader =
      response.headers()['content-security-policy'] ||
      response.headers()['content-security-policy-report-only'] ||
      '';

    // Stripe must be allowed in script-src and frame-src
    expect(cspHeader).toContain('js.stripe.com');

    // Google Fonts must be allowed
    expect(cspHeader).toContain('fonts.googleapis.com');
    expect(cspHeader).toContain('fonts.gstatic.com');

    // Supabase must be allowed for connect-src
    expect(cspHeader).toContain('supabase.co');

    // Sentry must be allowed for connect-src
    expect(cspHeader).toContain('sentry.io');
  });

  // TC-E2E-CSP-03: Dashboard loads without CSP errors for Stripe
  test('dashboard page loads without Stripe CSP errors', async ({ page }) => {
    const stripeViolations: string[] = [];

    page.on('console', (msg) => {
      const text = msg.text();
      if (
        (text.includes('[Report Only]') || text.includes('Content-Security-Policy')) &&
        (text.includes('stripe.com') || text.includes('stripe'))
      ) {
        stripeViolations.push(text);
      }
    });

    await page.goto('/dashboard', { waitUntil: 'networkidle' });

    if (stripeViolations.length > 0) {
      console.log('Stripe CSP violations on dashboard:', stripeViolations);
    }

    expect(stripeViolations).toHaveLength(0);
  });
});
