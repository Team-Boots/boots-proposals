import { test, expect } from '@playwright/test';
import { ProposalEditorPage } from '../pages/ProposalEditorPage';
import { SMOKE_PREFIX } from '../utils/test-data';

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

// ─── UI flow: notes page → editor with streaming section progress ────────────
//
// This test exercises the full browser-visible happy path:
//   1. Navigate to /proposals/new/notes and switch to the "Boots AI" tab
//   2. Paste meeting notes and click "Generate Proposal"
//   3. ProposalEditor auto-triggers POST /api/generate-proposal and shows the
//      loading overlay while the worker processes the job
//   4. Poll /api/jobs/{jobId} until the job completes (up to 3 minutes)
//   5. Navigate to /edit/{proposalId} and verify the editor loaded with content
//
// The section-progress pills rendered during the brain pipeline's "writing"
// status are tested here via the loading overlay that appears in ProposalEditor
// while it polls the worker job.  The proposal_id is tracked and cleaned up
// via DELETE /api/proposals/{id} after the test.
test.describe('Proposal generation UI flow (notes → editor)', () => {
  test('notes page generates proposal and editor loads with content', async ({ page, request }) => {
    test.skip(skipAI, 'Set SMOKE_TEST_AI=1 to run AI generation tests');
    test.setTimeout(3 * 60 * 1000); // 3 min — real AI generation

    const MEETING_NOTES = [
      `Meeting with ${SMOKE_PREFIX}Riverdale Coffee Co. — 2026-05-27`,
      'Project: new e-commerce website and loyalty program.',
      'Budget: $12,000. Timeline: 6 weeks.',
      'Stack preference: React frontend, Supabase backend.',
      'Key contacts: Marcus (owner), Priya (ops lead).',
      'Pain point: current site is mobile-hostile and they lose orders.',
      'Deliverables: homepage, menu page, online ordering, loyalty card UI.',
    ].join('\n');

    // ── Step 1: navigate to the notes entry page ──────────────────────────────
    await page.goto('/proposals/new/notes');
    await expect(page).toHaveURL(/\/proposals\/new\/notes/);

    // The page defaults to the "Guide" tab.  Switch to "Boots AI" to show the
    // textarea — mirrors what a real user does.
    await page.getByRole('button', { name: /Boots AI/i }).click();

    // ── Step 2: fill in notes and click Generate ──────────────────────────────
    const textarea = page.locator('textarea');
    await expect(textarea).toBeVisible();
    await textarea.fill(MEETING_NOTES);

    // Intercept the generate-proposal POST so we can capture the job id for
    // polling and cleanup without coupling to session storage internals.
    let capturedJobId: string | null = null;
    page.on('response', async (response) => {
      if (response.url().includes('/api/generate-proposal') && response.request().method() === 'POST') {
        try {
          const body = await response.json() as { id?: string };
          if (body.id) capturedJobId = body.id;
        } catch { /* non-JSON body — ignore */ }
      }
    });

    await page.getByRole('button', { name: /Generate Proposal/i }).click();

    // ── Step 3: wait for navigation away from the notes page ─────────────────
    // handleGenerate() sets sessionStorage and calls router.push('/new').
    await page.waitForURL(/\/new/, { timeout: 15_000 });

    // The ProposalEditor loading overlay should appear once the auto-trigger
    // fires.  It renders a full-screen div containing the rotating step text.
    // We give it up to 20s because the sessionStorage trigger fires in a
    // setTimeout(100ms) after the component mounts.
    const loadingOverlay = page.locator('text=Analyzing your project...').or(page.locator('text=Crafting your proposal...')).first();
    // Use a softer wait — the overlay may flash by quickly or may already be
    // gone if the network is fast.  We don't hard-fail if we miss it; the
    // poll loop below is the authoritative gate.
    await loadingOverlay.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => {
      // Overlay already dismissed — generation may have completed very quickly.
    });

    // ── Step 4: poll /api/jobs/{jobId} until complete ─────────────────────────
    // We need the job id from the intercepted response.  Give the network
    // response time to arrive (it fires before navigation in practice).
    let pollAttempts = 0;
    // Wait up to 10s for the job id to be captured from the intercepted response
    while (!capturedJobId && pollAttempts < 20) {
      await page.waitForTimeout(500);
      pollAttempts++;
    }
    expect(capturedJobId, 'POST /api/generate-proposal must return a job id').toBeTruthy();

    const jobId = capturedJobId!;
    let jobResult: { status: string; result?: { proposal_id?: string } } | null = null;
    let jobPollAttempts = 0;
    const MAX_JOB_POLLS = 60; // 60 × 3s = 3 min

    while (jobPollAttempts < MAX_JOB_POLLS) {
      const pollRes = await request.get(`/api/jobs/${jobId}`);
      expect(pollRes.status()).toBe(200);
      jobResult = await pollRes.json() as { status: string; result?: { proposal_id?: string } };

      if (jobResult.status === 'completed' || jobResult.status === 'failed') break;
      await page.waitForTimeout(3_000);
      jobPollAttempts++;
    }

    expect(jobResult?.status, `Job ${jobId} must complete — got: ${jobResult?.status}`).toBe('completed');

    const proposalId = jobResult?.result?.proposal_id;
    expect(proposalId, 'Completed job must carry a proposal_id').toBeTruthy();

    // ── Cleanup registration (runs even if remaining assertions fail) ─────────
    // We register a teardown before making further assertions so the test
    // record is always removed from the database.
    let cleanupRan = false;
    test.afterEach(async () => {
      if (!cleanupRan && proposalId) {
        cleanupRan = true;
        await request.delete(`/api/proposals/${proposalId}`).catch(() => {});
      }
    });

    // ── Step 5: navigate to the editor and verify content ────────────────────
    const editorPage = new ProposalEditorPage(page);
    await editorPage.goto(proposalId!);
    await editorPage.expectLoaded();
    await editorPage.expectHasContent();

    cleanupRan = true;
    await request.delete(`/api/proposals/${proposalId}`).catch(() => {});
  });
});
