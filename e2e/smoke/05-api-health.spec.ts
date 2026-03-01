import { test, expect } from '@playwright/test';

test.describe('API health', () => {
  test('health endpoint returns healthy', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.status).toBe('healthy');
  });

  test('proposals API returns 200', async ({ request }) => {
    const response = await request.get('/api/proposals');
    expect(response.status()).toBe(200);
  });

  test('contracts API returns 200', async ({ request }) => {
    const response = await request.get('/api/contracts');
    expect(response.status()).toBe(200);
  });
});
