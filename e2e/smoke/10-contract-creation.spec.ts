import { test, expect } from '@playwright/test';

test.describe('Contract creation', () => {
  let contractId: string | null = null;

  test('create contract via API', async ({ request }) => {
    const response = await request.post('/api/contracts', {
      data: {
        title: '_E2E_CONTRACT_TEST',
        client_name: 'E2E Test Client',
        content: 'This is an automated e2e test contract. Please ignore.',
      },
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.id).toBeTruthy();
    contractId = body.id;
  });

  test('contract editor loads', async ({ page }) => {
    test.skip(!contractId, 'No contract was created');

    await page.goto(`/contracts/${contractId}`);
    await page.waitForLoadState('domcontentloaded');

    const body = await page.textContent('body');
    expect(body).not.toContain('Application error');
  });

  test('cleanup: delete test contract', async ({ request }) => {
    test.skip(!contractId, 'No contract to clean up');

    const response = await request.delete(`/api/contracts/${contractId}`);
    expect(response.status()).toBe(200);
  });
});
