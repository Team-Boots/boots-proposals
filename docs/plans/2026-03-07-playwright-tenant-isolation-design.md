# Playwright Multi-Tenant Isolation E2E Tests — Design

**Date:** 2026-03-07
**Status:** Approved
**Goal:** Use Playwright's BrowserContext to simulate two separate users (Tenant A and Tenant B) in the same test, verifying that no org-scoped data leaks across tenants. Tests cover UI visibility AND direct API access.

## Architecture

```
global-setup.ts
├── Authenticate Smoke User (existing)
├── Connect to Supabase with service role key
├── Pick 2 users from different orgs (via org_members + profiles)
├── Generate auth sessions for both via admin API
└── Save storageState for Tenant A + Tenant B

e2e/smoke/06-tenant-isolation.spec.ts (replaces existing)
├── Setup: Create test entities under Tenant A (via Tenant A's API context)
├── UI Tests: Tenant B browser context -> verify no Tenant A data on list pages
├── API Tests: Tenant B request context -> verify direct access returns 404
└── Teardown: Delete all _ISO_TEST_ prefixed entities via service role
```

## Auth Strategy — Service Role Sessions

No extra password env vars. Global setup uses the service role key to:

1. Connect to Supabase with `SUPABASE_SERVICE_ROLE_KEY`
2. Query `org_members` joined with `profiles` to find two users in different orgs
3. Use `supabase.auth.admin.generateLink({ type: 'magiclink' })` to create sessions
4. Save storage state to `e2e/.auth/tenant-a.json` and `e2e/.auth/tenant-b.json`

**Required env vars:** `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (already exist, just need to be available to Playwright via `dotenv`).

## BrowserContext Isolation

Each test creates two independent browser contexts from the same browser instance. Tenant A's context loads `tenant-a.json` storage state, Tenant B loads `tenant-b.json`. They share no state — cookies, localStorage, sessionStorage are all isolated.

```typescript
const tenantAContext = await browser.newContext({ storageState: 'e2e/.auth/tenant-a.json' });
const tenantBContext = await browser.newContext({ storageState: 'e2e/.auth/tenant-b.json' });
const tenantAPage = await tenantAContext.newPage();
const tenantBPage = await tenantBContext.newPage();
```

## Data Entities Tested

All org-scoped tables. Created via API as Tenant A, verified invisible to Tenant B:

| Entity | Create via | UI check (Tenant B) | API check (Tenant B) |
|--------|-----------|---------------------|---------------------|
| Proposals | `POST /api/proposals` | `/proposals` list | `GET /api/proposals/[id]` -> 404 |
| Contracts | `POST /api/contracts` | `/contracts` list | `GET /api/contracts/[id]` -> 404 |
| Clients | `POST /api/clients` | `/clients` list | `GET /api/clients/[id]` -> 404 |
| Invoices | `POST /api/invoices` | `/invoices` list | `GET /api/invoices/[id]` -> 404 |
| Reports | `POST /api/reports` | `/reports` list | `GET /api/reports/[id]` -> 404 |
| Services | `POST /api/services` | `/services` list | `GET /api/services/[id]` -> 404 |
| Templates | `POST /api/templates` | `/templates` list | `GET /api/templates/[id]` -> 404 |

API returns 404 (not 403) — returning 403 confirms the resource exists, which is an information leak.

## Test Data Lifecycle

1. **Before tests:** Tenant A's API context creates test entities with `_ISO_TEST_` prefix
2. **During tests:** UI and API assertions run against Tenant B's contexts
3. **After tests:** Service role deletes all `_ISO_TEST_` prefixed entities from both orgs

## Multi-Browser & Debugging

### Browser Coverage

Isolation tests run across all three engines to catch cookie/cache differences:

- **Chromium** (Chrome) — primary
- **WebKit** (Safari engine) — catches ITP cookie blocking, storage partitioning
- **Firefox** — additional coverage

### Trace & Debug Configuration

- `trace: 'on'` for isolation tests (always capture, not just on retry)
- `screenshot: 'only-on-failure'` (existing)
- `video: 'on-first-retry'` (existing)
- Network interception available for testing RLS denial handling

### NPM Scripts

```json
"test:e2e:isolation": "playwright test --project=isolation-chromium",
"test:e2e:isolation:all": "playwright test --project=isolation-chromium --project=isolation-webkit --project=isolation-firefox",
"test:e2e:isolation:debug": "playwright test --project=isolation-chromium --trace on --headed",
"test:e2e:ui": "playwright test --ui"
```

### Debugging Workflow

```bash
# Interactive UI mode with time-travel debugging
npm run test:e2e:ui

# Headed mode — watch both tenants in real browser windows
npm run test:e2e:isolation:debug

# Open trace after failure
npx playwright show-trace test-results/trace.zip
```

## Playwright Config Changes

Add three isolation projects to `playwright.config.ts`:

```typescript
{
  name: 'isolation-chromium',
  dependencies: ['setup'],
  testMatch: /06-tenant-isolation/,
  use: { ...devices['Desktop Chrome'], trace: 'on' },
},
{
  name: 'isolation-webkit',
  dependencies: ['setup'],
  testMatch: /06-tenant-isolation/,
  use: { ...devices['Desktop Safari'], trace: 'on' },
},
{
  name: 'isolation-firefox',
  dependencies: ['setup'],
  testMatch: /06-tenant-isolation/,
  use: { ...devices['Desktop Firefox'], trace: 'on' },
},
```

## File Changes

| File | Change |
|------|--------|
| `playwright.config.ts` | Add 3 isolation projects, add dotenv loading |
| `e2e/global-setup.ts` | Add Tenant A/B session generation via service role |
| `e2e/smoke/06-tenant-isolation.spec.ts` | Replace with full BrowserContext isolation tests |
| `package.json` | Add isolation npm scripts |
| `.env.example` | Document `SUPABASE_SERVICE_ROLE_KEY` for E2E |

## Environment Wiring

Playwright needs access to Supabase env vars. Add `dotenv` loading at the top of `playwright.config.ts`:

```typescript
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
```

The dev environment Supabase branch (`udceylqxhnbvomommdnu`) is the target. `SMOKE_TEST_URL` should point to the corresponding preview deployment or `localhost:3000`.
