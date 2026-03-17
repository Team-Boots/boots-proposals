import { test, expect } from '@playwright/test';
import { createTestProposal } from '../utils/test-data';

let proposalId: string | null = null;
let proposalCleanup: (() => Promise<void>) | null = null;

test.describe('Proposal CRUD', () => {
  test('create a proposal via API', async ({ request }) => {
    const proposal = await createTestProposal(request);
    proposalId = proposal.id;
    proposalCleanup = proposal.cleanup;
  });

  test('proposal appears in list', async ({ page }) => {
    test.skip(!proposalId, 'No proposal was created');

    await page.goto('/proposals');
    await expect(page.getByText('_SMOKE_TEST_PROPOSAL').first()).toBeVisible({ timeout: 10_000 });
  });

  test('proposal editor loads', async ({ page }) => {
    test.skip(!proposalId, 'No proposal was created');

    await page.goto(`/edit/${proposalId}`);
    await expect(page.locator('body')).not.toContainText('Application error');
    await expect(page.getByText('_SMOKE_TEST_PROPOSAL')).toBeVisible({ timeout: 10_000 });
  });

  test.afterAll(async () => {
    if (proposalCleanup) await proposalCleanup();
  });
});
