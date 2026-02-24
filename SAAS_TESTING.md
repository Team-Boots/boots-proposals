# SaaS Testing Strategy & Test Infrastructure

> Boots Proposals — Multi-Tenant SaaS Transformation
> Source: `/Users/agentboots/AI/services/boots-proposal-system/`
> Status: Greenfield test suite (zero existing tests)

---

## Table of Contents

1. [Testing Stack](#1-testing-stack)
2. [Test Infrastructure Setup](#2-test-infrastructure-setup)
3. [Critical Test Cases (Prioritized)](#3-critical-test-cases-prioritized)
4. [Multi-Tenant Test Patterns](#4-multi-tenant-test-patterns)
5. [Performance Testing Plan](#5-performance-testing-plan)
6. [Security Testing Checklist](#6-security-testing-checklist)
7. [Monitoring & Alerting](#7-monitoring--alerting)

---

## 1. Testing Stack

| Layer | Tool | Rationale |
|-------|------|-----------|
| Unit tests | **Vitest** | Native ESM, TypeScript-first, fast HMR, compatible with Next.js |
| Component tests | **React Testing Library (RTL)** | Tests behavior not implementation; pairs with Vitest via `@testing-library/react` |
| API route tests | **Vitest + Next.js test helpers** | Use `next/test` or manual `NextRequest`/`NextResponse` mocking to test route handlers directly |
| E2E tests | **Playwright** | Cross-browser, auto-waiting, built-in tracing, parallel execution |
| DB integration | **Supabase CLI (local)** | `supabase start` runs local Postgres + Auth + Storage for RLS policy testing |
| Load testing | **k6** | Scriptable in JS/TS, integrates with CI, good for API + page load testing |
| Coverage | **v8 (via Vitest)** | Built-in coverage with `@vitest/coverage-v8` |

### Dependencies to Install

```bash
# Unit + Component testing
npm install -D vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom @vitest/coverage-v8

# E2E testing
npm install -D @playwright/test

# Load testing (global install)
brew install k6
```

---

## 2. Test Infrastructure Setup

### 2.1 Directory Structure

```
boots-proposal-system/
  __tests__/
    unit/
      lib/
        auth.test.ts
        supabase.test.ts
        types.test.ts
      utils/
        slug.test.ts
    api/
      proposals.test.ts
      contracts.test.ts
      clients.test.ts
      services.test.ts
      reports.test.ts
      auth.test.ts
      track.test.ts
    components/
      SafeHtml.test.tsx
      ProposalEditor.test.tsx
      ContractEditor.test.tsx
      ProposalRenderer.test.tsx
      ContractRenderer.test.tsx
      ReportEditor.test.tsx
    integration/
      rls-policies.test.ts
      proposal-lifecycle.test.ts
      contract-lifecycle.test.ts
      tenant-isolation.test.ts
      billing-limits.test.ts
    e2e/
      auth.spec.ts
      proposal-crud.spec.ts
      contract-crud.spec.ts
      client-management.spec.ts
      public-views.spec.ts
      onboarding.spec.ts
      billing.spec.ts
      multi-tenant.spec.ts
    fixtures/
      proposals.ts
      contracts.ts
      clients.ts
      organizations.ts
      users.ts
    helpers/
      supabase-test-client.ts
      seed.ts
      factories.ts
      auth-helpers.ts
  vitest.config.ts
  playwright.config.ts
```

### 2.2 vitest.config.ts

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    // Environment
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./__tests__/helpers/setup.ts'],

    // File patterns
    include: [
      '__tests__/unit/**/*.test.{ts,tsx}',
      '__tests__/api/**/*.test.{ts,tsx}',
      '__tests__/components/**/*.test.{ts,tsx}',
      '__tests__/integration/**/*.test.ts',
    ],
    exclude: ['__tests__/e2e/**', 'node_modules'],

    // Coverage
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'lcov', 'html'],
      reportsDirectory: './coverage',
      include: [
        'lib/**/*.ts',
        'app/api/**/*.ts',
        'components/**/*.tsx',
      ],
      exclude: [
        'node_modules',
        '__tests__',
        '**/*.d.ts',
        'config/**',
      ],
      thresholds: {
        // Start low, increase as coverage grows
        statements: 40,
        branches: 30,
        functions: 40,
        lines: 40,
      },
    },

    // Performance
    pool: 'forks',
    poolOptions: {
      forks: {
        maxForks: 4,
      },
    },

    // Timeouts
    testTimeout: 10000,
    hookTimeout: 15000,
  },
});
```

### 2.3 Test Setup File (`__tests__/helpers/setup.ts`)

```typescript
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Auto-cleanup after each test
afterEach(() => {
  cleanup();
});

// Mock environment variables
process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long';
process.env.ADMIN_PASSWORD = 'test-admin-password';

// Mock next/headers (used by auth.ts)
vi.mock('next/headers', () => ({
  cookies: vi.fn(() => ({
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  })),
}));

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    refresh: vi.fn(),
  })),
  usePathname: vi.fn(() => '/'),
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));
```

### 2.4 playwright.config.ts

```typescript
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './__tests__/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [['html', { open: 'never' }], ['github']]
    : [['html', { open: 'on-failure' }]],

  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
  },

  projects: [
    // Auth setup — runs first to create session state
    {
      name: 'auth-setup',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: './__tests__/e2e/.auth/user.json',
      },
      dependencies: ['auth-setup'],
    },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        storageState: './__tests__/e2e/.auth/user.json',
      },
      dependencies: ['auth-setup'],
    },
    {
      name: 'webkit',
      use: {
        ...devices['Desktop Safari'],
        storageState: './__tests__/e2e/.auth/user.json',
      },
      dependencies: ['auth-setup'],
    },
    // Public pages (no auth needed)
    {
      name: 'public',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /public-views\.spec\.ts/,
    },
  ],

  // Start Next.js dev server for E2E
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
```

### 2.5 Playwright Auth Setup (`__tests__/e2e/auth.setup.ts`)

```typescript
import { test as setup, expect } from '@playwright/test';

const AUTH_FILE = './__tests__/e2e/.auth/user.json';

setup('authenticate', async ({ page }) => {
  await page.goto('/login');
  await page.getByPlaceholder(/password/i).fill(process.env.TEST_ADMIN_PASSWORD || 'test-password');
  await page.getByRole('button', { name: /login|sign in/i }).click();
  await expect(page).toHaveURL('/');
  await page.context().storageState({ path: AUTH_FILE });
});
```

### 2.6 npm Scripts

Add to `package.json`:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:ui": "vitest --ui",
    "test:api": "vitest run --dir __tests__/api",
    "test:unit": "vitest run --dir __tests__/unit",
    "test:integration": "vitest run --dir __tests__/integration",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:e2e:headed": "playwright test --headed",
    "test:all": "vitest run && playwright test"
  }
}
```

### 2.7 GitHub Actions CI Pipeline

```yaml
# .github/workflows/test.yml
name: Test Suite

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

env:
  NEXT_PUBLIC_SUPABASE_URL: http://127.0.0.1:54321
  NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.TEST_SUPABASE_ANON_KEY }}
  SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.TEST_SUPABASE_SERVICE_KEY }}
  JWT_SECRET: ci-test-jwt-secret-minimum-32-characters
  ADMIN_PASSWORD: ci-test-admin-password

jobs:
  # Stage 1: Lint + Type Check (fast fail)
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npm run lint

  # Stage 2: Unit + API + Component Tests
  unit-tests:
    runs-on: ubuntu-latest
    needs: lint
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm run test:coverage
      - uses: actions/upload-artifact@v4
        with:
          name: coverage-report
          path: coverage/

  # Stage 3: Integration Tests (requires Supabase local)
  integration-tests:
    runs-on: ubuntu-latest
    needs: lint
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - uses: supabase/setup-cli@v1
        with:
          version: latest
      - run: supabase start
      - run: npm ci
      - run: npm run test:integration
      - run: supabase stop

  # Stage 4: E2E Tests
  e2e-tests:
    runs-on: ubuntu-latest
    needs: [unit-tests, integration-tests]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - uses: supabase/setup-cli@v1
        with:
          version: latest
      - run: supabase start
      - run: npm run build
      - run: npm run test:e2e -- --project=chromium
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report/
```

### 2.8 Test Database Seeding (`__tests__/helpers/seed.ts`)

```typescript
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export function getTestAdmin(): SupabaseClient {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
}

// Create a test client scoped to a specific org (post-SaaS migration)
export function getTestClientForOrg(orgId: string, userAccessToken: string): SupabaseClient {
  return createClient(SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: {
      headers: {
        Authorization: `Bearer ${userAccessToken}`,
      },
    },
  });
}

export interface TestOrg {
  id: string;
  name: string;
  slug: string;
  plan: string;
}

export interface TestUser {
  id: string;
  email: string;
  org_id: string;
  role: string;
  access_token: string;
}

// Seed two orgs with users and sample data for isolation testing
export async function seedTestData(admin: SupabaseClient): Promise<{
  orgA: TestOrg;
  orgB: TestOrg;
  userA: TestUser;
  userB: TestUser;
}> {
  // Create Org A
  const { data: orgA } = await admin
    .from('organizations')
    .insert({ name: 'Test Org A', slug: 'test-org-a', plan: 'pro' })
    .select()
    .single();

  // Create Org B
  const { data: orgB } = await admin
    .from('organizations')
    .insert({ name: 'Test Org B', slug: 'test-org-b', plan: 'starter' })
    .select()
    .single();

  // Create users via Supabase Auth
  const { data: authUserA } = await admin.auth.admin.createUser({
    email: 'user-a@test-org-a.com',
    password: 'test-password-A!123',
    email_confirm: true,
    user_metadata: { org_id: orgA!.id, role: 'owner' },
  });

  const { data: authUserB } = await admin.auth.admin.createUser({
    email: 'user-b@test-org-b.com',
    password: 'test-password-B!456',
    email_confirm: true,
    user_metadata: { org_id: orgB!.id, role: 'owner' },
  });

  // Get access tokens
  const { data: sessionA } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: 'user-a@test-org-a.com',
  });

  const { data: sessionB } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: 'user-b@test-org-b.com',
  });

  // Seed proposals for Org A
  await admin.from('proposals').insert({
    org_id: orgA!.id,
    project_name: 'Org A Proposal',
    client_name: 'Client A',
    subtitle: 'Test Subtitle A',
    prepared_for: 'Test Prepared A',
    cover_footer_text: 'Footer A',
    date: 'January 2026',
    version: '1.0',
    executive_summary: { overview_paragraphs: [], cards: [] },
    problem_section: { title: 'Problem A', paragraphs: [] },
    features: { intro: '', items: [] },
    architecture: { intro: '', rows: [], note: '' },
    tech_stack: [],
    timeline: [],
    pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
    about_section: { paragraphs: [], stats: [] },
    next_steps: { steps: [], footer: '' },
  });

  // Seed proposals for Org B
  await admin.from('proposals').insert({
    org_id: orgB!.id,
    project_name: 'Org B Proposal',
    client_name: 'Client B',
    subtitle: 'Test Subtitle B',
    prepared_for: 'Test Prepared B',
    cover_footer_text: 'Footer B',
    date: 'February 2026',
    version: '1.0',
    executive_summary: { overview_paragraphs: [], cards: [] },
    problem_section: { title: 'Problem B', paragraphs: [] },
    features: { intro: '', items: [] },
    architecture: { intro: '', rows: [], note: '' },
    tech_stack: [],
    timeline: [],
    pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
    about_section: { paragraphs: [], stats: [] },
    next_steps: { steps: [], footer: '' },
  });

  return {
    orgA: orgA! as TestOrg,
    orgB: orgB! as TestOrg,
    userA: {
      id: authUserA.user!.id,
      email: 'user-a@test-org-a.com',
      org_id: orgA!.id,
      role: 'owner',
      access_token: '', // populated during test login
    },
    userB: {
      id: authUserB.user!.id,
      email: 'user-b@test-org-b.com',
      org_id: orgB!.id,
      role: 'owner',
      access_token: '', // populated during test login
    },
  };
}

// Teardown: clean all test data
export async function teardownTestData(admin: SupabaseClient) {
  // Delete in dependency order
  await admin.from('page_views').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await admin.from('contracts').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await admin.from('proposals').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await admin.from('clients').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await admin.from('reports').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await admin.from('organization_members').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await admin.from('organizations').delete().neq('id', '00000000-0000-0000-0000-000000000000');

  // Clean up auth users
  const { data: users } = await admin.auth.admin.listUsers();
  for (const user of users?.users || []) {
    if (user.email?.includes('test-org')) {
      await admin.auth.admin.deleteUser(user.id);
    }
  }
}
```

### 2.9 Test Factories (`__tests__/helpers/factories.ts`)

```typescript
import { ProposalData, ContractData, ClientRecord } from '@/lib/types';

let counter = 0;
function uniqueId() {
  return `test-${++counter}-${Date.now()}`;
}

export function buildProposalData(overrides: Partial<ProposalData> = {}): ProposalData {
  return {
    project_name: `Test Proposal ${uniqueId()}`,
    client_name: 'Test Client',
    subtitle: 'Test Subtitle',
    prepared_for: 'Test Person',
    cover_footer_text: 'Test Footer',
    date: 'January 2026',
    version: '1.0',
    executive_summary: { overview_paragraphs: ['Test overview'], cards: [] },
    problem_section: { title: 'Test Problem', paragraphs: ['Test paragraph'] },
    features: { intro: 'Features intro', items: [{ title: 'Feature 1', text: 'Description' }] },
    architecture: { intro: 'Arch intro', rows: [], note: '' },
    tech_stack: [{ name: 'Next.js', role: 'Framework' }],
    timeline: [{ phase: '1', title: 'Phase 1', duration: '2 weeks', details: ['Task 1'] }],
    pricing: {
      intro: 'Pricing intro',
      rows: [{ phase: 'Phase 1', includes: 'Everything', amount: '$5,000' }],
      total_label: 'Total',
      total_amount: '$5,000',
      notes: [],
    },
    about_section: { paragraphs: ['About us'], stats: [{ number: '10+', label: 'Projects' }] },
    next_steps: { steps: [{ title: 'Step 1', text: 'Sign contract' }], footer: 'Thank you' },
    ...overrides,
  };
}

export function buildContractData(overrides: Partial<ContractData> = {}): ContractData {
  return {
    client_id: null,
    proposal_id: null,
    title: `Test Contract ${uniqueId()}`,
    effective_date: '2026-01-15',
    project_name: 'Test Project',
    client_name: 'Test Client',
    provider_name: 'Boots AI',
    scope_description: 'Build an AI chatbot',
    scope_deliverables: ['Chatbot', 'Dashboard', 'Documentation'],
    payment_deposit: '50%',
    payment_prototype: '25%',
    payment_final: '25%',
    payment_methods: 'Wire transfer',
    late_fee_terms: '1.5% per month',
    ip_option: 'A',
    ip_details: 'Full transfer on payment',
    revision_rounds: 2,
    revision_rate: '$150/hour',
    timeline_days: '60',
    prototype_review_days: 5,
    maintenance_tier: 'basic',
    maintenance_rate: '$500/month',
    confidentiality_years: 2,
    termination_notice_days: 14,
    governing_state: 'Illinois',
    total_value: '$10,000',
    notes: '',
    signed_date: null,
    ...overrides,
  };
}

export function buildClientRecord(overrides: Partial<ClientRecord> = {}): Omit<ClientRecord, 'id' | 'created_at' | 'updated_at'> {
  return {
    name: `Test Client ${uniqueId()}`,
    location: 'Chicago, IL',
    email: `client-${uniqueId()}@example.com`,
    phone: '555-0100',
    service_category: 'AI Chatbots & Assistants',
    notes: 'Test client notes',
    status: 'active',
    ...overrides,
  };
}
```

### 2.10 Supabase Mock (`__tests__/helpers/supabase-mock.ts`)

```typescript
import { vi } from 'vitest';

// Chainable mock that simulates supabase-js query builder
export function createSupabaseMock(resolvedData: unknown = [], resolvedError: null | { message: string } = null) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};

  const createChainMethod = () => vi.fn().mockReturnValue(chain);

  chain.from = createChainMethod();
  chain.select = createChainMethod();
  chain.insert = createChainMethod();
  chain.update = createChainMethod();
  chain.delete = createChainMethod();
  chain.upsert = createChainMethod();
  chain.eq = createChainMethod();
  chain.neq = createChainMethod();
  chain.in = createChainMethod();
  chain.is = createChainMethod();
  chain.order = createChainMethod();
  chain.limit = createChainMethod();
  chain.range = createChainMethod();
  chain.single = vi.fn().mockResolvedValue({ data: resolvedData, error: resolvedError });
  chain.maybeSingle = vi.fn().mockResolvedValue({ data: resolvedData, error: resolvedError });

  // Terminal methods that return promises
  chain.then = undefined as unknown as ReturnType<typeof vi.fn>;
  Object.defineProperty(chain, 'then', {
    get: () => Promise.resolve({ data: resolvedData, error: resolvedError }).then.bind(
      Promise.resolve({ data: resolvedData, error: resolvedError })
    ),
  });

  return chain;
}

// Mock the supabase module
export function mockSupabaseModule(data: unknown = [], error: null | { message: string } = null) {
  const mock = createSupabaseMock(data, error);
  vi.mock('@/lib/supabase', () => ({
    supabase: mock,
    supabaseAdmin: () => mock,
  }));
  return mock;
}
```

---

## 3. Critical Test Cases (Prioritized)

Tests are ordered by risk and business impact. Implement in this order.

### Priority 1: Multi-Tenant Data Isolation (RLS)

**These tests MUST pass before launch. A failure here means data leaks between tenants.**

```typescript
// __tests__/integration/rls-policies.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { getTestAdmin, seedTestData, teardownTestData } from '../helpers/seed';

const SUPABASE_URL = 'http://127.0.0.1:54321';
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

describe('RLS: Tenant Data Isolation', () => {
  let admin: ReturnType<typeof getTestAdmin>;
  let testData: Awaited<ReturnType<typeof seedTestData>>;

  beforeAll(async () => {
    admin = getTestAdmin();
    testData = await seedTestData(admin);
  });

  afterAll(async () => {
    await teardownTestData(admin);
  });

  function clientAs(accessToken: string) {
    return createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
  }

  describe('proposals table', () => {
    it('User A can only see Org A proposals', async () => {
      const db = clientAs(testData.userA.access_token);
      const { data } = await db.from('proposals').select('*');
      expect(data).toHaveLength(1);
      expect(data![0].org_id).toBe(testData.orgA.id);
      expect(data![0].project_name).toBe('Org A Proposal');
    });

    it('User B cannot see Org A proposals', async () => {
      const db = clientAs(testData.userB.access_token);
      const { data } = await db.from('proposals').select('*');
      expect(data).toHaveLength(1);
      expect(data![0].org_id).toBe(testData.orgB.id);
      // Org A proposal must not appear
      expect(data!.some(p => p.project_name === 'Org A Proposal')).toBe(false);
    });

    it('User A cannot update Org B proposal by ID', async () => {
      const db = clientAs(testData.userA.access_token);
      // Get Org B's proposal ID via admin
      const { data: orgBProposals } = await admin
        .from('proposals')
        .select('id')
        .eq('org_id', testData.orgB.id);

      const { data, error } = await db
        .from('proposals')
        .update({ project_name: 'HACKED BY ORG A' })
        .eq('id', orgBProposals![0].id)
        .select();

      // RLS should prevent this - either error or empty result
      expect(data?.length ?? 0).toBe(0);
    });

    it('User A cannot delete Org B proposal by ID', async () => {
      const db = clientAs(testData.userA.access_token);
      const { data: orgBProposals } = await admin
        .from('proposals')
        .select('id')
        .eq('org_id', testData.orgB.id);

      const { error } = await db
        .from('proposals')
        .delete()
        .eq('id', orgBProposals![0].id);

      // Verify the proposal still exists
      const { data: stillExists } = await admin
        .from('proposals')
        .select('id')
        .eq('id', orgBProposals![0].id);
      expect(stillExists).toHaveLength(1);
    });

    it('User A cannot insert a proposal into Org B', async () => {
      const db = clientAs(testData.userA.access_token);
      const { error } = await db.from('proposals').insert({
        org_id: testData.orgB.id, // trying to inject into Org B
        project_name: 'Injected Proposal',
        client_name: 'Injected',
        subtitle: '', prepared_for: '', cover_footer_text: '',
        date: '', version: '1.0',
        executive_summary: { overview_paragraphs: [], cards: [] },
        problem_section: { title: '', paragraphs: [] },
        features: { intro: '', items: [] },
        architecture: { intro: '', rows: [], note: '' },
        tech_stack: [], timeline: [],
        pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
        about_section: { paragraphs: [], stats: [] },
        next_steps: { steps: [], footer: '' },
      });

      // Should fail - RLS should enforce org_id = auth.jwt()->>'org_id'
      expect(error).not.toBeNull();
    });
  });

  // Same pattern for contracts, clients, reports tables
  describe('contracts table', () => {
    it('User A cannot see Org B contracts', async () => {
      const db = clientAs(testData.userA.access_token);
      const { data } = await db.from('contracts').select('*');
      const orgBContracts = data?.filter(c => c.org_id === testData.orgB.id);
      expect(orgBContracts).toHaveLength(0);
    });
  });

  describe('clients table', () => {
    it('User A cannot see Org B clients', async () => {
      const db = clientAs(testData.userA.access_token);
      const { data } = await db.from('clients').select('*');
      const orgBClients = data?.filter(c => c.org_id === testData.orgB.id);
      expect(orgBClients).toHaveLength(0);
    });
  });
});
```

### Priority 2: Authentication & Authorization

```typescript
// __tests__/api/auth.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST, DELETE } from '@/app/api/auth/route';
import { NextRequest } from 'next/server';

function makeRequest(body: object): NextRequest {
  return new NextRequest('http://localhost:3000/api/auth', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('POST /api/auth', () => {
  it('returns 401 for wrong password', async () => {
    const res = await POST(makeRequest({ password: 'wrong-password' }));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBe('Invalid password');
  });

  it('returns 200 and sets cookie for correct password', async () => {
    const res = await POST(makeRequest({ password: process.env.ADMIN_PASSWORD }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);

    // Verify cookie is set
    const setCookie = res.headers.get('set-cookie');
    expect(setCookie).toContain('boots-proposals-auth');
    expect(setCookie).toContain('HttpOnly');
  });

  it('does not leak error details on server error', async () => {
    const res = await POST(makeRequest({})); // Missing password field
    // Should not expose internal error messages
    const body = await res.json();
    expect(body.error).not.toContain('stack');
    expect(body.error).not.toContain('at ');
  });
});

describe('DELETE /api/auth (logout)', () => {
  it('clears the auth cookie', async () => {
    const res = await DELETE();
    expect(res.status).toBe(200);
    const setCookie = res.headers.get('set-cookie');
    expect(setCookie).toContain('boots-proposals-auth');
    // Cookie should be cleared (max-age=0 or expires in past)
  });
});
```

```typescript
// __tests__/unit/lib/auth.test.ts
import { describe, it, expect } from 'vitest';
import { verifyPassword, createToken, verifyToken } from '@/lib/auth';

describe('auth utilities', () => {
  it('verifyPassword accepts correct password', () => {
    expect(verifyPassword(process.env.ADMIN_PASSWORD!)).toBe(true);
  });

  it('verifyPassword rejects wrong password', () => {
    expect(verifyPassword('wrong')).toBe(false);
    expect(verifyPassword('')).toBe(false);
  });

  it('createToken returns a valid JWT', () => {
    const token = createToken();
    expect(token.split('.')).toHaveLength(3);
    expect(verifyToken(token)).toBe(true);
  });

  it('verifyToken rejects malformed tokens', () => {
    expect(verifyToken('')).toBe(false);
    expect(verifyToken('not.a.jwt')).toBe(false);
    expect(verifyToken('a.b.c')).toBe(false);
  });

  it('verifyToken rejects tokens signed with different secret', () => {
    // Manually craft a JWT with wrong secret
    const jwt = require('jsonwebtoken');
    const badToken = jwt.sign({ role: 'admin' }, 'wrong-secret');
    expect(verifyToken(badToken)).toBe(false);
  });
});
```

### Priority 3: API Route CRUD (with Auth + Org Scoping)

```typescript
// __tests__/api/proposals.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET, POST } from '@/app/api/proposals/route';
import { GET as GET_ONE, PUT, DELETE } from '@/app/api/proposals/[id]/route';
import { NextRequest } from 'next/server';
import { buildProposalData } from '../helpers/factories';

// Mock supabase to return controlled data
vi.mock('@/lib/supabase', () => {
  const mockData = [
    { id: '1', slug: null, status: 'draft', project_name: 'Test', client_name: 'Client', subtitle: '', date: '', created_at: '', updated_at: '' },
  ];

  const chainable = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: mockData, error: null }),
    single: vi.fn().mockResolvedValue({ data: mockData[0], error: null }),
  };

  return {
    supabase: { from: vi.fn(() => chainable) },
    supabaseAdmin: () => ({ from: vi.fn(() => chainable) }),
  };
});

describe('GET /api/proposals', () => {
  it('returns a list of proposals', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
  });
});

describe('POST /api/proposals', () => {
  it('creates a proposal with provided data', async () => {
    const proposal = buildProposalData();
    const req = new NextRequest('http://localhost/api/proposals', {
      method: 'POST',
      body: JSON.stringify(proposal),
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req);
    expect(res.status).toBe(201);
  });

  it('creates a proposal with default values when body is empty', async () => {
    const req = new NextRequest('http://localhost/api/proposals', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req);
    expect(res.status).toBe(201);
  });
});

describe('PUT /api/proposals/[id]', () => {
  it('strips id, created_at, updated_at from update body', async () => {
    const req = new NextRequest('http://localhost/api/proposals/1', {
      method: 'PUT',
      body: JSON.stringify({
        id: 'should-be-stripped',
        created_at: 'should-be-stripped',
        updated_at: 'should-be-stripped',
        project_name: 'Updated Name',
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await PUT(req, { params: Promise.resolve({ id: '1' }) });
    expect(res.status).toBe(200);
  });
});

describe('DELETE /api/proposals/[id]', () => {
  it('returns success on delete', async () => {
    const req = new NextRequest('http://localhost/api/proposals/1', { method: 'DELETE' });
    const res = await DELETE(req, { params: Promise.resolve({ id: '1' }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });
});
```

### Priority 4: Editor Save/Load Cycle

```typescript
// __tests__/e2e/proposal-crud.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Proposal CRUD Lifecycle', () => {
  test('create proposal -> edit -> save -> reload -> data intact', async ({ page }) => {
    // Navigate to create new proposal
    await page.goto('/new');

    // Fill in basic fields
    await page.getByLabel(/project name/i).fill('E2E Test Proposal');
    await page.getByLabel(/client name/i).fill('E2E Test Client');
    await page.getByLabel(/subtitle/i).fill('Automated Testing Subtitle');

    // Save
    await page.getByRole('button', { name: /save/i }).click();

    // Wait for save confirmation and URL change (from /new to /edit/[id])
    await expect(page).not.toHaveURL('/new');
    const editUrl = page.url();
    expect(editUrl).toMatch(/\/edit\/|\/\w+\/[a-f0-9-]+/);

    // Reload the page
    await page.reload();

    // Verify data persisted
    await expect(page.getByLabel(/project name/i)).toHaveValue('E2E Test Proposal');
    await expect(page.getByLabel(/client name/i)).toHaveValue('E2E Test Client');
    await expect(page.getByLabel(/subtitle/i)).toHaveValue('Automated Testing Subtitle');
  });

  test('publish proposal -> public view accessible', async ({ page }) => {
    // Create and save proposal first
    await page.goto('/new');
    await page.getByLabel(/project name/i).fill('Publish Test Proposal');
    await page.getByLabel(/client name/i).fill('Publish Client');
    await page.getByRole('button', { name: /save/i }).click();
    await expect(page).not.toHaveURL('/new');

    // Publish
    await page.getByRole('button', { name: /publish/i }).click();

    // Should show public URL or success message
    const publicUrl = await page.getByText(/\/p\//i).textContent();
    expect(publicUrl).toBeTruthy();
  });

  test('delete proposal removes it from list', async ({ page }) => {
    await page.goto('/');
    const initialCards = await page.getByTestId('proposal-card').count();

    // Click delete on first proposal (if any exist)
    if (initialCards > 0) {
      await page.getByTestId('proposal-card').first().getByRole('button', { name: /delete/i }).click();
      // Confirm deletion dialog
      await page.getByRole('button', { name: /confirm|yes|delete/i }).click();

      // Verify count decreased
      const afterCards = await page.getByTestId('proposal-card').count();
      expect(afterCards).toBe(initialCards - 1);
    }
  });
});
```

### Priority 5: Billing & Plan Limits

```typescript
// __tests__/integration/billing-limits.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { getTestAdmin } from '../helpers/seed';

describe('Plan-based feature limits', () => {
  const admin = getTestAdmin();

  // Test data: org on 'starter' plan with proposal limit of 5
  const STARTER_PROPOSAL_LIMIT = 5;

  it('starter plan cannot exceed proposal limit', async () => {
    // Create starter org
    const { data: org } = await admin
      .from('organizations')
      .insert({ name: 'Limit Test Org', slug: 'limit-test', plan: 'starter' })
      .select()
      .single();

    // Insert proposals up to the limit
    for (let i = 0; i < STARTER_PROPOSAL_LIMIT; i++) {
      const { error } = await admin.from('proposals').insert({
        org_id: org!.id,
        project_name: `Proposal ${i + 1}`,
        client_name: 'Test', subtitle: '', prepared_for: '',
        cover_footer_text: '', date: '', version: '1.0',
        executive_summary: { overview_paragraphs: [], cards: [] },
        problem_section: { title: '', paragraphs: [] },
        features: { intro: '', items: [] },
        architecture: { intro: '', rows: [], note: '' },
        tech_stack: [], timeline: [],
        pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
        about_section: { paragraphs: [], stats: [] },
        next_steps: { steps: [], footer: '' },
      });
      expect(error).toBeNull();
    }

    // The (limit+1)th proposal should be blocked
    // This depends on whether enforcement is via DB trigger/function or API logic
    // Test the API endpoint instead if enforcement is API-side
    const { data: count } = await admin
      .from('proposals')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', org!.id);

    expect(count).toBeNull(); // head mode returns count, not data
    // Verify via API that creation is rejected
  });

  it('pro plan allows more proposals', async () => {
    const { data: org } = await admin
      .from('organizations')
      .insert({ name: 'Pro Test Org', slug: 'pro-test', plan: 'pro' })
      .select()
      .single();

    // Pro plan should allow at least STARTER_PROPOSAL_LIMIT + 1
    for (let i = 0; i < STARTER_PROPOSAL_LIMIT + 1; i++) {
      const { error } = await admin.from('proposals').insert({
        org_id: org!.id,
        project_name: `Pro Proposal ${i + 1}`,
        client_name: 'Test', subtitle: '', prepared_for: '',
        cover_footer_text: '', date: '', version: '1.0',
        executive_summary: { overview_paragraphs: [], cards: [] },
        problem_section: { title: '', paragraphs: [] },
        features: { intro: '', items: [] },
        architecture: { intro: '', rows: [], note: '' },
        tech_stack: [], timeline: [],
        pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
        about_section: { paragraphs: [], stats: [] },
        next_steps: { steps: [], footer: '' },
      });
      expect(error).toBeNull();
    }
  });
});
```

### Priority 6: Stripe Webhook Handling

```typescript
// __tests__/api/stripe-webhook.test.ts
import { describe, it, expect, vi } from 'vitest';

// These tests verify the Stripe webhook handler (to be built)
describe('POST /api/webhooks/stripe', () => {
  it('rejects requests without valid Stripe signature', async () => {
    // POST with no stripe-signature header
    const req = new Request('http://localhost/api/webhooks/stripe', {
      method: 'POST',
      body: JSON.stringify({ type: 'checkout.session.completed' }),
      headers: { 'Content-Type': 'application/json' },
    });

    // Should return 400 or 401
    // const res = await POST(req);
    // expect(res.status).toBe(400);
  });

  it('handles checkout.session.completed - provisions org', async () => {
    // Construct a valid webhook event with test signing
    // Verify that:
    // 1. Organization is created/updated
    // 2. Plan is set correctly
    // 3. User is linked to org
  });

  it('handles customer.subscription.updated - plan change', async () => {
    // Verify plan upgrade/downgrade is reflected in DB
  });

  it('handles customer.subscription.deleted - deactivation', async () => {
    // Verify org is marked inactive/downgraded
  });

  it('handles invoice.payment_failed - grace period', async () => {
    // Verify org enters grace period, not immediately deactivated
  });

  it('is idempotent - processing same event twice has no side effects', async () => {
    // Send same event ID twice
    // Verify org state is consistent
  });
});
```

### Priority 7: Public Views

```typescript
// __tests__/e2e/public-views.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Public proposal view (/p/[slug])', () => {
  test('renders proposal without authentication', async ({ browser }) => {
    // Use a fresh context with NO auth cookies
    const context = await browser.newContext();
    const page = await context.newPage();

    // Assumes a published proposal exists with this slug
    await page.goto('/p/test-proposal-january-2026');

    // Should NOT redirect to /login
    expect(page.url()).not.toContain('/login');

    // Should render proposal content
    await expect(page.getByText(/prepared for/i)).toBeVisible();
    await context.close();
  });

  test('returns 404 for non-existent slug', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const res = await page.goto('/p/non-existent-slug-xyz');
    expect(res?.status()).toBe(404);
    await context.close();
  });

  test('page view is tracked', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Intercept the tracking request
    const trackPromise = page.waitForRequest(req =>
      req.url().includes('/api/track') && req.method() === 'POST'
    );

    await page.goto('/p/test-proposal-january-2026');
    const trackReq = await trackPromise;
    const body = trackReq.postDataJSON();
    expect(body.document_type).toBe('proposal');
    expect(body.slug).toBe('test-proposal-january-2026');

    await context.close();
  });
});

test.describe('Public contract view (/c/[slug])', () => {
  test('renders contract without authentication', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/c/test-contract-slug');
    expect(page.url()).not.toContain('/login');
    await context.close();
  });
});
```

### Priority 8: Component Tests

```typescript
// __tests__/components/SafeHtml.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SafeHtml from '@/components/SafeHtml';

describe('SafeHtml', () => {
  it('renders allowed HTML tags', () => {
    render(<SafeHtml html="<strong>Bold</strong> and <em>italic</em>" />);
    expect(screen.getByText('Bold')).toBeInTheDocument();
    expect(screen.getByText('Bold').tagName).toBe('STRONG');
    expect(screen.getByText('italic').tagName).toBe('EM');
  });

  it('strips script tags (XSS prevention)', () => {
    const { container } = render(
      <SafeHtml html='<script>alert("xss")</script>Safe text' />
    );
    expect(container.innerHTML).not.toContain('<script>');
    expect(container.textContent).toContain('Safe text');
  });

  it('strips onerror attributes (XSS prevention)', () => {
    const { container } = render(
      <SafeHtml html='<img onerror="alert(1)" src="x" />' />
    );
    expect(container.innerHTML).not.toContain('onerror');
  });

  it('strips javascript: URLs', () => {
    const { container } = render(
      <SafeHtml html='<a href="javascript:alert(1)">Click</a>' />
    );
    expect(container.innerHTML).not.toContain('javascript:');
  });

  it('allows safe anchor tags with href', () => {
    render(<SafeHtml html='<a href="https://example.com" target="_blank">Link</a>' />);
    const link = screen.getByText('Link');
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('https://example.com');
  });

  it('renders HTML entities correctly', () => {
    render(<SafeHtml html="Price: $5,000 &mdash; includes &amp; covers" />);
    expect(screen.getByText(/Price:/)).toBeInTheDocument();
  });

  it('uses custom tag when specified', () => {
    const { container } = render(<SafeHtml html="Paragraph" tag="p" />);
    expect(container.querySelector('p')).not.toBeNull();
  });

  it('applies className and style props', () => {
    const { container } = render(
      <SafeHtml html="Styled" className="test-class" style={{ color: 'red' }} />
    );
    const el = container.firstChild as HTMLElement;
    expect(el.className).toBe('test-class');
    expect(el.style.color).toBe('red');
  });
});
```

### Priority 9: Proxy/Route Protection

```typescript
// __tests__/unit/proxy.test.ts
import { describe, it, expect } from 'vitest';
import { proxy } from '@/proxy';
import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';

function makeRequest(pathname: string, cookie?: string): NextRequest {
  const url = `http://localhost:3000${pathname}`;
  const req = new NextRequest(url);
  if (cookie) {
    req.cookies.set('boots-proposals-auth', cookie);
  }
  return req;
}

describe('proxy (route protection)', () => {
  const validToken = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET!, { expiresIn: '7d' });
  const expiredToken = jwt.sign({ role: 'admin', exp: Math.floor(Date.now() / 1000) - 3600 }, process.env.JWT_SECRET!);

  describe('public routes', () => {
    it.each(['/p/test-slug', '/c/contract-slug', '/r/report-slug', '/login', '/api/auth', '/api/track', '/_next/static/chunk.js', '/favicon.ico'])(
      'allows %s without auth',
      (path) => {
        const res = proxy(makeRequest(path));
        expect(res.status).not.toBe(401);
        expect(res.headers.get('location')).toBeNull();
      }
    );
  });

  describe('protected routes without token', () => {
    it('redirects page routes to /login', () => {
      const res = proxy(makeRequest('/'));
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toContain('/login');
    });

    it('returns 401 for API routes', () => {
      const res = proxy(makeRequest('/api/proposals'));
      expect(res.status).toBe(401);
    });
  });

  describe('protected routes with valid token', () => {
    it('allows access to dashboard', () => {
      const res = proxy(makeRequest('/', validToken));
      expect(res.status).not.toBe(401);
      expect(res.headers.get('location')).toBeNull();
    });

    it('allows access to API routes', () => {
      const res = proxy(makeRequest('/api/proposals', validToken));
      expect(res.status).not.toBe(401);
    });
  });

  describe('expired/malformed tokens', () => {
    it('redirects pages with expired token to /login', () => {
      const res = proxy(makeRequest('/', expiredToken));
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toContain('/login');
    });

    it('returns 401 for API with expired token', () => {
      const res = proxy(makeRequest('/api/proposals', expiredToken));
      expect(res.status).toBe(401);
    });

    it('rejects malformed JWT', () => {
      const res = proxy(makeRequest('/', 'not-a-jwt'));
      expect(res.status).toBe(307);
    });

    it('rejects JWT with only 2 parts', () => {
      const res = proxy(makeRequest('/api/proposals', 'header.payload'));
      expect(res.status).toBe(401);
    });
  });
});
```

---

## 4. Multi-Tenant Test Patterns

### 4.1 Testing RLS Policies Directly

RLS policies are the single most critical security layer. Test them against a real Supabase instance (local via `supabase start`).

**Pattern: Two-Org Isolation**

Every table with an `org_id` column must pass this test pattern:

```typescript
// Generic isolation test factory
function describeTableIsolation(tableName: string, insertData: (orgId: string) => Record<string, unknown>) {
  describe(`${tableName} - tenant isolation`, () => {
    it(`User A sees only Org A rows in ${tableName}`, async () => {
      const dbA = clientAs(testData.userA.access_token);
      const { data } = await dbA.from(tableName).select('org_id');
      expect(data!.every(row => row.org_id === testData.orgA.id)).toBe(true);
    });

    it(`User B sees only Org B rows in ${tableName}`, async () => {
      const dbB = clientAs(testData.userB.access_token);
      const { data } = await dbB.from(tableName).select('org_id');
      expect(data!.every(row => row.org_id === testData.orgB.id)).toBe(true);
    });

    it(`cross-org INSERT is rejected for ${tableName}`, async () => {
      const dbA = clientAs(testData.userA.access_token);
      const { error } = await dbA.from(tableName).insert(insertData(testData.orgB.id));
      expect(error).not.toBeNull();
    });

    it(`cross-org UPDATE is rejected for ${tableName}`, async () => {
      const dbA = clientAs(testData.userA.access_token);
      const { data } = await dbA.from(tableName).update({ notes: 'hacked' }).eq('org_id', testData.orgB.id).select();
      expect(data).toHaveLength(0);
    });

    it(`cross-org DELETE is rejected for ${tableName}`, async () => {
      const dbA = clientAs(testData.userA.access_token);
      await dbA.from(tableName).delete().eq('org_id', testData.orgB.id);
      // Verify nothing was actually deleted
      const admin = getTestAdmin();
      const { data } = await admin.from(tableName).select('id').eq('org_id', testData.orgB.id);
      expect(data!.length).toBeGreaterThan(0);
    });
  });
}
```

### 4.2 Simulating Multiple Organizations

```typescript
// __tests__/helpers/auth-helpers.ts
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Log in as a specific user and return an authenticated Supabase client
export async function loginAsUser(email: string, password: string) {
  const client = createClient(SUPABASE_URL, ANON_KEY);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Login failed for ${email}: ${error.message}`);
  return {
    client,
    session: data.session!,
    accessToken: data.session!.access_token,
    userId: data.user!.id,
  };
}

// Create an authenticated client using an existing access token
export function authenticatedClient(accessToken: string) {
  return createClient(SUPABASE_URL, ANON_KEY, {
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  });
}
```

### 4.3 Testing Org Switching

```typescript
describe('Org switching', () => {
  it('user with multiple orgs can switch context', async () => {
    // User who belongs to both Org A and Org B
    const { data: session1 } = await supabase.auth.signInWithPassword({
      email: 'multi-org-user@test.com',
      password: 'test-password',
    });

    // Initially sees Org A data
    const dbA = authenticatedClient(session1.session!.access_token);
    // Set org context (depends on implementation - could be header, JWT claim, or session)
    const { data: dataA } = await dbA.from('proposals').select('*');
    expect(dataA!.every(p => p.org_id === orgAId)).toBe(true);

    // Switch to Org B context
    // This might be: POST /api/auth/switch-org { org_id: orgBId }
    // Then re-fetch with new token
    const { data: dataB } = await dbB.from('proposals').select('*');
    expect(dataB!.every(p => p.org_id === orgBId)).toBe(true);
  });
});
```

### 4.4 Testing Plan-Based Feature Gates

```typescript
describe('Feature gates', () => {
  const PLAN_LIMITS = {
    starter: { proposals: 5, contracts: 3, reports: 0, customBranding: false },
    pro: { proposals: 50, contracts: 25, reports: 10, customBranding: true },
    enterprise: { proposals: -1, contracts: -1, reports: -1, customBranding: true }, // -1 = unlimited
  };

  it('starter plan blocks reports feature', async () => {
    const starterClient = authenticatedClient(starterUserToken);
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${starterUserToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Test Report' }),
    });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toContain('upgrade');
  });

  it('pro plan allows reports feature', async () => {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${proUserToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Test Report' }),
    });
    expect(res.status).toBe(201);
  });
});
```

### 4.5 Testing Stripe Webhooks Locally

```typescript
// Use stripe-event-types for type-safe webhook testing
// Run: stripe listen --forward-to localhost:3000/api/webhooks/stripe

import Stripe from 'stripe';
import crypto from 'crypto';

function constructWebhookEvent(
  payload: Record<string, unknown>,
  secret: string
): { body: string; signature: string } {
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);
  const signedPayload = `${timestamp}.${body}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex');

  return {
    body,
    signature: `t=${timestamp},v1=${signature}`,
  };
}

describe('Stripe webhook', () => {
  const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_test';

  it('processes checkout.session.completed', async () => {
    const event = {
      id: 'evt_test_123',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_123',
          customer: 'cus_test_123',
          subscription: 'sub_test_123',
          metadata: { org_name: 'New Org', user_email: 'new@example.com' },
        },
      },
    };

    const { body, signature } = constructWebhookEvent(event, WEBHOOK_SECRET);

    const res = await fetch('http://localhost:3000/api/webhooks/stripe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': signature,
      },
      body,
    });

    expect(res.status).toBe(200);
    // Verify org was created in DB
  });
});
```

---

## 5. Performance Testing Plan

### 5.1 Tool: k6

k6 provides scriptable load testing with JavaScript, good CI integration, and threshold-based pass/fail.

### 5.2 Key Scenarios

```javascript
// k6/proposal-load.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const proposalLoadTime = new Trend('proposal_load_time');

export const options = {
  stages: [
    { duration: '30s', target: 10 },   // ramp up
    { duration: '1m', target: 50 },    // sustained load
    { duration: '30s', target: 100 },  // peak load
    { duration: '30s', target: 0 },    // ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1500'],  // 95th < 500ms, 99th < 1.5s
    errors: ['rate<0.05'],                             // <5% error rate
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const AUTH_TOKEN = __ENV.AUTH_TOKEN; // Pre-generated JWT

export default function () {
  // Scenario 1: List proposals (dashboard load)
  const listRes = http.get(`${BASE_URL}/api/proposals`, {
    headers: {
      Cookie: `boots-proposals-auth=${AUTH_TOKEN}`,
    },
  });
  check(listRes, {
    'list status 200': (r) => r.status === 200,
    'list response < 500ms': (r) => r.timings.duration < 500,
  });
  errorRate.add(listRes.status !== 200);

  sleep(1);

  // Scenario 2: Get single proposal
  const proposals = JSON.parse(listRes.body);
  if (proposals.length > 0) {
    const id = proposals[0].id;
    const getRes = http.get(`${BASE_URL}/api/proposals/${id}`, {
      headers: {
        Cookie: `boots-proposals-auth=${AUTH_TOKEN}`,
      },
    });
    proposalLoadTime.add(getRes.timings.duration);
    check(getRes, {
      'get status 200': (r) => r.status === 200,
    });
  }

  sleep(1);

  // Scenario 3: Public view (high-traffic)
  const publicRes = http.get(`${BASE_URL}/p/test-proposal-slug`);
  check(publicRes, {
    'public view status 200': (r) => r.status === 200,
    'public view < 1s': (r) => r.timings.duration < 1000,
  });

  sleep(0.5);
}
```

```javascript
// k6/concurrent-edits.js
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  scenarios: {
    concurrent_editors: {
      executor: 'per-vu-iterations',
      vus: 20,           // 20 simultaneous editors
      iterations: 10,    // each saves 10 times
      maxDuration: '2m',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],  // <1% failure
    http_req_duration: ['p(95)<2000'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const PROPOSAL_ID = __ENV.PROPOSAL_ID;
const AUTH_TOKEN = __ENV.AUTH_TOKEN;

export default function () {
  const payload = JSON.stringify({
    project_name: `VU ${__VU} Save ${__ITER}`,
    client_name: 'Load Test Client',
    subtitle: `Updated at ${Date.now()}`,
  });

  const res = http.put(`${BASE_URL}/api/proposals/${PROPOSAL_ID}`, payload, {
    headers: {
      'Content-Type': 'application/json',
      Cookie: `boots-proposals-auth=${AUTH_TOKEN}`,
    },
  });

  check(res, {
    'save status 200': (r) => r.status === 200,
    'save < 2s': (r) => r.timings.duration < 2000,
  });
}
```

### 5.3 Database Query Baselines

Establish baseline query performance and set alerts for regressions:

| Query | Target p95 | Measurement |
|-------|-----------|-------------|
| List proposals (per org) | < 50ms | `SELECT` with org_id filter |
| Get single proposal | < 30ms | `SELECT` by UUID |
| Save proposal | < 100ms | `UPDATE` single row |
| List clients (per org) | < 50ms | `SELECT` with org_id filter |
| Public proposal by slug | < 40ms | `SELECT` by slug + join |
| Dashboard aggregate counts | < 100ms | `COUNT` queries across tables |

### 5.4 npm Scripts for Load Tests

```json
{
  "scripts": {
    "test:load": "k6 run k6/proposal-load.js",
    "test:load:concurrent": "k6 run k6/concurrent-edits.js"
  }
}
```

---

## 6. Security Testing Checklist

### 6.1 OWASP Top 10 Verification

| # | Vulnerability | Test Approach | Status |
|---|--------------|---------------|--------|
| A01 | Broken Access Control | RLS isolation tests (Section 3, Priority 1); IDOR tests below | TODO |
| A02 | Cryptographic Failures | Verify JWT uses HS256+ with 256-bit key; verify HTTPS in prod | TODO |
| A03 | Injection | SQL injection tests below; XSS tests via SafeHtml | TODO |
| A04 | Insecure Design | Review auth flow for race conditions; test session fixation | TODO |
| A05 | Security Misconfiguration | Verify env vars not exposed; check CORS headers | TODO |
| A06 | Vulnerable Components | `npm audit`; Dependabot enabled | TODO |
| A07 | Auth Failures | Brute force protection; session management tests | TODO |
| A08 | Data Integrity Failures | Stripe webhook signature verification | TODO |
| A09 | Logging & Monitoring | Verify auth failures are logged; error tracking setup | TODO |
| A10 | SSRF | Review any URL-fetching code (mammoth doc parsing) | TODO |

### 6.2 XSS Testing

```typescript
describe('XSS Prevention', () => {
  const XSS_PAYLOADS = [
    '<script>alert("xss")</script>',
    '<img src=x onerror=alert(1)>',
    '<svg onload=alert(1)>',
    '"><script>alert(document.cookie)</script>',
    "javascript:alert('xss')",
    '<iframe src="javascript:alert(1)">',
    '<body onload=alert(1)>',
    '<input onfocus=alert(1) autofocus>',
    '<marquee onstart=alert(1)>',
    '<details open ontoggle=alert(1)>',
    '<math><mtext><table><mglyph><style><!--</style><img src=x onerror=alert(1)>',
  ];

  XSS_PAYLOADS.forEach((payload) => {
    it(`SafeHtml neutralizes: ${payload.slice(0, 40)}...`, () => {
      const { container } = render(<SafeHtml html={payload} />);
      expect(container.innerHTML).not.toContain('<script');
      expect(container.innerHTML).not.toMatch(/on\w+=/i);
      expect(container.innerHTML).not.toContain('javascript:');
    });
  });

  it('XSS via proposal fields is prevented on public view', async () => {
    // Create proposal with XSS in project_name via API
    // Then load public view and verify script does not execute
  });
});
```

### 6.3 SQL Injection

```typescript
describe('SQL Injection Prevention', () => {
  // Supabase client uses parameterized queries, but test the API layer
  const SQL_PAYLOADS = [
    "'; DROP TABLE proposals; --",
    "1' OR '1'='1",
    "1; SELECT * FROM pg_catalog.pg_tables",
    "UNION SELECT * FROM organizations",
  ];

  SQL_PAYLOADS.forEach((payload) => {
    it(`rejects SQL injection in proposal ID: ${payload.slice(0, 30)}...`, async () => {
      const req = new NextRequest(`http://localhost/api/proposals/${encodeURIComponent(payload)}`);
      // Should return 404 (not found) or 400, never execute the SQL
      // Supabase treats the input as a string parameter, not executable SQL
    });

    it(`rejects SQL injection in search/filter params`, async () => {
      // If search endpoint exists
      const req = new NextRequest(`http://localhost/api/proposals?search=${encodeURIComponent(payload)}`);
      // Verify safe handling
    });
  });
});
```

### 6.4 IDOR (Insecure Direct Object Reference)

```typescript
describe('IDOR Prevention', () => {
  it('cannot access another org proposal by guessing UUID', async () => {
    // User A tries to GET /api/proposals/{orgB-proposal-id}
    // Should return 404, not the proposal data
  });

  it('cannot update another org proposal by guessing UUID', async () => {
    // User A tries to PUT /api/proposals/{orgB-proposal-id}
    // Should return 404 or 403
  });

  it('cannot access another org client details', async () => {
    // User A tries to GET /api/clients/{orgB-client-id}
  });

  it('cannot access another org contract by ID', async () => {
    // User A tries to GET /api/contracts/{orgB-contract-id}
  });

  it('sequential ID enumeration yields no cross-org data', async () => {
    // Attempt to enumerate IDs systematically
    // UUIDs make this harder, but verify RLS enforces isolation
  });
});
```

### 6.5 CSRF Protection

```typescript
describe('CSRF Protection', () => {
  it('state-changing requests require auth cookie (SameSite=Lax)', async () => {
    // Verify cookies are set with SameSite=Lax
    // POST from different origin should not include cookie
  });

  it('API routes reject requests without valid session', async () => {
    // POST /api/proposals without cookie
    const res = await fetch('/api/proposals', { method: 'POST', body: '{}' });
    expect(res.status).toBe(401);
  });
});
```

### 6.6 Rate Limiting

```typescript
describe('Rate Limiting', () => {
  it('login endpoint rate limited after N failed attempts', async () => {
    // Send 10 rapid failed login attempts
    const results = [];
    for (let i = 0; i < 10; i++) {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: `wrong-${i}` }),
      });
      results.push(res.status);
    }
    // At some point should get 429 Too Many Requests
    expect(results).toContain(429);
  });

  it('API endpoints rate limited per org', async () => {
    // Send 100 rapid requests to /api/proposals
    // Verify 429 response after threshold
  });

  it('public view endpoints have separate rate limits', async () => {
    // Public views should have higher limits (CDN-friendly)
  });
});
```

### 6.7 Additional Security Checks

- [ ] **JWT Secret Strength**: Verify JWT_SECRET is at least 256 bits in production
- [ ] **Cookie Flags**: `httpOnly`, `secure`, `sameSite=lax` on auth cookie
- [ ] **HTTPS Enforcement**: All production traffic over HTTPS
- [ ] **CORS**: Verify restrictive CORS policy (no wildcard `*` in production)
- [ ] **Content Security Policy**: Set CSP headers to prevent inline script execution
- [ ] **X-Frame-Options**: Prevent clickjacking on authenticated pages
- [ ] **Environment Variable Exposure**: NEXT_PUBLIC_ vars contain no secrets
- [ ] **Error Messages**: No stack traces or internal details in production error responses
- [ ] **File Upload (mammoth)**: Validate file types, size limits, no path traversal
- [ ] **Dependency Audit**: `npm audit` returns 0 high/critical vulnerabilities
- [ ] **Supabase Service Role Key**: Never exposed to client; only used server-side

---

## 7. Monitoring & Alerting

### 7.1 Error Tracking: Sentry

```typescript
// lib/sentry.ts (to be created)
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  profilesSampleRate: 0.1,
  integrations: [
    Sentry.supabaseIntegration(), // Track Supabase query performance
  ],
});
```

**Alert Rules:**
| Condition | Severity | Action |
|-----------|----------|--------|
| Error rate > 1% over 5 min | Warning | Slack notification |
| Error rate > 5% over 5 min | Critical | PagerDuty / SMS |
| Any 500 error on `/api/webhooks/stripe` | Critical | Immediate investigation |
| New error type first seen | Info | Slack notification |
| Auth failure rate > 10/min from single IP | Warning | Review for brute force |

### 7.2 Uptime Monitoring

Use **BetterUptime** or **UptimeRobot** (free tier sufficient for start):

| Endpoint | Check Interval | Expected Response |
|----------|---------------|-------------------|
| `https://boots-proposals.vercel.app/api/health` | 1 min | 200 OK |
| `https://boots-proposals.vercel.app/login` | 5 min | 200 OK |
| `https://boots-proposals.vercel.app/p/test-slug` | 5 min | 200 OK |
| Supabase REST API | 5 min | 200 OK |

**Health Check Endpoint (to be created):**

```typescript
// app/api/health/route.ts
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET() {
  const checks: Record<string, 'ok' | 'fail'> = {};

  // DB connectivity
  try {
    const { error } = await supabase.from('services').select('id').limit(1);
    checks.database = error ? 'fail' : 'ok';
  } catch {
    checks.database = 'fail';
  }

  const allOk = Object.values(checks).every(v => v === 'ok');
  return NextResponse.json(
    { status: allOk ? 'healthy' : 'degraded', checks, timestamp: new Date().toISOString() },
    { status: allOk ? 200 : 503 }
  );
}
```

### 7.3 Performance Dashboards

**Vercel Analytics** (built-in):
- Web Vitals: LCP, FID, CLS, TTFB
- Route-level performance breakdown
- Geographic performance distribution

**Custom Metrics to Track:**

| Metric | Source | Target |
|--------|--------|--------|
| API response time (p95) | Sentry/Vercel | < 500ms |
| Public page TTFB | Vercel Analytics | < 200ms |
| Editor save latency | Client-side timing | < 1s |
| Proposal render time | Client-side timing | < 2s |
| Supabase query time | Sentry Supabase integration | < 100ms |
| Stripe webhook processing | Sentry | < 5s |
| Monthly active orgs | DB query | Growth metric |
| Proposals created/week | DB query | Usage metric |

### 7.4 Alerting Channels

| Channel | Use Case |
|---------|----------|
| Slack #ops-alerts | All warning/info alerts |
| PagerDuty | Critical alerts (downtime, data issues) |
| Email digest | Weekly summary of errors, performance, usage |
| GitHub Issues | Auto-create for new Sentry error types |

---

## Implementation Roadmap

### Phase 1: Foundation (Week 1)
- [ ] Install testing dependencies (vitest, RTL, playwright)
- [ ] Create `vitest.config.ts` and `playwright.config.ts`
- [ ] Set up `__tests__/` directory structure
- [ ] Create test helpers: factories, mocks, setup
- [ ] Write proxy/route protection tests
- [ ] Write auth unit tests
- [ ] Write SafeHtml component tests
- [ ] Add `test` npm scripts to package.json
- [ ] Set up GitHub Actions CI (lint + unit tests)

### Phase 2: API Coverage (Week 2)
- [ ] Write API route tests for all CRUD endpoints (proposals, contracts, clients, services, reports)
- [ ] Write publish/unpublish flow tests
- [ ] Write duplicate flow tests
- [ ] Write page view tracking tests
- [ ] Achieve 40% code coverage threshold

### Phase 3: Integration & E2E (Week 3)
- [ ] Set up Supabase local dev environment
- [ ] Write RLS isolation tests (Priority 1)
- [ ] Write E2E auth flow tests
- [ ] Write E2E proposal CRUD lifecycle
- [ ] Write E2E public view tests
- [ ] Add E2E to CI pipeline

### Phase 4: SaaS-Specific (Week 4)
- [ ] Write multi-tenant isolation tests
- [ ] Write billing/plan limit tests
- [ ] Write Stripe webhook tests
- [ ] Write org switching tests
- [ ] Write feature gate tests

### Phase 5: Security & Performance (Week 5)
- [ ] Run OWASP Top 10 security test suite
- [ ] Set up k6 load tests
- [ ] Establish performance baselines
- [ ] Set up Sentry error tracking
- [ ] Set up uptime monitoring
- [ ] Create health check endpoint
- [ ] Raise coverage threshold to 60%

---

## Quick Reference: Running Tests

```bash
# All unit/component/API tests
npm test

# Watch mode during development
npm run test:watch

# Coverage report
npm run test:coverage

# Run only API tests
npm run test:api

# Run only integration tests (requires supabase start)
npm run test:integration

# E2E tests (starts dev server automatically)
npm run test:e2e

# E2E with browser visible
npm run test:e2e:headed

# Load test
npm run test:load

# Full suite
npm run test:all
```
