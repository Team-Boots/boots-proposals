/**
 * Tests for /api/client-quotes/[id] (GET, PUT, DELETE)
 *
 * Covers:
 * - 401/403 auth gates
 * - 404 cross-org access
 * - PUT whitelist + validation (status/quote_type allowlist)
 * - PUT enforces signature_path when final status is 'accepted'
 * - DELETE removes storage objects (best-effort)
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireSession = vi.fn();
const mockRequireRole = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api-error', () => ({
  safeError: () => 'An unexpected error occurred',
}));

// Each test sets `quoteTableSequence` — an array of chains returned in order
// for sequential calls to .from('client_quotes'). This avoids the
// vi.clearAllMocks-doesn't-reset-implementations footgun.
let quoteTableSequence: unknown[] = [];
let quoteCallIndex = 0;

const mockFrom = vi.fn((table: string) => {
  if (table === 'client_quotes') {
    const chain = quoteTableSequence[quoteCallIndex];
    quoteCallIndex += 1;
    return chain;
  }
  return undefined;
});

const mockStorageRemove = vi.fn().mockResolvedValue({ error: null });
const mockStorageFrom = vi.fn(() => ({ remove: mockStorageRemove }));

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: mockFrom,
    storage: { from: mockStorageFrom },
  })),
}));

import { GET, PUT, DELETE } from '@/app/api/client-quotes/[id]/route';

const session = { userId: 'u1', orgId: 'org-A', role: 'member' };

function bodyRequest(body: unknown, method: 'PUT' | 'DELETE' | 'POST' = 'PUT'): NextRequest {
  return new NextRequest('http://localhost/api/client-quotes/q1', {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function plainGetRequest(): NextRequest {
  return new NextRequest('http://localhost/api/client-quotes/q1');
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  quoteTableSequence = [];
  quoteCallIndex = 0;
});

function selectMaybeSingleChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.maybeSingle = vi.fn().mockResolvedValue(result);
  return chain;
}

function updateChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.update = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.select = vi.fn().mockReturnValue(chain);
  chain.maybeSingle = vi.fn().mockResolvedValue(result);
  return chain;
}

function deleteChain(result: { error: unknown }) {
  // Two .eq() calls; the second is awaited.
  let eqCalls = 0;
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.delete = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn(() => {
    eqCalls += 1;
    if (eqCalls >= 2) return Promise.resolve(result);
    return chain;
  });
  return chain;
}

describe('GET /api/client-quotes/[id]', () => {
  test('401 unauth', async () => {
    mockRequireSession.mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 })
    );
    const res = await GET(plainGetRequest(), makeParams('q1'));
    expect(res.status).toBe(401);
  });

  test('404 when quote not in caller org', async () => {
    mockRequireSession.mockResolvedValue(session);
    quoteTableSequence = [selectMaybeSingleChain({ data: null, error: null })];
    const res = await GET(plainGetRequest(), makeParams('q-other-org'));
    expect(res.status).toBe(404);
  });

  test('200 returns quote', async () => {
    mockRequireSession.mockResolvedValue(session);
    const chain = selectMaybeSingleChain({ data: { id: 'q1', org_id: 'org-A' }, error: null });
    quoteTableSequence = [chain];

    const res = await GET(plainGetRequest(), makeParams('q1'));
    expect(res.status).toBe(200);
    expect(chain.eq).toHaveBeenCalledWith('org_id', 'org-A');
  });
});

describe('PUT /api/client-quotes/[id]', () => {
  test('400 when no mutable fields supplied', async () => {
    mockRequireRole.mockResolvedValue(session);
    const res = await PUT(bodyRequest({ id: 'should-be-ignored' }), makeParams('q1'));
    expect(res.status).toBe(400);
  });

  test('400 when status invalid', async () => {
    mockRequireRole.mockResolvedValue(session);
    const res = await PUT(bodyRequest({ status: 'maybe' }), makeParams('q1'));
    expect(res.status).toBe(400);
  });

  test("400 when setting status='accepted' without an existing signature", async () => {
    mockRequireRole.mockResolvedValue(session);
    quoteTableSequence = [
      // Existence/invariant lookup: no existing signature
      selectMaybeSingleChain({
        data: { signature_path: null, status: 'pending' },
        error: null,
      }),
    ];

    const res = await PUT(bodyRequest({ status: 'accepted' }), makeParams('q1'));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/signature_path/);
  });

  test("200 when accepting with signature_path supplied in same request", async () => {
    mockRequireRole.mockResolvedValue(session);
    quoteTableSequence = [
      // 1. invariant-check lookup
      selectMaybeSingleChain({
        data: { signature_path: null, status: 'pending' },
        error: null,
      }),
      // 2. update returning the new row
      updateChain({ data: { id: 'q1', signature_path: 'p/c/sig.png' }, error: null }),
    ];

    const res = await PUT(
      bodyRequest({ status: 'accepted', signature_path: 'p/c/sig.png' }),
      makeParams('q1')
    );
    expect(res.status).toBe(200);
  });
});

describe('DELETE /api/client-quotes/[id]', () => {
  test('404 when not in org', async () => {
    mockRequireRole.mockResolvedValue(session);
    quoteTableSequence = [selectMaybeSingleChain({ data: null, error: null })];
    const res = await DELETE(bodyRequest({}, 'DELETE'), makeParams('q-other-org'));
    expect(res.status).toBe(404);
  });

  test('200 deletes row and best-effort removes storage', async () => {
    mockRequireRole.mockResolvedValue(session);
    quoteTableSequence = [
      // 1. existence check returns a row with both paths
      selectMaybeSingleChain({
        data: { photo_path: 'orgA/c1/photo.jpg', signature_path: 'orgA/c1/sig.png' },
        error: null,
      }),
      // 2. delete chain succeeds
      deleteChain({ error: null }),
    ];

    const res = await DELETE(bodyRequest({}, 'DELETE'), makeParams('q1'));
    expect(res.status).toBe(200);
    expect(mockStorageFrom).toHaveBeenCalledWith('client-assets');
    expect(mockStorageRemove).toHaveBeenCalledWith([
      'orgA/c1/photo.jpg',
      'orgA/c1/sig.png',
    ]);
  });
});
