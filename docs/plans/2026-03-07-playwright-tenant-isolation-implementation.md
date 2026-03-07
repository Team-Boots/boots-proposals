# Playwright Multi-Tenant Isolation E2E Tests — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the existing branding-check tenant isolation test with a full BrowserContext-based multi-tenant isolation suite that proves data never leaks between orgs — via both UI assertions and direct API access tests — across Chromium, WebKit, and Firefox.

**Architecture:** Global setup uses the Supabase service role key to find two users in different orgs and generate auth sessions. Tests create data under Tenant A, then verify Tenant B cannot see or fetch it. All test data is cleaned up via service role after tests complete.

**Tech Stack:** Playwright `@playwright/test`, `@supabase/supabase-js` (admin client), `dotenv`

**Design doc:** `docs/plans/2026-03-07-playwright-tenant-isolation-design.md`

---

### Task 1: Install Playwright browsers and wire env vars

**Files:**
- Modify: `playwright.config.ts:1-51`
- Modify: `.env.example:1-28`

**Step 1: Install Playwright browsers**

Run: `npx playwright install`

This downloads Chromium, WebKit, and Firefox binaries that Playwright controls. Without this, multi-browser tests fail with "browser not found".

**Step 2: Add dotenv loading to playwright.config.ts**

Add these lines at the top of `playwright.config.ts` (before `defineConfig`):

```typescript
import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '.env.local') });
```

**Step 3: Document E2E env vars in .env.example**

Append to `.env.example`:

```
# --- E2E Testing (Playwright) ---
# Smoke test user for existing tests
SMOKE_TEST_EMAIL=your-smoke-test-email@example.com
SMOKE_TEST_PASSWORD=your-smoke-test-password
# Base URL override (defaults to https://boots-proposals.vercel.app)
SMOKE_TEST_URL=http://localhost:3000
```

**Step 4: Verify env loading works**

Run: `npx playwright test --list`
Expected: Lists existing tests without env-related errors.

**Step 5: Commit**

```bash
git add playwright.config.ts .env.example
git commit -m "chore: add dotenv loading to Playwright config and document E2E env vars"
```

---

### Task 2: Create tenant auth setup helper

**Files:**
- Create: `e2e/helpers/tenant-auth.ts`

**Step 1: Create the tenant auth helper**

This file connects to Supabase with the service role key, finds two users in different orgs, and generates browser-compatible storage state files for each.

```typescript
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

export interface TenantInfo {
  userId: string;
  email: string;
  orgId: string;
  orgName: string;
  storageStatePath: string;
}

export interface TenantPair {
  tenantA: TenantInfo;
  tenantB: TenantInfo;
}

const AUTH_DIR = path.resolve(__dirname, '../.auth');

/**
 * Uses the Supabase service role key to find two users in different orgs
 * and generate auth sessions for each. Saves storage state files that
 * Playwright BrowserContext can load.
 */
export async function setupTenantSessions(): Promise<TenantPair> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. ' +
      'These are required for tenant isolation tests.'
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Find two users in different orgs
  // Join org_members with profiles to get users with active orgs
  const { data: members, error: membersError } = await supabase
    .from('org_members')
    .select('profile_id, org_id, organizations(name)')
    .limit(50);

  if (membersError || !members || members.length < 2) {
    throw new Error(
      `Cannot find enough org members for isolation test: ${membersError?.message || 'fewer than 2 members found'}`
    );
  }

  // Group by org_id, pick one user from each of two different orgs
  const orgMap = new Map<string, typeof members[0]>();
  for (const m of members) {
    if (!orgMap.has(m.org_id)) {
      orgMap.set(m.org_id, m);
    }
    if (orgMap.size >= 2) break;
  }

  if (orgMap.size < 2) {
    throw new Error('Need at least 2 different organizations for tenant isolation tests');
  }

  const [memberA, memberB] = Array.from(orgMap.values());

  // Get emails for both users
  const { data: userA } = await supabase.auth.admin.getUserById(memberA.profile_id);
  const { data: userB } = await supabase.auth.admin.getUserById(memberB.profile_id);

  if (!userA?.user?.email || !userB?.user?.email) {
    throw new Error('Could not retrieve email for one or both tenant test users');
  }

  // Generate magic link tokens for both users (creates a valid session)
  const [sessionA, sessionB] = await Promise.all([
    generateSessionForUser(supabase, userA.user.email, supabaseUrl),
    generateSessionForUser(supabase, userB.user.email, supabaseUrl),
  ]);

  // Ensure auth directory exists
  fs.mkdirSync(AUTH_DIR, { recursive: true });

  const tenantAPath = path.join(AUTH_DIR, 'tenant-a.json');
  const tenantBPath = path.join(AUTH_DIR, 'tenant-b.json');

  // Build Playwright-compatible storage state with Supabase auth cookies
  const baseURL = process.env.SMOKE_TEST_URL || 'https://boots-proposals.vercel.app';
  const domain = new URL(baseURL).hostname;

  writeStorageState(tenantAPath, sessionA, supabaseUrl, domain);
  writeStorageState(tenantBPath, sessionB, supabaseUrl, domain);

  const orgNameA = (memberA.organizations as { name: string } | null)?.name || 'Org A';
  const orgNameB = (memberB.organizations as { name: string } | null)?.name || 'Org B';

  return {
    tenantA: {
      userId: memberA.profile_id,
      email: userA.user.email,
      orgId: memberA.org_id,
      orgName: orgNameA,
      storageStatePath: tenantAPath,
    },
    tenantB: {
      userId: memberB.profile_id,
      email: userB.user.email,
      orgId: memberB.org_id,
      orgName: orgNameB,
      storageStatePath: tenantBPath,
    },
  };
}

async function generateSessionForUser(
  supabase: ReturnType<typeof createClient>,
  email: string,
  supabaseUrl: string,
) {
  // Generate a magic link — this gives us a token we can exchange for a session
  const { data, error } = await supabase.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });

  if (error || !data?.properties?.hashed_token) {
    throw new Error(`Failed to generate session for ${email}: ${error?.message}`);
  }

  // Exchange the token for a session by verifying the OTP
  // The hashed_token from generateLink can be used as the token_hash
  const verifyClient = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: session, error: verifyError } = await verifyClient.auth.verifyOtp({
    token_hash: data.properties.hashed_token,
    type: 'magiclink',
  });

  if (verifyError || !session.session) {
    throw new Error(`Failed to verify OTP for ${email}: ${verifyError?.message}`);
  }

  return session.session;
}

function writeStorageState(
  filePath: string,
  session: { access_token: string; refresh_token: string },
  supabaseUrl: string,
  domain: string,
) {
  // Supabase stores auth in cookies with a specific naming convention
  // The cookie name is based on the Supabase project ref
  const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
  const cookieBase = `sb-${projectRef}-auth-token`;

  // Supabase SSR splits the token across chunked cookies
  const tokenValue = JSON.stringify({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    token_type: 'bearer',
  });

  // Split into chunks of ~3500 chars (cookie size limit)
  const chunks = chunkString(tokenValue, 3500);

  const cookies = chunks.map((chunk, i) => ({
    name: chunks.length === 1 ? cookieBase : `${cookieBase}.${i}`,
    value: chunk,
    domain,
    path: '/',
    httpOnly: false,
    secure: domain !== 'localhost',
    sameSite: 'Lax' as const,
    expires: Math.floor(Date.now() / 1000) + 3600, // 1 hour
  }));

  const storageState = {
    cookies,
    origins: [{
      origin: `https://${domain}`,
      localStorage: [],
    }],
  };

  fs.writeFileSync(filePath, JSON.stringify(storageState, null, 2));
}

function chunkString(str: string, size: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += size) {
    chunks.push(str.slice(i, i + size));
  }
  return chunks;
}
```

**Step 2: Verify the file compiles**

Run: `npx tsc --noEmit e2e/helpers/tenant-auth.ts --esModuleInterop --moduleResolution node --target es2020 --module commonjs --skipLibCheck` (or just rely on Playwright's own TS compilation)

Expected: No type errors (Playwright handles TS compilation via its own transform).

**Step 3: Commit**

```bash
git add e2e/helpers/tenant-auth.ts
git commit -m "feat: add tenant auth helper for multi-tenant E2E isolation tests"
```

---

### Task 3: Update global-setup.ts to create tenant sessions

**Files:**
- Modify: `e2e/global-setup.ts:1-15`

**Step 1: Add tenant session generation to global setup**

Replace `e2e/global-setup.ts` with:

```typescript
import { test as setup } from '@playwright/test';
import { setupTenantSessions } from './helpers/tenant-auth';

setup('authenticate smoke test user', async ({ page }) => {
  await page.goto('/login');

  await page.fill('input#email', process.env.SMOKE_TEST_EMAIL!);
  await page.fill('input#password', process.env.SMOKE_TEST_PASSWORD!);
  await page.click('button[type="submit"]');

  // Wait for successful redirect to dashboard
  await page.waitForURL('**/dashboard', { timeout: 15_000 });

  // Save auth state for all subsequent tests
  await page.context().storageState({ path: './e2e/.auth/smoke-user.json' });
});

setup('generate tenant isolation sessions', async () => {
  const tenants = await setupTenantSessions();
  console.log(`[Tenant Isolation] Tenant A: ${tenants.tenantA.email} (org: ${tenants.tenantA.orgName})`);
  console.log(`[Tenant Isolation] Tenant B: ${tenants.tenantB.email} (org: ${tenants.tenantB.orgName})`);

  // Write tenant info to a file so tests can read org details
  const fs = await import('fs');
  const path = await import('path');
  fs.writeFileSync(
    path.resolve(__dirname, '.auth/tenant-info.json'),
    JSON.stringify(tenants, null, 2),
  );
});
```

**Step 2: Run the setup to verify it works**

Run: `npx playwright test --project=setup`
Expected: Both setup steps pass. Files created at `e2e/.auth/tenant-a.json`, `e2e/.auth/tenant-b.json`, and `e2e/.auth/tenant-info.json`.

**Step 3: Add auth files to .gitignore**

Check that `e2e/.auth/` is already in `.gitignore`. If not, add it:

```
e2e/.auth/
```

**Step 4: Commit**

```bash
git add e2e/global-setup.ts .gitignore
git commit -m "feat: generate tenant A/B auth sessions in global setup via service role"
```

---

### Task 4: Add isolation projects to Playwright config

**Files:**
- Modify: `playwright.config.ts:19-50`

**Step 1: Add isolation browser projects**

Replace the `projects` array in `playwright.config.ts` with:

```typescript
projects: [
    {
      name: 'setup',
      testMatch: /global-setup\.ts/,
    },
    {
      name: 'unauth',
      dependencies: ['setup'],
      testMatch: /01-auth-redirects/,
      use: {
        ...devices['Desktop Chrome'],
      },
    },
    {
      name: 'smoke',
      dependencies: ['setup'],
      testMatch: /0[2-5]-.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: './e2e/.auth/smoke-user.json',
      },
    },
    {
      name: 'isolation-chromium',
      dependencies: ['setup'],
      testMatch: /06-tenant-isolation/,
      use: {
        ...devices['Desktop Chrome'],
        trace: 'on',
      },
    },
    {
      name: 'isolation-webkit',
      dependencies: ['setup'],
      testMatch: /06-tenant-isolation/,
      use: {
        ...devices['Desktop Safari'],
        trace: 'on',
      },
    },
    {
      name: 'isolation-firefox',
      dependencies: ['setup'],
      testMatch: /06-tenant-isolation/,
      use: {
        ...devices['Desktop Firefox'],
        trace: 'on',
      },
    },
    {
      name: 'teardown',
      dependencies: ['unauth', 'smoke', 'isolation-chromium'],
      testMatch: /global-teardown\.ts/,
      use: {
        storageState: './e2e/.auth/smoke-user.json',
      },
    },
  ],
```

**Important changes:**
- `smoke` project `testMatch` changed from `0[2-9]` to `0[2-5]` so it no longer matches `06-tenant-isolation`
- Three new isolation projects (chromium, webkit, firefox) all with `trace: 'on'`
- Teardown depends on `isolation-chromium` (not all three — teardown only needs to run once)

**Step 2: Verify config is valid**

Run: `npx playwright test --list`
Expected: Shows all projects including the three isolation ones.

**Step 3: Commit**

```bash
git add playwright.config.ts
git commit -m "feat: add isolation-chromium/webkit/firefox projects to Playwright config"
```

---

### Task 5: Add E2E npm scripts to package.json

**Files:**
- Modify: `package.json:16` (after `test:e2e:headed`)

**Step 1: Add isolation and UI mode scripts**

Add these scripts after `"test:e2e:headed"`:

```json
"test:e2e:isolation": "playwright test --project=isolation-chromium",
"test:e2e:isolation:all": "playwright test --project=isolation-chromium --project=isolation-webkit --project=isolation-firefox",
"test:e2e:isolation:debug": "playwright test --project=isolation-chromium --trace on --headed",
"test:e2e:ui": "playwright test --ui",
```

**Step 2: Verify scripts run**

Run: `npm run test:e2e:isolation -- --list`
Expected: Lists only the tenant isolation test file.

**Step 3: Commit**

```bash
git add package.json
git commit -m "chore: add E2E isolation and UI mode npm scripts"
```

---

### Task 6: Write the tenant isolation test — data setup and API checks

**Files:**
- Create: `e2e/smoke/06-tenant-isolation.spec.ts` (replaces existing)

This is the core test file. It uses two BrowserContexts to prove data isolation.

**Step 1: Write the test file**

Replace `e2e/smoke/06-tenant-isolation.spec.ts` with:

```typescript
import { test, expect, Browser, BrowserContext, APIRequestContext } from '@playwright/test';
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
    // Services are on /settings page, not a standalone list — skip UI check for complex pages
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
```

**Step 2: Verify test file is recognized by Playwright**

Run: `npx playwright test --project=isolation-chromium --list`
Expected: Lists the tests from `06-tenant-isolation.spec.ts`.

**Step 3: Commit**

```bash
git add e2e/smoke/06-tenant-isolation.spec.ts
git commit -m "feat: replace branding-check isolation test with full multi-tenant BrowserContext suite"
```

---

### Task 7: Update global teardown for isolation test cleanup

**Files:**
- Modify: `e2e/global-teardown.ts:1-21`

**Step 1: Extend teardown to clean up isolation test data**

The test's `afterAll` handles cleanup via the API, but as a safety net the global teardown should also sweep for `_ISO_TEST_` prefixed data. The existing teardown already deletes all proposals and contracts for the smoke user. No changes needed — the test's own `afterAll` cleanup is sufficient, and the teardown only runs for the smoke user's org.

No modification needed. Move on.

**Step 2: Commit (skip — no changes)**

---

### Task 8: Run the full isolation test suite

**Step 1: Run against Chromium only (fastest feedback)**

Run: `npm run test:e2e:isolation`
Expected: All tests pass. Output shows:
- 5 "setup: create X under Tenant A" tests (reports may skip if not enterprise)
- 5 "API isolation: Tenant B cannot GET X by ID" tests → all 404
- 5 "API isolation: Tenant B list does not contain X" tests → all pass
- 4 "UI isolation: Tenant B page does not show X" tests → all pass (services skipped)

**Step 2: Debug any failures with trace viewer**

If a test fails, run: `npx playwright show-trace test-results/<test-name>/trace.zip`
This opens the Trace Viewer showing the full timeline of actions, network requests, and DOM snapshots.

**Step 3: Run across all browsers**

Run: `npm run test:e2e:isolation:all`
Expected: Same results across Chromium, WebKit, and Firefox.

**Step 4: Try interactive UI mode**

Run: `npm run test:e2e:ui`
Expected: Opens Playwright's interactive test runner with time-travel debugging.

**Step 5: Commit (no code changes — verification step)**

---

### Task 9: Final verification and branch push

**Step 1: Run the full test suite (all projects)**

Run: `npm run lint && npm run typecheck && npm run test && npm run test:e2e`
Expected: All pass. No regressions in existing smoke tests.

**Step 2: Commit any final fixes**

If any fixes were needed, commit them with descriptive messages.

**Step 3: Push branch and create PR**

```bash
git push -u origin playwright/tenant-isolation
```

Create PR with:
- Title: "feat: multi-tenant isolation E2E tests with Playwright BrowserContext"
- Summary: Links to design doc, lists what's tested, notes multi-browser coverage
- Test plan: isolation test results from all three browsers

---

## Debugging Reference

When tests fail, use these tools:

| Tool | Command | What It Shows |
|------|---------|--------------|
| **Trace Viewer** | `npx playwright show-trace test-results/.../trace.zip` | Full timeline: actions, network, DOM snapshots, cookies |
| **Headed mode** | `npm run test:e2e:isolation:debug` | Watch both tenants in real browser windows |
| **UI Mode** | `npm run test:e2e:ui` | Interactive runner with time-travel, DOM inspector |
| **Network logs** | Add `page.on('response', r => console.log(r.url(), r.status()))` | See every API call and response |
| **Cookie inspector** | `await context.cookies()` in test | Dump all cookies for a context |

## Notes for the Implementing Engineer

- **Reports require enterprise plan.** If neither test account is on enterprise, the report tests will skip gracefully. This is expected behavior, not a bug.
- **Cookie format matters.** Supabase SSR uses chunked cookies (`sb-<ref>-auth-token.0`, `.1`, etc.). The `tenant-auth.ts` helper handles this chunking. If auth fails, check the cookie names match what the app expects.
- **`trace: 'on'` is set for isolation projects only.** This generates trace files for every run (not just retries), which is important for debugging cache/cookie issues across browsers. Other projects keep the default `on-first-retry` to save disk space.
- **WebKit (Safari) differences.** WebKit has stricter cookie policies (ITP). If a test passes in Chromium but fails in WebKit, check that cookies are set with correct `SameSite` and `Secure` attributes.
