import { test, expect } from '@playwright/test';
import { createTestContract } from '../utils/test-data';

let contractId: string | null = null;

test.describe('Contract creation', () => {
  test('create contract via API', async ({ request }) => {
    const contract = await createTestContract(request);
    contractId = contract.id;
  });

  test('contract editor loads', async ({ page }) => {
    test.skip(!contractId, 'No contract was created');

    await page.goto(`/contracts/${contractId}`);
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('body')).not.toContainText('Application error');
  });

  test.afterAll(async ({ request }) => {
    if (contractId) await request.delete(`/api/contracts/${contractId}`).catch(() => {});
  });
});
