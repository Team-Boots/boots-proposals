# E2E Testing — Developer Guide

Playwright smoke tests that run against the **production Vercel deploy** by default. 78 tests across 13 smoke specs and 2 public specs.

---

## Prerequisites

### 1. Dedicated smoke test accounts

You need two Supabase accounts that exist only for testing — never use your real account. Create them at `/signup` and complete onboarding.

| Variable | Purpose |
|---|---|
| `SMOKE_TEST_EMAIL` / `SMOKE_TEST_PASSWORD` | Tenant A — primary test org |
| `SMOKE_TEST_B_EMAIL` / `SMOKE_TEST_B_PASSWORD` | Tenant B — second org for isolation tests |

### 2. Populate `e2e/.env.test`

This file was created from the template. Fill it in:

```bash
# e2e/.env.test
SMOKE_TEST_EMAIL=
SMOKE_TEST_PASSWORD=
SMOKE_TEST_URL=https://agentboots.ai
SMOKE_TEST_AI=0

SMOKE_TEST_B_EMAIL=
SMOKE_TEST_B_PASSWORD=
```

This file is `.gitignore`d — never commit it.

---

## Running Tests

### Interactive UI mode (start here)
```bash
npm run test:e2e:ui
```
Opens Playwright's visual test runner. Best for debugging individual tests and watching them run step-by-step.

### Full headless suite
```bash
npm run test:e2e
```
Runs all 78 tests sequentially. Use before opening a PR.

### Headed mode (watch the browser)
```bash
npm run test:e2e:headed
```
Same as headless but the browser window is visible. Good for debugging redirect or timing issues.

### P0 critical path only
```bash
npm run test:e2e:p0
```
Runs only tests tagged `@p0`. Fast subset — use after a deploy to verify nothing critical broke.

---

## How Tests Are Organized

```
e2e/
├── global-setup.ts       — Logs in Tenant A + B, saves auth state
├── global-teardown.ts    — Deletes all test data via API after suite
├── pages/                — Page Object Model (reusable page abstractions)
│   ├── LoginPage.ts
│   ├── DashboardPage.ts
│   ├── OnboardingPage.ts
│   └── SettingsPage.ts
├── smoke/                — Authenticated tests (01–13)
├── public/               — Unauthenticated tests (landing page, public API)
└── utils/
    ├── api-helpers.ts    — expectHealthy(), expectAuthRequired()
    └── test-data.ts      — createTestProposal(), createTestContract(), SMOKE_PREFIX
```

**Execution order** (enforced by Playwright project dependencies):

```
setup → (public + unauth + smoke) → logout → teardown
```

---

## Dev Workflow — When to Run E2E Tests

| Trigger | Command |
|---|---|
| Before opening any PR | `npm run test:e2e` |
| After merging to main / after a Vercel deploy | `npm run test:e2e:p0` |
| Touching auth, middleware, or redirects | `npm run test:e2e` (spec `01-auth-redirects`, `11-logout`) |
| Touching proposals or contracts API | `npm run test:e2e` (specs `03`, `10`) |
| Touching multi-tenant logic or RLS | `npm run test:e2e` (spec `06-tenant-isolation`) |
| Touching the landing page or public API | `npm run test:e2e` (project `public`) |
| Touching onboarding or signup | `npm run test:e2e` (specs `07`, `12`, `13`) |
| Touching CSP headers | `npm run test:e2e` (spec `08-csp-compliance`) |

---

## Writing a New Test

### Step 1 — Use the `playwright-generate-test` skill

When adding a new feature, ask Claude Code to generate the test scaffold:

```
/playwright-generate-test
Scenario: [describe the user flow]
Page: [URL path]
```

This uses Playwright MCP to browse the live page, identify locators, and write a typed test file.

You can also use `playwright-explore-website` first if you want Claude to map out what's on a page before generating tests:

```
/playwright-explore-website
URL: https://agentboots.ai/[your-page]
```

### Step 2 — Pick the right project

- **`smoke/`** — any authenticated test. File name: `NN-feature-name.spec.ts` (next sequential number).
- **`public/`** — unauthenticated test against a public page or API.

### Step 3 — Follow the page object pattern

Every new page gets a page object in `e2e/pages/`. Example:

```typescript
// e2e/pages/ProposalEditorPage.ts
import { type Page, expect } from '@playwright/test';

export class ProposalEditorPage {
  constructor(private page: Page) {}

  readonly titleInput = this.page.locator('input[name="title"]');
  readonly saveButton = this.page.getByRole('button', { name: /save/i });

  async goto(id: string) {
    await this.page.goto(`/proposals/${id}`);
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/proposals\//);
    await expect(this.page.locator('body')).not.toContainText('Application error');
  }
}
```

### Step 4 — Use `createTestProposal` / `createTestContract` for test data

Never hardcode IDs. Use the helpers from `e2e/utils/test-data.ts`:

```typescript
import { createTestProposal } from '../utils/test-data';

test('proposal editor loads', async ({ request, page }) => {
  const proposal = await createTestProposal(request);
  await page.goto(`/proposals/${proposal.id}`);
  // ... assertions
  await proposal.cleanup(); // or let teardown handle it
});
```

### Step 5 — Tag critical tests `@p0`

Add `@p0` in the test title for anything that would block a deploy:

```typescript
test('dashboard loads @p0', async ({ page }) => { ... });
```

---

## Debugging Failing Tests

### Playwright UI mode
```bash
npm run test:e2e:ui
```
Click any test → see every step, DOM snapshots, network requests, and console logs.

### View the HTML report
After a headless run, Playwright generates an HTML report:
```bash
npx playwright show-report
```

### Traces and screenshots
`playwright.config.ts` is set to capture:
- **Screenshots** on failure
- **Traces and video** on first retry

Artifacts are written to `playwright-report/` after each run.

### Global setup failing?
The most common cause is missing or wrong credentials in `e2e/.env.test`. Verify:
1. `e2e/.env.test` exists and is populated
2. The smoke accounts can log in at `https://agentboots.ai/login`
3. Neither account has a pending onboarding state that blocks the dashboard redirect

---

## Test Data Hygiene

- All test-created records use `SMOKE_PREFIX = '_SMOKE_'` in their name so teardown can identify them.
- `global-teardown.ts` deletes all proposals and contracts in the smoke org after the suite finishes.
- Never assert on record counts — teardown order and parallel CI runs can change them.
- Never use production data in assertions — test against data you created in the test.

---

## CI Behavior

Tests run automatically on every PR via GitHub Actions. In CI:
- `forbidOnly: true` — `test.only()` in committed code causes CI to fail
- `retries: 1` — flaky tests get one retry before failing
- Credentials come from GitHub Actions secrets (not `.env.test`)

The CI secrets mirror `e2e/.env.test` variable names exactly. If you add a new required env var to the suite, add it to both `.env.example` and the GitHub Actions workflow.
