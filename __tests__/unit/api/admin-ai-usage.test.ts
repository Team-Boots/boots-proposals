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
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';

// ── Helpers ────────────────────────────────────────────────────────────
function makeRequest(queryParams = ''): NextRequest {
  return new NextRequest(`http://localhost:3000/api/admin/ai-usage${queryParams}`);
}

const adminSession = { userId: 'admin-1', orgId: PLATFORM_ADMIN_ORG_ID, role: 'owner' };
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
