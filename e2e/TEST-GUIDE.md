# Playwright E2E Test Guide

## Quick Start

```bash
# Install browsers (first time only)
npx playwright install

# Run all E2E tests
npm run test:e2e

# Run only tenant isolation tests (Chromium)
npm run test:e2e:isolation

# Run isolation tests across all browsers
npm run test:e2e:isolation:all
```

## Prerequisites

### Environment Variables

Copy `.env.example` to `.env.local` and fill in:

| Variable | Required For | Where To Find |
|----------|-------------|---------------|
| `NEXT_PUBLIC_SUPABASE_URL` | All tests | Supabase dashboard > Settings > API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | All tests | Supabase dashboard > Settings > API |
| `SUPABASE_SERVICE_ROLE_KEY` | Isolation tests | Supabase dashboard > Settings > API (reveal) |
| `SMOKE_TEST_EMAIL` | Smoke tests | A test user email in your Supabase instance |
| `SMOKE_TEST_PASSWORD` | Smoke tests | That user's password |
| `SMOKE_TEST_URL` | All tests | Defaults to `https://boots-proposals.vercel.app` |

### For Tenant Isolation Tests

You need **at least 2 users in different organizations** in your Supabase instance. The test setup automatically finds them via the service role key -- no manual user selection needed.

## Available Commands

| Command | What It Does |
|---------|-------------|
| `npm run test:e2e` | Run all E2E tests (smoke + isolation + teardown) |
| `npm run test:e2e:headed` | Same, but with visible browser windows |
| `npm run test:e2e:isolation` | Run only isolation tests (Chromium) |
| `npm run test:e2e:isolation:all` | Run isolation tests across Chromium, WebKit, Firefox |
| `npm run test:e2e:isolation:debug` | Isolation tests with headed browser + full trace |
| `npm run test:e2e:ui` | Interactive UI mode with time-travel debugging |

## Test Structure

```
e2e/
  global-setup.ts          # Authenticates smoke user + generates tenant sessions
  global-teardown.ts       # Cleans up smoke test data
  helpers/
    tenant-auth.ts         # Service role helper for tenant session generation
  smoke/
    01-auth-redirects.spec.ts    # Unauthenticated redirect tests
    02-dashboard.spec.ts         # Dashboard loads correctly
    03-proposals.spec.ts         # Proposals page loads
    04-settings.spec.ts          # Settings page loads
    05-api-health.spec.ts        # API health check
    06-tenant-isolation.spec.ts  # Multi-tenant data isolation (BrowserContext)
```

## Understanding the Isolation Tests

### What They Prove

The isolation tests verify that **data created by one organization is invisible to another**. This is the core security guarantee for any multi-tenant SaaS.

### How They Work

1. **Setup** generates two completely isolated browser sessions (Tenant A and Tenant B) using Playwright's `BrowserContext` -- each has its own cookies, localStorage, and auth state
2. **Phase 1** creates test data (proposals, contracts, clients, services, reports) under Tenant A
3. **Phase 2** attempts to fetch each entity by ID as Tenant B -- expects 404 (not 403, which would leak that the resource exists)
4. **Phase 3** lists each entity type as Tenant B -- verifies Tenant A's data never appears
5. **Phase 4** navigates to UI list pages as Tenant B -- verifies no visual leakage
6. **Cleanup** deletes all test data (prefixed with `_ISO_TEST_`)

### Multi-Browser Coverage

The tests run across three browser engines:

| Project | Engine | Why It Matters |
|---------|--------|---------------|
| `isolation-chromium` | Chromium (Chrome) | Primary browser, baseline |
| `isolation-webkit` | WebKit (Safari) | Stricter cookie policies (ITP), different storage partitioning |
| `isolation-firefox` | Gecko (Firefox) | Additional coverage, different cookie handling |

WebKit is especially important -- Safari handles third-party cookies differently, and this is where "randomly logged out" bugs in SaaS apps typically hide.

## Debugging Failed Tests

### Trace Viewer (recommended first step)

Every isolation test run captures a full trace. When a test fails:

```bash
# Open the trace for a specific test
npx playwright show-trace test-results/<test-folder>/trace.zip
```

The trace viewer shows a visual timeline with:
- Every action (click, navigation, API call)
- Network requests with full headers and response bodies
- DOM snapshots at each step
- Console logs
- Cookie state at each point

### Headed Debug Mode

Watch both tenants interact with the app in real browser windows:

```bash
npm run test:e2e:isolation:debug
```

### Interactive UI Mode

The most powerful debugging tool -- a full interactive test runner:

```bash
npm run test:e2e:ui
```

Features:
- Click any test to run it
- Watch mode (re-runs on file changes)
- Time-travel through each test step
- DOM inspector at any point in time
- Network panel with request/response details
- Filter by test name or status

### Common Issues

#### "Tenant info not found" error
The global setup didn't run or failed. Check:
- Are `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set in `.env.local`?
- Do at least 2 users exist in different orgs?

#### Tests pass in Chromium but fail in WebKit
Safari's ITP (Intelligent Tracking Prevention) blocks certain cookie patterns. Check:
- Are Supabase auth cookies set with `SameSite=Lax` and `Secure=true`?
- Open the trace viewer and compare cookie state between Chromium and WebKit runs

#### API tests return 401 instead of 404
The auth session expired or wasn't set up correctly. Check:
- Is the `SMOKE_TEST_URL` pointing to the right environment?
- Does the Supabase URL match the app's configured Supabase instance?
- Open the trace viewer and check cookies on the request

#### "Reports require enterprise plan" skip
This is expected behavior. Reports are gated behind the enterprise plan. If neither test tenant is on enterprise, the report tests skip gracefully.

### Inspecting Cookies Manually

Add this to any test to dump the cookie state:

```typescript
const cookies = await tenantBContext.cookies();
console.log('Tenant B cookies:', JSON.stringify(cookies, null, 2));
```

### Network Interception

Intercept and log API responses to debug RLS behavior:

```typescript
await page.route('**/api/**', async (route) => {
  const response = await route.fetch();
  console.log(`${route.request().method()} ${route.request().url()} -> ${response.status()}`);
  await route.fulfill({ response });
});
```

## Running Against Different Environments

```bash
# Local dev server
SMOKE_TEST_URL=http://localhost:3000 npm run test:e2e:isolation

# Preview deployment
SMOKE_TEST_URL=https://boots-proposals-git-my-branch.vercel.app npm run test:e2e:isolation

# Production (default)
npm run test:e2e:isolation
```

## CI Integration

The Playwright config is already CI-aware:
- `forbidOnly: !!process.env.CI` -- prevents `.only()` from accidentally running in CI
- `retries: process.env.CI ? 1 : 0` -- retries once in CI
- Reporter switches to `html` + `github` in CI for PR annotations
- Traces captured on first retry for debugging CI failures
