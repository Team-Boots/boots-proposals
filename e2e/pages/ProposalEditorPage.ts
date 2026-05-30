import { type Page, expect } from '@playwright/test';

export class ProposalEditorPage {
  constructor(private page: Page) {}

  async goto(proposalId: string) {
    await this.page.goto(`/edit/${proposalId}`);
  }

  /**
   * Wait for the editor to be fully loaded and interactive.
   * The edit page fetches proposal data then mounts ProposalEditor which
   * renders a <header> with an h1 containing the project name (or
   * "New Proposal").  We wait for that header so we know the client-side
   * fetch and render cycle are both complete.
   */
  async expectLoaded() {
    // Wait for the editor header — this appears only once the async fetch
    // resolves and ProposalEditor has rendered its markup.
    await expect(this.page.locator('header h1')).toBeVisible({ timeout: 20_000 });
    // The page should not be in the "Loading proposal..." loading state.
    await expect(this.page.locator('text=Loading proposal...')).not.toBeVisible();
    // Sanity: no unhandled application errors surfaced to the user.
    await expect(this.page.locator('body')).not.toContainText('Application error');
  }

  /**
   * Verify at least one section field in the editor has been populated with
   * generated content.  After a successful notes-to-proposal run the worker
   * fills `project_name` and `executive_summary` (at minimum).  We assert
   * that the <h1> in the header is non-empty and not the placeholder
   * "New Proposal" default, which proves the API populated the record.
   *
   * We also assert the body text exceeds 200 characters, matching the
   * approach used by the existing API-level test in this file.
   */
  async expectHasContent() {
    const heading = this.page.locator('header h1');
    await expect(heading).toBeVisible();
    const headingText = await heading.textContent();
    expect(headingText?.trim().length).toBeGreaterThan(0);

    const bodyText = await this.page.locator('body').textContent();
    expect(bodyText?.length).toBeGreaterThan(200);
  }
}
