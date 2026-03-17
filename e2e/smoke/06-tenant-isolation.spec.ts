import { test, expect } from '@playwright/test';

// Boots-specific strings that should NEVER appear in non-Boots tenant content
const BOOTS_BRAND_STRINGS = [
  'Boots On The Ground AI',
  'Aurora, IL',
  'Aurora, Illinois',
  'Local to Chicagoland',
  'Builder-Owned',
  'AI Never Sleeps',
  'AI First Approach',
];

let testProposalId: string | null = null;

test.describe('Tenant isolation @p0', () => {
  test('create proposal under smoke test org', async ({ request }) => {
    const response = await request.post('/api/proposals', {
      data: {
        project_name: '_TENANT_ISO_TEST',
        client_name: 'Isolation Test Client',
        subtitle: 'Verifying no Boots branding leaks into tenant proposals',
      },
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.id).toBeTruthy();
    testProposalId = body.id;
  });

  test('proposal editor does not contain Boots branding', async ({ page }) => {
    test.skip(!testProposalId, 'No proposal was created');

    await page.goto(`/edit/${testProposalId}`);
    await page.waitForLoadState('domcontentloaded');

    // Scope to .proposal content area — avoids false positives from app shell/nav
    const proposalContent = page.locator('.proposal');
    const contentExists = await proposalContent.count();

    if (contentExists > 0) {
      const pageText = await proposalContent.textContent();
      for (const brand of BOOTS_BRAND_STRINGS) {
        expect(pageText, `Proposal content should not contain "${brand}"`).not.toContain(brand);
      }
    } else {
      // Editor may not render .proposal — check the editor panel instead
      const editorPanel = page.locator('.flex-1').first();
      await editorPanel.waitFor({ timeout: 10_000 });
      const pageText = await editorPanel.textContent();
      for (const brand of BOOTS_BRAND_STRINGS) {
        expect(pageText, `Editor content should not contain "${brand}"`).not.toContain(brand);
      }
    }
  });

  test('proposal preview does not contain Boots branding', async ({ page }) => {
    test.skip(!testProposalId, 'No proposal was created');

    await page.goto(`/preview/${testProposalId}`);
    await page.waitForLoadState('domcontentloaded');

    // Scope to .proposal content area — the rendered proposal
    const proposalContent = page.locator('.proposal');
    await proposalContent.waitFor({ timeout: 10_000 });
    const pageText = await proposalContent.textContent();

    for (const brand of BOOTS_BRAND_STRINGS) {
      expect(pageText, `Preview content should not contain "${brand}"`).not.toContain(brand);
    }
  });

  test('cleanup: delete test proposal', async ({ request }) => {
    test.skip(!testProposalId, 'No proposal to clean up');

    const response = await request.delete(`/api/proposals/${testProposalId}`);
    expect(response.status()).toBe(200);
  });
});
