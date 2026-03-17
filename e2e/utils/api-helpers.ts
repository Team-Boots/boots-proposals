import { type APIRequestContext, expect } from '@playwright/test';

/** Verify the health endpoint returns 200 */
export async function expectHealthy(request: APIRequestContext) {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
}

/** Verify an endpoint returns 401 or 403 for unauthenticated requests */
export async function expectAuthRequired(request: APIRequestContext, url: string) {
  const response = await request.get(url);
  expect([401, 403]).toContain(response.status());
}
