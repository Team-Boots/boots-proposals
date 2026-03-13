import { test, expect } from '@playwright/test';

test.describe('Public API endpoints', () => {
  test('POST /api/public/chat returns message', async ({ request }) => {
    const response = await request.post('/api/public/chat', {
      data: { message: 'Hello, I need help with a proposal' },
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.message).toBeTruthy();
  });

  test('POST /api/public/scan-website returns profile', async ({ request }) => {
    const response = await request.post('/api/public/scan-website', {
      data: { url: 'https://example.com' },
    });

    // Should succeed or return a structured response
    expect([200, 422]).toContain(response.status());
    if (response.status() === 200) {
      const body = await response.json();
      expect(body).toBeTruthy();
    }
  });

  test('POST /api/public/leads with valid data returns success', async ({ request }) => {
    const response = await request.post('/api/public/leads', {
      data: {
        name: 'E2E Test Lead',
        email: `e2e-test-${Date.now()}@example.com`,
        company: 'Test Company',
        message: 'Automated e2e test — please ignore',
      },
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
  });

  test('POST /api/public/leads with missing email returns 422', async ({ request }) => {
    const response = await request.post('/api/public/leads', {
      data: {
        name: 'No Email Lead',
        company: 'Test Company',
      },
    });

    expect(response.status()).toBe(422);
  });
});
