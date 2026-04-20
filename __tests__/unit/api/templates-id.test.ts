/**
 * Audit C4: IDOR Protection on GET /api/templates/[id]
 *
 * Verifies that the GET handler enforces scoping via
 *   .or('is_system.eq.true,org_id.eq.<orgId>')
 * so that users from one org cannot read templates belonging to another org,
 * while system templates (is_system=true) remain visible to all orgs.
 *
 * PUT and DELETE already enforce ownership via an explicit existing.org_id !== orgId
 * check and are not re-tested here.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock Supabase ────────────────────────────────────────────────────
const mockFromReturn: Record<string, unknown> = {};
const mockFrom = vi.fn(() => mockFromReturn);

function setupChain(resolvedValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.or = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(resolvedValue);
  Object.assign(mockFromReturn, chain);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: mockFrom,
  })),
}));

import { GET } from '@/app/api/templates/[id]/route';

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makeRequest(id = 'tmpl-123'): NextRequest {
  return new NextRequest(`http://localhost:3000/api/templates/${id}`, { method: 'GET' });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('GET /api/templates/[id] — audit C4 (cross-org IDOR)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns 200 with template data when caller belongs to same org', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    setupChain({
      data: {
        id: 'tmpl-123',
        org_id: 'org-456',
        is_system: false,
        name: 'My Org Template',
        data: { foo: 'bar' },
      },
      error: null,
    });

    const res = await GET(makeRequest('tmpl-123'), makeParams('tmpl-123'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe('tmpl-123');
    expect(body.org_id).toBe('org-456');
  });

  test('returns 200 for a system template regardless of org_id', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    setupChain({
      data: {
        id: 'tmpl-sys',
        org_id: null,
        is_system: true,
        name: 'Standard NDA',
      },
      error: null,
    });

    const res = await GET(makeRequest('tmpl-sys'), makeParams('tmpl-sys'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.is_system).toBe(true);
  });

  test('returns 404 when template belongs to a different org (IDOR regression)', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    // Supabase returns no rows because the .or() filter excludes other-org templates
    const chain = setupChain({ data: null, error: { message: 'Not found' } });

    const res = await GET(makeRequest('tmpl-other'), makeParams('tmpl-other'));
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe('Template not found');

    // Verify the defense-in-depth filter was applied with the caller's orgId
    expect(chain.or).toHaveBeenCalledWith('is_system.eq.true,org_id.eq.org-456');
    expect(chain.eq).toHaveBeenCalledWith('id', 'tmpl-other');
  });

  test('returns the session response when caller is unauthenticated', async () => {
    const unauthorized = new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
    mockRequireSession.mockResolvedValue(unauthorized);

    const res = await GET(makeRequest('tmpl-123'), makeParams('tmpl-123'));
    expect(res).toBe(unauthorized);
    expect(res.status).toBe(401);
    // Supabase client must not be consulted when session check fails
    expect(mockFrom).not.toHaveBeenCalled();
  });

  test('returns 404 when the template id does not exist', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    setupChain({ data: null, error: { message: 'PGRST116: Row not found' } });

    const res = await GET(makeRequest('tmpl-missing'), makeParams('tmpl-missing'));
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe('Template not found');
  });
});
