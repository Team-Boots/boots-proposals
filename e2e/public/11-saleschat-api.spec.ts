import { test, expect } from '@playwright/test';

test.describe('Public API endpoints', () => {
  test('POST /api/public/chat returns message', async ({ request }) => {
    const response = await request.post('/api/public/chat', {
      data: {
        messages: [{ role: 'user', content: 'Hello, I need help with a proposal' }],
      },
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.message).toBeTruthy();
  });

  test('POST /api/public/scan-website returns profile or error', async ({ request }) => {
    const response = await request.post('/api/public/scan-website', {
      data: { url: 'https://example.com' },
    });

    // example.com may not have parseable content — accept 200 or 422
    expect([200, 422]).toContain(response.status());
    if (response.status() === 200) {
      const body = await response.json();
      expect(body.profile).toBeTruthy();
    }
  });

  test('POST /api/public/leads with valid data returns success', async ({ request }) => {
    const response = await request.post('/api/public/leads', {
      data: {
        name: 'E2E Test Lead',
        email: `e2e-test-${Date.now()}@example.com`,
        website_url: 'https://example.com',
        profile: { companyName: 'Test Company' },
      },
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
  });

  test('POST /api/public/leads with missing email returns 400', async ({ request }) => {
    const response = await request.post('/api/public/leads', {
      data: {
        name: 'No Email Lead',
      },
    });

    expect(response.status()).toBe(400);
  });
});
