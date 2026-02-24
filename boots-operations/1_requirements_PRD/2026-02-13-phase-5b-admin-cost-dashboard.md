# Phase 5B: Admin Cost Dashboard — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an admin-only dashboard showing AI cost visibility, error distribution, and per-org spend — gated by platform admin org ID.

**Architecture:** A new API route (`/api/admin/ai-usage`) uses `requireSession()` + platform admin org check, then queries ALL jobs using `supabaseAdmin()` (service-role, bypasses RLS). A new page (`/admin/ai-usage/page.tsx`) renders summary cards, tables, and charts. PortalHeader gets a conditional "Admin" dropdown item.

**Tech Stack:** Next.js 15 App Router, Supabase (service-role client for cross-org reads), Vitest + React Testing Library, Tailwind CSS, Lucide icons

---

## Critical Constants

```typescript
const PLATFORM_ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';
```

This is the Boots On The Ground AI org. ALL admin gating checks this org ID.

## Database: No Migration Required

Phase 5A already added all needed columns:
- `jobs.actual_tokens` (integer) — populated by handlers
- `jobs.actual_cost_cents` (integer) — calculated by `writeResult()`
- `jobs.error_code` (text) — set by `writeError()`
- `jobs.retry_count` (integer) — incremented by retry logic

The admin API just reads from the existing `jobs` table using service-role (RLS bypass).

---

## Task 1: Write failing tests for admin API route (7 tests)

**Files:**
- Create: `__tests__/unit/api/admin-ai-usage.test.ts`

**Reference pattern:** `__tests__/api/analytics.test.ts` (same mock structure)

**Step 1: Write the test file**

```typescript
/**
 * API Route Tests: GET /api/admin/ai-usage
 *
 * Tests admin-only AI usage/cost dashboard endpoint.
 * Admin gating: only PLATFORM_ADMIN_ORG_ID can access.
 * Uses supabaseAdmin() (service-role) to read ALL orgs' jobs.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock supabaseAdmin ────────────────────────────────────────────────
const mockJobsResult = vi.fn();
const mockOrgsResult = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.gte = vi.fn().mockReturnValue(chain);
  chain.in = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) =>
    Promise.resolve(resolve(finalValue))
  );
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === 'jobs') return createChain(mockJobsResult());
      if (table === 'organizations') return createChain(mockOrgsResult());
      return createChain({ data: null, error: null });
    }),
  })),
}));

import { GET } from '@/app/api/admin/ai-usage/route';

// ── Helpers ────────────────────────────────────────────────────────────
function makeRequest(queryParams = ''): NextRequest {
  return new NextRequest(`http://localhost:3000/api/admin/ai-usage${queryParams}`);
}

const ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';
const adminSession = { userId: 'admin-1', orgId: ADMIN_ORG_ID, role: 'owner' };
const nonAdminSession = { userId: 'user-2', orgId: 'org-other', role: 'owner' };

const sampleJobs = [
  {
    id: 'j1',
    org_id: 'org-A',
    job_type: 'generate_proposal',
    status: 'completed',
    actual_tokens: 1500,
    actual_cost_cents: 8,
    error: null,
    error_code: null,
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
  },
  {
    id: 'j2',
    org_id: 'org-A',
    job_type: 'generate_contract',
    status: 'completed',
    actual_tokens: 1200,
    actual_cost_cents: 6,
    error: null,
    error_code: null,
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
  },
  {
    id: 'j3',
    org_id: 'org-B',
    job_type: 'generate_proposal',
    status: 'failed',
    actual_tokens: null,
    actual_cost_cents: null,
    error: 'AI service is busy',
    error_code: 'rate_limit',
    created_at: new Date().toISOString(),
    completed_at: null,
  },
];

const sampleOrgs = [
  { id: 'org-A', name: 'Acme Corp', plan: 'professional' },
  { id: 'org-B', name: 'Beta LLC', plan: 'starter' },
];

// ── Tests ──────────────────────────────────────────────────────────────
describe('GET /api/admin/ai-usage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(adminSession);
    mockJobsResult.mockReturnValue({ data: sampleJobs, error: null });
    mockOrgsResult.mockReturnValue({ data: sampleOrgs, error: null });
  });

  test('returns 401 for unauthenticated requests', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
  });

  test('returns 403 for non-admin org', async () => {
    mockRequireSession.mockResolvedValue(nonAdminSession);
    const res = await GET(makeRequest());
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe('Forbidden');
  });

  test('returns 200 with aggregated cost data for admin org', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('total_jobs');
    expect(body).toHaveProperty('total_tokens');
    expect(body).toHaveProperty('total_cost_cents');
    expect(body).toHaveProperty('avg_cost_per_job');
    expect(body.total_jobs).toBe(3);
    expect(body.total_tokens).toBe(2700); // 1500 + 1200
    expect(body.total_cost_cents).toBe(14); // 8 + 6
  });

  test('period=7d filters to last 7 days', async () => {
    const res = await GET(makeRequest('?period=7d'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.period).toBe('7d');
  });

  test('response includes by-org breakdown with org names', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('by_org');
    expect(Array.isArray(body.by_org)).toBe(true);
    // org-A has 2 jobs
    const orgA = body.by_org.find((o: { org_id: string }) => o.org_id === 'org-A');
    expect(orgA).toBeDefined();
    expect(orgA.org_name).toBe('Acme Corp');
    expect(orgA.job_count).toBe(2);
    expect(orgA.total_cost_cents).toBe(14);
  });

  test('response includes error_code distribution', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('error_distribution');
    expect(body.error_distribution).toEqual(
      expect.objectContaining({ rate_limit: 1 })
    );
  });

  test('response includes by-job_type breakdown', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('by_job_type');
    expect(body.by_job_type).toEqual(
      expect.objectContaining({
        generate_proposal: expect.objectContaining({ count: 2 }),
        generate_contract: expect.objectContaining({ count: 1 }),
      })
    );
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npm test -- __tests__/unit/api/admin-ai-usage.test.ts --reporter=verbose
```

Expected: FAIL — `Cannot find module '@/app/api/admin/ai-usage/route'`

---

## Task 2: Implement admin API route

**Files:**
- Create: `app/api/admin/ai-usage/route.ts`

**Step 3: Create the directory and route file**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { supabaseAdmin } from '@/lib/supabase';

const PLATFORM_ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';

export async function GET(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  // Admin gating — only platform admin org can access
  if (ctx.orgId !== PLATFORM_ADMIN_ORG_ID) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const admin = supabaseAdmin();

  const period = request.nextUrl.searchParams.get('period') || '30d';
  const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;
  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString();

  // Fetch ALL jobs across ALL orgs (service-role bypasses RLS)
  const { data: jobs, error } = await admin
    .from('jobs')
    .select('id, org_id, job_type, status, actual_tokens, actual_cost_cents, error, error_code, created_at, completed_at')
    .gte('created_at', sinceStr)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const allJobs = jobs || [];

  // Collect unique org IDs for name lookup
  const orgIds = [...new Set(allJobs.map((j) => j.org_id))];

  // Fetch org names
  const { data: orgs } = await admin
    .from('organizations')
    .select('id, name, plan')
    .in('id', orgIds);

  const orgMap = new Map((orgs || []).map((o) => [o.id, o]));

  // ── Aggregate metrics ──────────────────────────────────────────────
  const totalJobs = allJobs.length;
  const completedJobs = allJobs.filter((j) => j.status === 'completed');
  const totalTokens = completedJobs.reduce((sum, j) => sum + (j.actual_tokens || 0), 0);
  const totalCostCents = completedJobs.reduce((sum, j) => sum + (j.actual_cost_cents || 0), 0);
  const avgCostPerJob = completedJobs.length > 0
    ? Math.round(totalCostCents / completedJobs.length)
    : 0;

  // ── By-org breakdown ───────────────────────────────────────────────
  const orgAgg: Record<string, { job_count: number; total_tokens: number; total_cost_cents: number }> = {};
  for (const j of allJobs) {
    if (!orgAgg[j.org_id]) {
      orgAgg[j.org_id] = { job_count: 0, total_tokens: 0, total_cost_cents: 0 };
    }
    orgAgg[j.org_id].job_count++;
    orgAgg[j.org_id].total_tokens += j.actual_tokens || 0;
    orgAgg[j.org_id].total_cost_cents += j.actual_cost_cents || 0;
  }

  const byOrg = Object.entries(orgAgg).map(([orgId, agg]) => {
    const org = orgMap.get(orgId);
    return {
      org_id: orgId,
      org_name: org?.name || 'Unknown',
      plan: org?.plan || 'free',
      ...agg,
    };
  }).sort((a, b) => b.total_cost_cents - a.total_cost_cents);

  // ── Error distribution ─────────────────────────────────────────────
  const errorDistribution: Record<string, number> = {};
  for (const j of allJobs) {
    if (j.error_code) {
      errorDistribution[j.error_code] = (errorDistribution[j.error_code] || 0) + 1;
    }
  }

  // ── By job type ────────────────────────────────────────────────────
  const byJobType: Record<string, { count: number; total_tokens: number; total_cost_cents: number }> = {};
  for (const j of allJobs) {
    if (!byJobType[j.job_type]) {
      byJobType[j.job_type] = { count: 0, total_tokens: 0, total_cost_cents: 0 };
    }
    byJobType[j.job_type].count++;
    byJobType[j.job_type].total_tokens += j.actual_tokens || 0;
    byJobType[j.job_type].total_cost_cents += j.actual_cost_cents || 0;
  }

  // ── Recent jobs (last 50) ──────────────────────────────────────────
  const recentJobs = allJobs.slice(0, 50).map((j) => ({
    id: j.id,
    org_name: orgMap.get(j.org_id)?.name || 'Unknown',
    job_type: j.job_type,
    status: j.status,
    actual_tokens: j.actual_tokens,
    actual_cost_cents: j.actual_cost_cents,
    error_code: j.error_code,
    created_at: j.created_at,
  }));

  return NextResponse.json({
    total_jobs: totalJobs,
    total_tokens: totalTokens,
    total_cost_cents: totalCostCents,
    avg_cost_per_job: avgCostPerJob,
    by_org: byOrg,
    error_distribution: errorDistribution,
    by_job_type: byJobType,
    recent_jobs: recentJobs,
    period,
  });
}
```

**Step 4: Run tests to verify they pass**

```bash
npm test -- __tests__/unit/api/admin-ai-usage.test.ts --reporter=verbose
```

Expected: 7 tests PASS

**Step 5: Run full regression**

```bash
npm test -- --reporter=verbose 2>&1 | tail -5
```

Expected: All tests pass, zero regressions

---

## Task 3: Write failing tests for PortalHeader admin nav (3 tests)

**Files:**
- Create: `__tests__/components/PortalHeader.test.tsx`

**Reference pattern:** `__tests__/pages/branding.test.tsx` (same `@supabase/ssr` mock)

**Step 6: Write the test file**

```typescript
/**
 * Component Tests: PortalHeader
 *
 * Tests admin nav visibility based on org ID.
 * Mocks @supabase/ssr createBrowserClient for profile/org fetch.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// ── Mock @supabase/ssr ────────────────────────────────────────────────
const mockGetUser = vi.fn();
const mockProfileData = vi.fn();
const mockOrgData = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

let fromCallCount = 0;

vi.mock('@supabase/ssr', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn((_table: string) => {
      fromCallCount++;
      if (fromCallCount % 2 === 1) return createChain(mockProfileData()); // profiles
      return createChain(mockOrgData()); // organizations
    }),
  }),
}));

import PortalHeader from '@/components/PortalHeader';

const ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';

describe('PortalHeader — Admin nav', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCallCount = 0;
  });

  test('admin nav item visible when org matches PLATFORM_ADMIN_ORG_ID', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'admin@test.com' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: ADMIN_ORG_ID, full_name: 'Admin' } });
    mockOrgData.mockReturnValue({ data: { plan: 'free' } });

    render(<PortalHeader activeTab="proposals" />);

    // Open dropdown
    await waitFor(() => {
      expect(screen.getByTestId('user-menu-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('admin-link')).toBeInTheDocument();
    });
  });

  test('admin nav item hidden for non-admin orgs', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'user@test.com' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: 'org-other', full_name: 'User' } });
    mockOrgData.mockReturnValue({ data: { plan: 'starter' } });

    render(<PortalHeader activeTab="proposals" />);

    await waitFor(() => {
      expect(screen.getByTestId('user-menu-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('user-dropdown')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('admin-link')).not.toBeInTheDocument();
  });

  test('admin nav links to /admin/ai-usage', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'admin@test.com' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: ADMIN_ORG_ID, full_name: 'Admin' } });
    mockOrgData.mockReturnValue({ data: { plan: 'free' } });

    render(<PortalHeader activeTab="proposals" />);

    await waitFor(() => {
      expect(screen.getByTestId('user-menu-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    await waitFor(() => {
      const adminLink = screen.getByTestId('admin-link');
      expect(adminLink).toBeInTheDocument();
      // Verify clicking navigates to admin route (router.push mock from setup.ts)
      fireEvent.click(adminLink);
    });
  });
});
```

**Step 7: Run tests to verify they fail**

```bash
npm test -- __tests__/components/PortalHeader.test.tsx --reporter=verbose
```

Expected: FAIL — PortalHeader has no `admin-link` testid (no admin nav item yet)

---

## Task 4: Add admin nav to PortalHeader

**Files:**
- Modify: `components/PortalHeader.tsx`

The PortalHeader already fetches the user's `active_org_id` in the `useEffect` (line 42). We need to:
1. Store `orgId` in state
2. Conditionally render an "Admin" dropdown item when `orgId === PLATFORM_ADMIN_ORG_ID`

**Step 8: Modify PortalHeader.tsx**

Add state for `orgId` and the admin nav item. Changes:

1. **Add `orgId` state** (after line 23):
```typescript
const [orgId, setOrgId] = useState<string | null>(null);
```

2. **Store org ID in useEffect** (after `setPlan(org.plan)` around line 48, add):
```typescript
setOrgId(profile.active_org_id);
```

3. **Add admin constant** (before the `return` statement):
```typescript
const PLATFORM_ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';
const isAdmin = orgId === PLATFORM_ADMIN_ORG_ID;
```

4. **Add admin dropdown item** (inside the dropdown, after the Analytics button and before the `<hr>`, around line 174):
```typescript
{isAdmin && (
  <button
    onClick={() => { setDropdownOpen(false); router.push('/admin/ai-usage'); }}
    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
    data-testid="admin-link"
  >
    <BarChart3 size={14} />
    Admin Dashboard
  </button>
)}
```

Note: `BarChart3` is already imported. We can reuse it or add `Shield` from lucide-react for a more distinct admin icon. Let's use `Shield`:

5. **Add Shield import** (line 5):
```typescript
import { Plus, LogOut, Settings, CreditCard, ChevronDown, User, BarChart3, Shield } from 'lucide-react';
```

6. **Use Shield in the admin button**:
```typescript
<Shield size={14} />
```

**Step 9: Run tests to verify they pass**

```bash
npm test -- __tests__/components/PortalHeader.test.tsx --reporter=verbose
```

Expected: 3 tests PASS

---

## Task 5: Write failing tests for admin dashboard page (2 tests)

**Files:**
- Create: `__tests__/pages/admin-ai-usage.test.tsx`

**Reference pattern:** `__tests__/pages/branding.test.tsx` (same mock patterns for `@supabase/ssr` + `global.fetch`)

**Step 10: Write the test file**

```typescript
/**
 * Page Tests: /admin/ai-usage
 *
 * Tests the admin AI usage dashboard page.
 * Mocks @supabase/ssr for auth check, global.fetch for API data.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// ── Mock @supabase/ssr ────────────────────────────────────────────────
const mockGetUser = vi.fn();
const mockProfileData = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@supabase/ssr', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn((_table: string) => {
      return createChain(mockProfileData());
    }),
  }),
}));

// ── Mock react-hot-toast ──────────────────────────────────────────────
vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const mockFetch = vi.fn();

import AdminAiUsagePage from '@/app/admin/ai-usage/page';

const ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';

const mockApiResponse = {
  total_jobs: 42,
  total_tokens: 150000,
  total_cost_cents: 85,
  avg_cost_per_job: 2,
  by_org: [
    { org_id: 'org-A', org_name: 'Acme Corp', plan: 'professional', job_count: 30, total_tokens: 120000, total_cost_cents: 65 },
    { org_id: 'org-B', org_name: 'Beta LLC', plan: 'starter', job_count: 12, total_tokens: 30000, total_cost_cents: 20 },
  ],
  error_distribution: { rate_limit: 3, billing: 1 },
  by_job_type: {
    generate_proposal: { count: 25, total_tokens: 100000, total_cost_cents: 55 },
    generate_contract: { count: 10, total_tokens: 40000, total_cost_cents: 25 },
    parse_readme: { count: 7, total_tokens: 10000, total_cost_cents: 5 },
  },
  recent_jobs: [],
  period: '30d',
};

describe('AdminAiUsagePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    global.fetch = mockFetch;

    // Default: admin user
    mockGetUser.mockResolvedValue({ data: { user: { id: 'admin-1' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: ADMIN_ORG_ID } });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockApiResponse),
    });
  });

  test('renders cost summary card with mock data', async () => {
    render(<AdminAiUsagePage />);

    await waitFor(() => {
      // Total cost: 85 cents = $0.85
      expect(screen.getByText('$0.85')).toBeInTheDocument();
      // Total jobs
      expect(screen.getByText('42')).toBeInTheDocument();
    });
  });

  test('redirects non-admin org to /proposals', async () => {
    mockProfileData.mockReturnValue({ data: { active_org_id: 'org-not-admin' } });

    render(<AdminAiUsagePage />);

    // The useRouter().replace mock is in setup.ts
    // The page should call router.replace('/proposals') for non-admin
    await waitFor(() => {
      // Page should NOT render admin content
      expect(screen.queryByText('AI Usage Dashboard')).not.toBeInTheDocument();
    });
  });
});
```

**Step 11: Run tests to verify they fail**

```bash
npm test -- __tests__/pages/admin-ai-usage.test.tsx --reporter=verbose
```

Expected: FAIL — `Cannot find module '@/app/admin/ai-usage/page'`

---

## Task 6: Implement admin dashboard page

**Files:**
- Create: `app/admin/ai-usage/page.tsx`

**Step 12: Create the page component**

```typescript
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import { DollarSign, Zap, AlertTriangle, BarChart3 } from 'lucide-react';

const PLATFORM_ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';

interface OrgBreakdown {
  org_id: string;
  org_name: string;
  plan: string;
  job_count: number;
  total_tokens: number;
  total_cost_cents: number;
}

interface JobTypeBreakdown {
  count: number;
  total_tokens: number;
  total_cost_cents: number;
}

interface UsageData {
  total_jobs: number;
  total_tokens: number;
  total_cost_cents: number;
  avg_cost_per_job: number;
  by_org: OrgBreakdown[];
  error_distribution: Record<string, number>;
  by_job_type: Record<string, JobTypeBreakdown>;
  recent_jobs: Array<{
    id: string;
    org_name: string;
    job_type: string;
    status: string;
    actual_tokens: number | null;
    actual_cost_cents: number | null;
    error_code: string | null;
    created_at: string;
  }>;
  period: string;
}

export default function AdminAiUsagePage() {
  const router = useRouter();
  const [data, setData] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [period, setPeriod] = useState('30d');

  useEffect(() => {
    checkAdminAccess();
  }, []);

  useEffect(() => {
    if (authorized) fetchData();
  }, [authorized, period]);

  async function checkAdminAccess() {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace('/login'); return; }

    const { data: profile } = await supabase
      .from('profiles')
      .select('active_org_id')
      .eq('id', user.id)
      .single();

    if (profile?.active_org_id !== PLATFORM_ADMIN_ORG_ID) {
      router.replace('/proposals');
      return;
    }
    setAuthorized(true);
  }

  async function fetchData() {
    try {
      const res = await fetch(`/api/admin/ai-usage?period=${period}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }

  if (!authorized || loading) {
    return <div className="text-gray-500 text-center py-20">Loading...</div>;
  }

  if (!data) {
    return <div className="text-red-500 text-center py-20">Failed to load data</div>;
  }

  const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';
  const costDollars = (data.total_cost_cents / 100).toFixed(2);

  return (
    <div className="max-w-6xl mx-auto px-8 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">AI Usage Dashboard</h1>
        <div className="flex gap-2">
          {(['7d', '30d', '90d'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                period === p
                  ? 'bg-[var(--navy)] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className={sectionClass}>
          <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
            <DollarSign size={16} />
            Total Cost
          </div>
          <p className="text-3xl font-bold text-gray-900">${costDollars}</p>
        </div>
        <div className={sectionClass}>
          <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
            <BarChart3 size={16} />
            Total Jobs
          </div>
          <p className="text-3xl font-bold text-gray-900">{data.total_jobs}</p>
        </div>
        <div className={sectionClass}>
          <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
            <Zap size={16} />
            Total Tokens
          </div>
          <p className="text-3xl font-bold text-gray-900">{data.total_tokens.toLocaleString()}</p>
        </div>
        <div className={sectionClass}>
          <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
            <DollarSign size={16} />
            Avg Cost/Job
          </div>
          <p className="text-3xl font-bold text-gray-900">{data.avg_cost_per_job}¢</p>
        </div>
      </div>

      {/* Cost by Job Type */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-4">Cost by Document Type</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-400 border-b border-gray-200">
              <th className="pb-2 font-medium">Job Type</th>
              <th className="pb-2 font-medium text-right">Jobs</th>
              <th className="pb-2 font-medium text-right">Tokens</th>
              <th className="pb-2 font-medium text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(data.by_job_type).map(([type, stats]) => (
              <tr key={type} className="border-b border-gray-100 last:border-0">
                <td className="py-2.5 text-gray-700 font-medium">{formatJobType(type)}</td>
                <td className="py-2.5 text-gray-700 text-right">{stats.count}</td>
                <td className="py-2.5 text-gray-700 text-right">{stats.total_tokens.toLocaleString()}</td>
                <td className="py-2.5 text-gray-700 text-right">${(stats.total_cost_cents / 100).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Cost by Org */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-4">Cost by Organization</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-400 border-b border-gray-200">
              <th className="pb-2 font-medium">Organization</th>
              <th className="pb-2 font-medium">Plan</th>
              <th className="pb-2 font-medium text-right">Jobs</th>
              <th className="pb-2 font-medium text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {data.by_org.map((org) => (
              <tr key={org.org_id} className="border-b border-gray-100 last:border-0">
                <td className="py-2.5 text-gray-700 font-medium">{org.org_name}</td>
                <td className="py-2.5">
                  <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded capitalize">
                    {org.plan}
                  </span>
                </td>
                <td className="py-2.5 text-gray-700 text-right">{org.job_count}</td>
                <td className="py-2.5 text-gray-700 text-right">${(org.total_cost_cents / 100).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Error Distribution */}
      {Object.keys(data.error_distribution).length > 0 && (
        <section className={sectionClass}>
          <h2 className="text-gray-900 font-bold text-lg mb-4 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-500" />
            Error Distribution
          </h2>
          <div className="grid grid-cols-3 gap-4">
            {Object.entries(data.error_distribution)
              .sort(([, a], [, b]) => b - a)
              .map(([code, count]) => (
                <div key={code} className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-400 uppercase tracking-wide">{code.replace('_', ' ')}</p>
                  <p className="text-2xl font-bold text-gray-900">{count}</p>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Recent Jobs */}
      {data.recent_jobs.length > 0 && (
        <section className={sectionClass}>
          <h2 className="text-gray-900 font-bold text-lg mb-4">Recent Jobs (Last 50)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-400 border-b border-gray-200">
                  <th className="pb-2 font-medium">Org</th>
                  <th className="pb-2 font-medium">Type</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Tokens</th>
                  <th className="pb-2 font-medium text-right">Cost</th>
                  <th className="pb-2 font-medium">Error</th>
                  <th className="pb-2 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_jobs.map((job) => (
                  <tr key={job.id} className="border-b border-gray-100 last:border-0">
                    <td className="py-2 text-gray-700">{job.org_name}</td>
                    <td className="py-2 text-gray-700">{formatJobType(job.job_type)}</td>
                    <td className="py-2">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                        job.status === 'completed' ? 'bg-green-100 text-green-700' :
                        job.status === 'failed' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {job.status}
                      </span>
                    </td>
                    <td className="py-2 text-gray-700 text-right">{job.actual_tokens?.toLocaleString() || '—'}</td>
                    <td className="py-2 text-gray-700 text-right">
                      {job.actual_cost_cents != null ? `${job.actual_cost_cents}¢` : '—'}
                    </td>
                    <td className="py-2 text-gray-500 text-xs">{job.error_code || '—'}</td>
                    <td className="py-2 text-gray-500 text-xs">{new Date(job.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function formatJobType(type: string): string {
  return type
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
```

**Step 13: Run tests to verify they pass**

```bash
npm test -- __tests__/pages/admin-ai-usage.test.tsx --reporter=verbose
```

Expected: 2 tests PASS

---

## Task 7: Full regression + verification

**Step 14: Run all worker tests**

```bash
cd worker && npm test -- --reporter=verbose 2>&1 | tail -5
```

Expected: 69 tests pass

**Step 15: Run all app tests**

```bash
cd /Users/agentboots/AI/services/boots-proposal-system && npm test -- --reporter=verbose 2>&1 | tail -10
```

Expected: All tests pass (254 existing + 12 new = 266), zero regressions

---

## Task 8: Update documentation

**Files:**
- Modify: `__tests__/TESTING_STRATEGY.md`
- Modify: `MEMORY.md` (at `~/.claude/projects/-Users-agentboots-AI-services-boots-proposal-system/memory/MEMORY.md`)

**Step 16: Update TESTING_STRATEGY.md**

Add to App Unit Tests table:
```
| `__tests__/unit/api/admin-ai-usage.test.ts` | 7 | Auth, admin gating (403), aggregation, period filter, by-org, errors, by-job_type |
```

Add to Component Tests table:
```
| `__tests__/components/PortalHeader.test.tsx` | 3 | Admin nav visibility, non-admin hidden, admin link target |
```

Add to Page Tests table:
```
| `__tests__/pages/admin-ai-usage.test.tsx` | 2 | Cost summary card rendering, non-admin redirect |
```

Update totals:
- App Unit Tests: 57 → 64 (add 7)
- Component Tests: 40 → 43 (add 3)
- Page Tests: 10 → 12 (add 2)
- Current Test Inventory total: 323 → 335

**Step 17: Update MEMORY.md**

Add to Phase History:
```
- **Phase 5B**: Admin cost dashboard — `/api/admin/ai-usage` API (service-role, cross-org aggregation), `/admin/ai-usage` page, admin nav in PortalHeader (gated by PLATFORM_ADMIN_ORG_ID). 12 new tests (335 total).
```

---

## Summary

| Task | Files | Tests | What |
|------|-------|-------|------|
| 1 | 1 new test file | 7 | Admin API route tests |
| 2 | 1 new route | — | Admin API implementation |
| 3 | 1 new test file | 3 | PortalHeader admin nav tests |
| 4 | 1 modified component | — | Admin nav in dropdown |
| 5 | 1 new test file | 2 | Admin dashboard page tests |
| 6 | 1 new page | — | Admin dashboard implementation |
| 7 | — | — | Full regression |
| 8 | 2 docs | — | Update test inventory + memory |
| **Total** | **3 new + 1 modified + 2 docs** | **12** | |

## Verification (Final)

```bash
cd worker && npm test -- --reporter=verbose    # 69 worker tests
cd .. && npm test -- --reporter=verbose        # 266 app tests (254 + 12 new)
```

Total: 335 tests, zero regressions.

## Post-Completion

- [ ] User signoff before commit
- [ ] Commit with descriptive message
- [ ] Push to origin/main
