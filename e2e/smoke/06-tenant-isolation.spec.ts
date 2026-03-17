import { test, expect, type APIRequestContext, type BrowserContext } from '@playwright/test';
import { chromium } from '@playwright/test';

const TENANT_A_PREFIX = '_TENANT_A_ISO';
const TENANT_B_PREFIX = '_TENANT_B_ISO';

let tenantAProposalId: string | null = null;
let tenantBProposalId: string | null = null;
let tenantBContext: BrowserContext | null = null;
let tenantBRequest: APIRequestContext | null = null;

test.describe('Tenant isolation @p0', () => {
  test.beforeAll(async () => {
    const hasTenantB = process.env.SMOKE_TEST_B_EMAIL && process.env.SMOKE_TEST_B_PASSWORD;
    if (!hasTenantB) return;

    // Create a browser context with Tenant B's saved auth state
    const browser = await chromium.launch();
    tenantBContext = await browser.newContext({
      baseURL: process.env.SMOKE_TEST_URL || 'https://boots-proposals.vercel.app',
      storageState: './e2e/.auth/tenant-b-user.json',
    });
    tenantBRequest = tenantBContext.request;
  });

  // --- Setup: each tenant creates a proposal in their own org ---

  test('Tenant A creates a proposal', async ({ request }) => {
    const response = await request.post('/api/proposals', {
      data: {
        project_name: TENANT_A_PREFIX,
        client_name: 'Tenant A Client',
        subtitle: 'Cross-tenant isolation test — Tenant A data',
      },
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.id).toBeTruthy();
    tenantAProposalId = body.id;
  });

  test('Tenant B creates a proposal', async () => {
    test.skip(!tenantBRequest, 'Tenant B credentials not configured');

    const response = await tenantBRequest!.post('/api/proposals', {
      data: {
        project_name: TENANT_B_PREFIX,
        client_name: 'Tenant B Client',
        subtitle: 'Cross-tenant isolation test — Tenant B data',
      },
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.id).toBeTruthy();
    tenantBProposalId = body.id;
  });

  // --- API-level isolation: each tenant cannot read the other's data ---

  test('Tenant B cannot access Tenant A proposal via API', async () => {
    test.skip(!tenantBRequest || !tenantAProposalId, 'Prerequisites not met');

    // Direct fetch of Tenant A's proposal should return 404 (RLS hides it)
    const response = await tenantBRequest!.get(`/api/proposals/${tenantAProposalId}`);
    expect([403, 404]).toContain(response.status());
  });

  test('Tenant A cannot access Tenant B proposal via API', async ({ request }) => {
    test.skip(!tenantBProposalId, 'Tenant B proposal not created');

    const response = await request.get(`/api/proposals/${tenantBProposalId}`);
    expect([403, 404]).toContain(response.status());
  });

  test('Tenant B proposal list does not contain Tenant A data', async () => {
    test.skip(!tenantBRequest || !tenantAProposalId, 'Prerequisites not met');

    const response = await tenantBRequest!.get('/api/proposals');
    expect(response.status()).toBe(200);
    const body = await response.json();

    const proposalNames = (body as Array<{ project_name: string }>).map(
      (p) => p.project_name,
    );
    expect(proposalNames).not.toContain(TENANT_A_PREFIX);
  });

  test('Tenant A proposal list does not contain Tenant B data', async ({ request }) => {
    test.skip(!tenantBProposalId, 'Tenant B proposal not created');

    const response = await request.get('/api/proposals');
    expect(response.status()).toBe(200);
    const body = await response.json();

    const proposalNames = (body as Array<{ project_name: string }>).map(
      (p) => p.project_name,
    );
    expect(proposalNames).not.toContain(TENANT_B_PREFIX);
  });

  // --- Page-level isolation: navigating to another tenant's proposal shows error ---

  test('Tenant B cannot view Tenant A proposal in editor', async () => {
    test.skip(!tenantBContext || !tenantAProposalId, 'Prerequisites not met');

    const page = await tenantBContext!.newPage();
    await page.goto(`/edit/${tenantAProposalId}`);
    await page.waitForLoadState('domcontentloaded');

    // Should NOT show the proposal content — expect error, redirect, or empty state
    const bodyText = await page.textContent('body');
    expect(bodyText).not.toContain(TENANT_A_PREFIX);
    await page.close();
  });

  // --- Cleanup: each tenant deletes their own data ---

  test('cleanup: Tenant A deletes test proposal', async ({ request }) => {
    test.skip(!tenantAProposalId, 'No proposal to clean up');
    const response = await request.delete(`/api/proposals/${tenantAProposalId}`);
    expect(response.status()).toBe(200);
  });

  test('cleanup: Tenant B deletes test proposal', async () => {
    test.skip(!tenantBRequest || !tenantBProposalId, 'No proposal to clean up');
    const response = await tenantBRequest!.delete(`/api/proposals/${tenantBProposalId}`);
    expect(response.status()).toBe(200);
  });

  test.afterAll(async () => {
    if (tenantBContext) await tenantBContext.close();
  });
});
