import { test, expect } from '@playwright/test';

// AI generation tests are expensive (real Claude API calls) — gated by env var
const skipAI = process.env.SMOKE_TEST_AI !== '1';

test.describe('Proposal generation (notes-to-proposal)', () => {
  test('generate proposal from notes', async ({ request, page }) => {
    test.skip(skipAI, 'Set SMOKE_TEST_AI=1 to run AI generation tests');
    test.slow(); // Allow 90s timeout

    // Create proposal via notes-to-proposal API
    const genResponse = await request.post('/api/generate-proposal', {
      data: {
        notes: 'Website redesign for a local bakery. Budget $5,000. Timeline 4 weeks. Need homepage, menu page, and online ordering.',
        client_name: '_E2E_GEN_TEST',
        project_name: 'E2E Generation Test',
      },
    });

    expect(genResponse.status()).toBe(200);
    const { id: jobId } = await genResponse.json();
    expect(jobId).toBeTruthy();

    // Poll job until complete (90s max)
    let attempts = 0;
    let jobResult: { status: string; result?: { proposal_id?: string } } | null = null;

    while (attempts < 30) {
      const pollResponse = await request.get(`/api/jobs/${jobId}`);
      expect(pollResponse.status()).toBe(200);
      jobResult = await pollResponse.json();

      if (jobResult?.status === 'completed' || jobResult?.status === 'failed') break;
      await new Promise(r => setTimeout(r, 3_000));
      attempts++;
    }

    expect(jobResult?.status).toBe('completed');
    const proposalId = jobResult?.result?.proposal_id;
    expect(proposalId).toBeTruthy();

    // Navigate to proposal editor — should load with content
    await page.goto(`/edit/${proposalId}`);
    await page.waitForLoadState('domcontentloaded');

    const body = await page.textContent('body');
    expect(body).toBeTruthy();
    expect(body?.length).toBeGreaterThan(100);
  });
});
