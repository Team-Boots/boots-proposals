import { test, expect, BrowserContext, APIRequestContext } from '@playwright/test';
import fs from 'fs';
import path from 'path';

// ── Test data prefix for cleanup ───────────────────────────────
const ISO_PREFIX = '_ISO_TEST_';

// ── Load tenant info written by global-setup ───────────────────
interface TenantInfo {
  userId: string;
  email: string;
  orgId: string;
  orgName: string;
  storageStatePath: string;
}

function loadTenantInfo(): { tenantA: TenantInfo; tenantB: TenantInfo } {
  const infoPath = path.resolve(__dirname, '../.auth/tenant-info.json');
  if (!fs.existsSync(infoPath)) {
    throw new Error('Tenant info not found — did global-setup run? Missing: ' + infoPath);
  }
  return JSON.parse(fs.readFileSync(infoPath, 'utf-8'));
}

// ── Entity definitions for all org-scoped tables with CRUD routes ──
interface EntityConfig {
  name: string;
  listEndpoint: string;
  itemEndpoint: (id: string) => string;
  createPayload: Record<string, unknown>;
  listPagePath: string;
  /** If the entity requires a specific plan, skip gracefully */
  requiresPlan?: string;
}

const ENTITIES: EntityConfig[] = [
  {
    name: 'proposal',
    listEndpoint: '/api/proposals',
    itemEndpoint: (id) => `/api/proposals/${id}`,
    createPayload: {
      project_name: `${ISO_PREFIX}Proposal`,
      client_name: `${ISO_PREFIX}Client`,
      subtitle: 'Isolation test proposal',
    },
    listPagePath: '/proposals',
  },
  {
    name: 'contract',
    listEndpoint: '/api/contracts',
    itemEndpoint: (id) => `/api/contracts/${id}`,
    createPayload: {
      title: `${ISO_PREFIX}Contract`,
      project_name: `${ISO_PREFIX}Project`,
      client_name: `${ISO_PREFIX}Client`,
    },
    listPagePath: '/contracts',
  },
  {
    name: 'client',
    listEndpoint: '/api/clients',
    itemEndpoint: (id) => `/api/clients/${id}`,
    createPayload: {
      name: `${ISO_PREFIX}Client Record`,
      email: 'iso-test@example.com',
      location: 'Test City',
    },
    listPagePath: '/clients',
  },
  {
    name: 'service',
    listEndpoint: '/api/services',
    itemEndpoint: (id) => `/api/services/${id}`,
    createPayload: {
      name: `${ISO_PREFIX}Service`,
      description: 'Isolation test service',
      color: 'blue',
    },
    listPagePath: '/settings',
  },
  {
    name: 'report',
    listEndpoint: '/api/reports',
    itemEndpoint: (id) => `/api/reports/${id}`,
    createPayload: {
      title: `${ISO_PREFIX}Report`,
      client_name: `${ISO_PREFIX}Client`,
      author_name: 'Isolation Test',
    },
    listPagePath: '/reports',
    requiresPlan: 'enterprise',
  },
];

// ── Track created entity IDs for cleanup ───────────────────────
const createdIds: Map<string, string> = new Map();

test.describe('Multi-tenant data isolation', () => {
  let tenantAContext: BrowserContext;
  let tenantBContext: BrowserContext;
  let tenantARequest: APIRequestContext;
  let tenantBRequest: APIRequestContext;
  let tenants: { tenantA: TenantInfo; tenantB: TenantInfo };

  test.beforeAll(async ({ browser }) => {
    tenants = loadTenantInfo();

    // Create two fully isolated browser contexts
    tenantAContext = await browser.newContext({
      storageState: tenants.tenantA.storageStatePath,
    });
    tenantBContext = await browser.newContext({
      storageState: tenants.tenantB.storageStatePath,
    });

    // API request contexts inherit auth from their browser contexts
    tenantARequest = tenantAContext.request;
    tenantBRequest = tenantBContext.request;
  });

  test.afterAll(async () => {
    // Clean up: delete all test entities via Tenant A's context
    for (const [entityName, id] of createdIds) {
      const entity = ENTITIES.find((e) => e.name === entityName);
      if (entity) {
        await tenantARequest.delete(entity.itemEndpoint(id));
      }
    }

    await tenantAContext?.close();
    await tenantBContext?.close();
  });

  // ── Phase 1: Create test data under Tenant A ─────────────────

  for (const entity of ENTITIES) {
    test(`setup: create ${entity.name} under Tenant A`, async () => {
      const response = await tenantARequest.post(entity.listEndpoint, {
        data: entity.createPayload,
      });

      // Reports require enterprise plan — skip gracefully if 403
      if (entity.requiresPlan && response.status() === 403) {
        console.log(`[Skip] ${entity.name} requires ${entity.requiresPlan} plan — Tenant A not on it`);
        test.skip(true, `${entity.name} requires ${entity.requiresPlan} plan`);
        return;
      }

      expect(response.status(), `POST ${entity.listEndpoint} should return 201`).toBe(201);
      const body = await response.json();
      expect(body.id).toBeTruthy();
      createdIds.set(entity.name, body.id);
    });
  }

  // ── Phase 2: API isolation — Tenant B cannot fetch Tenant A's data ──

  for (const entity of ENTITIES) {
    test(`API isolation: Tenant B cannot GET ${entity.name} by ID`, async () => {
      const id = createdIds.get(entity.name);
      test.skip(!id, `No ${entity.name} was created (skipped or failed)`);

      const response = await tenantBRequest.get(entity.itemEndpoint(id!));

      // Must be 404 (not 403) — 403 would leak that the resource exists
      expect(
        response.status(),
        `GET ${entity.itemEndpoint(id!)} as Tenant B should return 404, not ${response.status()}`
      ).toBe(404);
    });
  }

  // ── Phase 3: API isolation — Tenant B's list never includes Tenant A's data ──

  for (const entity of ENTITIES) {
    test(`API isolation: Tenant B list does not contain ${entity.name}`, async () => {
      const id = createdIds.get(entity.name);
      test.skip(!id, `No ${entity.name} was created (skipped or failed)`);

      const response = await tenantBRequest.get(entity.listEndpoint);

      // Reports might 403 for Tenant B too (different plan) — that's fine, it means no leak
      if (entity.requiresPlan && response.status() === 403) {
        return; // Plan restriction blocks access entirely — no leak possible
      }

      expect(response.ok(), `GET ${entity.listEndpoint} should succeed for Tenant B`).toBe(true);
      const items = await response.json();

      // Verify Tenant A's test entity ID is NOT in Tenant B's list
      const ids = Array.isArray(items) ? items.map((item: { id: string }) => item.id) : [];
      expect(ids, `Tenant B's ${entity.name} list should not contain Tenant A's entity`).not.toContain(id);
    });
  }

  // ── Phase 4: UI isolation — Tenant B's pages don't show Tenant A's data ──

  for (const entity of ENTITIES) {
    // Services are on /settings page, not a standalone list — skip UI check
    if (entity.name === 'service') continue;

    test(`UI isolation: Tenant B ${entity.listPagePath} page does not show ${entity.name}`, async () => {
      const id = createdIds.get(entity.name);
      test.skip(!id, `No ${entity.name} was created (skipped or failed)`);

      const page = await tenantBContext.newPage();
      try {
        await page.goto(entity.listPagePath);
        await page.waitForLoadState('networkidle');

        // The test entity's ISO_PREFIX name should not appear on the page
        const nameField = Object.values(entity.createPayload).find(
          (v) => typeof v === 'string' && v.startsWith(ISO_PREFIX)
        ) as string;

        const bodyText = await page.textContent('body');
        expect(
          bodyText,
          `Tenant B's ${entity.listPagePath} should not contain "${nameField}"`
        ).not.toContain(nameField);
      } finally {
        await page.close();
      }
    });
  }
});
