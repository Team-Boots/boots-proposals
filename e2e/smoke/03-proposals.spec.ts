import { test, expect } from '@playwright/test';

let createdProposalId: string | null = null;

test.describe('Proposal CRUD', () => {
  test('create a proposal via API', async ({ request }) => {
    const response = await request.post('/api/proposals', {
      data: {
        project_name: '_SMOKE_TEST_PROPOSAL',
        client_name: 'Smoke Test Client',
        subtitle: 'Automated smoke test — safe to delete',
      },
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.id).toBeTruthy();
    expect(body.project_name).toBe('_SMOKE_TEST_PROPOSAL');
    createdProposalId = body.id;
  });

  test('proposal appears in list', async ({ page }) => {
    test.skip(!createdProposalId, 'No proposal was created');

    await page.goto('/proposals');
    await expect(page.getByText('_SMOKE_TEST_PROPOSAL').first()).toBeVisible({ timeout: 10_000 });
  });

  test('proposal editor loads', async ({ page }) => {
    test.skip(!createdProposalId, 'No proposal was created');

    await page.goto(`/edit/${createdProposalId}`);
    await expect(page.locator('body')).not.toContainText('Application error');
    // Editor should render with the proposal data loaded
    await expect(page.getByText('_SMOKE_TEST_PROPOSAL')).toBeVisible({ timeout: 10_000 });
  });
});
