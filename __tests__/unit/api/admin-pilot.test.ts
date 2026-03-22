/**
 * API Route Tests: /api/admin/pilot
 *
 * Tests the Pilot Control Center admin endpoint.
 * GET: Returns all orgs with owner info, proposal counts, waitlist, launch_limit
 * PATCH: Toggles is_test on orgs or updates launch_limit in system_settings
 *
 * Admin gating: only PLATFORM_ADMIN_ORG_ID can access.
 * These tests define the spec — they will fail until the route is implemented.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock supabaseAdmin ────────────────────────────────────────────────
const mockOrgsResult = vi.fn();
const mockWaitlistResult = vi.fn();
const mockSettingsResult = vi.fn();
const mockUpdateResult = vi.fn();
const mockUpsertResult = vi.fn();
const mockProposalCountResult = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.neq = vi.fn().mockReturnValue(chain);
  chain.gte = vi.fn().mockReturnValue(chain);
  chain.in = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockImplementation(() => Promise.resolve(finalValue));
  chain.update = vi.fn().mockReturnValue(chain);
  chain.upsert = vi.fn().mockReturnValue(chain);
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) =>
    Promise.resolve(resolve(finalValue))
  );
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === 'organizations') return createChain(mockOrgsResult());
      if (table === 'waitlist') return createChain(mockWaitlistResult());
      if (table === 'system_settings') return createChain(mockSettingsResult());
      if (table === 'proposals') return createChain(mockProposalCountResult());
      return createChain({ data: null, error: null });
    }),
  })),
}));

// ── Import route handlers ─────────────────────────────────────────────
// Stub route exists at app/api/admin/pilot/route.ts — Ace replaces with real impl
import { GET, PATCH } from '@/app/api/admin/pilot/route';
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';

// ── Helpers ────────────────────────────────────────────────────────────
function makeGetRequest(queryParams = ''): NextRequest {
  return new NextRequest(`http://localhost:3000/api/admin/pilot${queryParams}`);
}

function makePatchRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/admin/pilot', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const adminSession = { userId: 'admin-1', orgId: PLATFORM_ADMIN_ORG_ID, role: 'owner' };
const nonAdminSession = { userId: 'user-2', orgId: 'org-other', role: 'owner' };

const sampleOrgs = [
  {
    id: 'org-A',
    name: 'Acme Corp',
    is_test: false,
    plan: 'starter',
    created_at: '2026-01-15T00:00:00Z',
    owner_profile: { full_name: 'Alice Smith', email: 'alice@acme.com' },
    proposal_count: 5,
  },
  {
    id: 'org-B',
    name: 'Beta LLC',
    is_test: true,
    plan: 'free',
    created_at: '2026-02-01T00:00:00Z',
    owner_profile: { full_name: 'Bob Jones', email: 'bob@beta.com' },
    proposal_count: 0,
  },
];

const sampleWaitlist = [
  { id: 'w1', email: 'wait1@example.com', source: 'landing', created_at: '2026-02-10T00:00:00Z' },
  { id: 'w2', email: 'wait2@example.com', source: 'pricing', created_at: '2026-02-11T00:00:00Z' },
];

// ── GET Tests ─────────────────────────────────────────────────────────
describe('GET /api/admin/pilot', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(adminSession);
    mockOrgsResult.mockReturnValue({ data: sampleOrgs, error: null, count: 2 });
    mockWaitlistResult.mockReturnValue({ data: sampleWaitlist, error: null, count: 2 });
    mockSettingsResult.mockReturnValue({
      data: { key: 'launch_limit', value: { limit: 50 } },
      error: null,
    });
    mockProposalCountResult.mockReturnValue({ data: [], error: null, count: 5 });
  });

  test('returns 401 for unauthenticated requests', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  test('returns 403 for non-admin org', async () => {
    mockRequireSession.mockResolvedValue(nonAdminSession);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe('Forbidden');
  });

  test('returns org list with owner info and proposal counts', async () => {
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(200);
    const body = await res.json();

    // Should contain orgs array
    expect(body).toHaveProperty('orgs');
    expect(Array.isArray(body.orgs)).toBe(true);
  });

  test('returns waitlist entries', async () => {
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toHaveProperty('waitlist');
    expect(Array.isArray(body.waitlist)).toBe(true);
  });

  test('returns launch_limit from system_settings', async () => {
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toHaveProperty('launch_limit');
    expect(typeof body.launch_limit).toBe('number');
    expect(body.launch_limit).toBe(50);
  });

  test('returns summary stats (total orgs, real pilot users, test orgs)', async () => {
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(200);
    const body = await res.json();

    // Should have computed stats
    expect(body).toHaveProperty('stats');
    expect(body.stats).toHaveProperty('total_orgs');
    expect(body.stats).toHaveProperty('real_orgs');
    expect(body.stats).toHaveProperty('test_orgs');
    expect(body.stats).toHaveProperty('waitlist_count');
  });
});

// ── PATCH Tests ───────────────────────────────────────────────────────
describe('PATCH /api/admin/pilot', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(adminSession);
    mockUpdateResult.mockReturnValue({ data: null, error: null });
    mockUpsertResult.mockReturnValue({ data: null, error: null });
    // Wire up the org update mock
    mockOrgsResult.mockReturnValue({ data: null, error: null });
    mockSettingsResult.mockReturnValue({ data: null, error: null });
  });

  test('returns 401 for unauthenticated requests', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );
    const res = await PATCH(makePatchRequest({ action: 'set_test', org_id: 'org-A', is_test: true }));
    expect(res.status).toBe(401);
  });

  test('returns 403 for non-admin org', async () => {
    mockRequireSession.mockResolvedValue(nonAdminSession);
    const res = await PATCH(makePatchRequest({ action: 'set_test', org_id: 'org-A', is_test: true }));
    expect(res.status).toBe(403);
  });

  test('set_test action toggles is_test on an org and returns success', async () => {
    const res = await PATCH(makePatchRequest({ action: 'set_test', org_id: 'org-A', is_test: true }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  test('set_test action rejects missing org_id', async () => {
    const res = await PATCH(makePatchRequest({ action: 'set_test', is_test: true }));
    expect(res.status).toBe(400);
  });

  test('set_test action rejects non-string org_id', async () => {
    const res = await PATCH(makePatchRequest({ action: 'set_test', org_id: 12345, is_test: true }));
    expect(res.status).toBe(400);
  });

  test('set_test action accepts is_test = false', async () => {
    const res = await PATCH(makePatchRequest({ action: 'set_test', org_id: 'org-B', is_test: false }));
    expect(res.status).toBe(200);
  });

  test('set_limit action updates the launch_limit in system_settings', async () => {
    const res = await PATCH(makePatchRequest({ action: 'set_limit', limit: 100 }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  test('set_limit rejects non-positive number (0)', async () => {
    const res = await PATCH(makePatchRequest({ action: 'set_limit', limit: 0 }));
    expect(res.status).toBe(400);
  });

  test('set_limit rejects negative number', async () => {
    const res = await PATCH(makePatchRequest({ action: 'set_limit', limit: -5 }));
    expect(res.status).toBe(400);
  });

  test('set_limit rejects non-numeric value', async () => {
    const res = await PATCH(makePatchRequest({ action: 'set_limit', limit: 'fifty' }));
    expect(res.status).toBe(400);
  });

  test('rejects unknown action', async () => {
    const res = await PATCH(makePatchRequest({ action: 'delete_everything' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  test('rejects request with no action', async () => {
    const res = await PATCH(makePatchRequest({}));
    expect(res.status).toBe(400);
  });
});
