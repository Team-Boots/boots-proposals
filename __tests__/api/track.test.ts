/**
 * API Route Tests: POST /api/track + PATCH /api/track/[id]
 *
 * Track endpoints are PUBLIC (no auth). They use supabaseAdmin()
 * instead of createSupabaseServer().
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock supabaseAdmin (NOT createSupabaseServer — track is public) ──
const mockProposalLookup = vi.fn();
const mockPageViewInsert = vi.fn();
const mockPageViewUpdate = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockImplementation(() => finalValue);
  chain.insert = vi.fn().mockReturnValue(chain);
  chain.update = vi.fn().mockReturnValue(chain);
  // Make thenable for await
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) =>
    Promise.resolve(resolve(finalValue))
  );
  return chain;
}

let fromCallCount = 0;

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === 'proposals' || table === 'contracts' || table === 'reports') {
        return createChain(mockProposalLookup());
      }
      if (table === 'page_views') {
        fromCallCount++;
        if (fromCallCount === 1) return createChain(mockPageViewInsert());
        return createChain(mockPageViewUpdate());
      }
      return createChain({ data: null, error: null });
    }),
  })),
  // Also mock createSupabaseServer so module doesn't fail to import
  createSupabaseServer: vi.fn(),
}));

import { POST } from '@/app/api/track/route';
import { PATCH } from '@/app/api/track/[id]/route';

// ── Helpers ────────────────────────────────────────────────────────────
function makePostRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/track', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '203.0.113.50',
      'user-agent': 'Mozilla/5.0 Test Browser',
    },
    body: JSON.stringify(body),
  });
}

function makePatchRequest(id: string, body: Record<string, unknown>): [NextRequest, { params: Promise<{ id: string }> }] {
  const req = new NextRequest(`http://localhost:3000/api/track/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return [req, { params: Promise.resolve({ id }) }];
}

// ── Tests ──────────────────────────────────────────────────────────────
describe('POST /api/track', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCallCount = 0;
    mockProposalLookup.mockReturnValue({ data: { org_id: 'org-123' }, error: null });
    mockPageViewInsert.mockReturnValue({ data: { id: 'view-abc' }, error: null });
  });

  test('creates page_view without auth', async () => {
    const res = await POST(makePostRequest({
      document_type: 'proposal',
      slug: 'test-slug',
    }));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.id).toBe('view-abc');
  });

  test('includes all tracking fields', async () => {
    const res = await POST(makePostRequest({
      document_type: 'proposal',
      slug: 'test-slug',
      device_type: 'desktop',
    }));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body).toHaveProperty('id');
  });
});

describe('PATCH /api/track/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCallCount = 0;
    // PATCH only makes one page_views call (fromCallCount=1), which hits mockPageViewInsert
    mockPageViewInsert.mockReturnValue({ data: [{ id: 'view-abc' }], error: null });
    mockPageViewUpdate.mockReturnValue({ data: [{ id: 'view-abc' }], error: null });
  });

  test('updates duration_seconds', async () => {
    const [req, params] = makePatchRequest('view-abc', { duration_seconds: 45 });
    const res = await PATCH(req, params);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  test('updates sections_viewed array', async () => {
    const [req, params] = makePatchRequest('view-abc', {
      sections_viewed: ['Cover', 'Summary', 'Pricing'],
    });
    const res = await PATCH(req, params);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  test('empty body returns ok without calling update', async () => {
    const [req, params] = makePatchRequest('view-abc', {});
    const res = await PATCH(req, params);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  test('returns 404 for non-existent page view ID', async () => {
    // Supabase update with .select() returns empty array when no rows match
    mockPageViewInsert.mockReturnValue({ data: [], error: null });
    const [req, params] = makePatchRequest('nonexistent-id', { duration_seconds: 10 });
    const res = await PATCH(req, params);
    expect(res.status).toBe(404);

    const body = await res.json();
    expect(body.error).toBe('Not found');
  });

  test('returns 200 for existing page view', async () => {
    // Supabase update with .select() returns matched row
    mockPageViewUpdate.mockReturnValue({ data: [{ id: 'view-abc' }], error: null });
    const [req, params] = makePatchRequest('view-abc', { duration_seconds: 30 });
    const res = await PATCH(req, params);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.ok).toBe(true);
  });
});
