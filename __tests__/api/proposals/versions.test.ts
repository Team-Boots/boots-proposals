/**
 * API Route Tests: GET/POST /api/proposals/[id]/versions
 *
 * Mocks requireSession() and createSupabaseServer() to test
 * version listing and creation.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock Supabase (table-switching from()) ────────────────────────────
// We use a queue-based approach: push expected return values for each from() call
const fromResults: Array<{ table: string; value: unknown }> = [];

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.is = vi.fn().mockReturnValue(chain);
  chain.gte = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.range = vi.fn().mockImplementation(() => {
    // range is the terminal call for GET list queries
    return finalValue;
  });
  chain.limit = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockImplementation(() => finalValue);
  chain.insert = vi.fn().mockReturnValue(chain);
  chain.update = vi.fn().mockReturnValue(chain);
  return chain;
}

function pushResult(table: string, value: unknown) {
  fromResults.push({ table, value });
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((_table: string) => {
      const next = fromResults.shift();
      if (next) {
        return createChain(next.value);
      }
      return createChain({ data: null, error: null });
    }),
  })),
}));

import { GET, POST } from '@/app/api/proposals/[id]/versions/route';

// ── Helpers ────────────────────────────────────────────────────────────
function makeGetRequest(id: string, queryParams = ''): [NextRequest, { params: Promise<{ id: string }> }] {
  const req = new NextRequest(`http://localhost:3000/api/proposals/${id}/versions${queryParams}`);
  return [req, { params: Promise.resolve({ id }) }];
}

function makePostRequest(id: string, body: Record<string, unknown>): [NextRequest, { params: Promise<{ id: string }> }] {
  const req = new NextRequest(`http://localhost:3000/api/proposals/${id}/versions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return [req, { params: Promise.resolve({ id }) }];
}

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

// ── Tests ──────────────────────────────────────────────────────────────
describe('GET /api/proposals/[id]/versions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromResults.length = 0;
    mockRequireSession.mockResolvedValue(validSession);
  });

  test('returns paginated versions (DESC)', async () => {
    const versions = [
      { id: 'v-2', version_number: 2, save_type: 'manual', created_at: '2025-01-02' },
      { id: 'v-1', version_number: 1, save_type: 'auto', created_at: '2025-01-01' },
    ];
    // GET calls from('proposal_versions') once
    pushResult('proposal_versions', { data: versions, error: null, count: 2 });

    const [req, params] = makeGetRequest('prop-123');
    const res = await GET(req, params);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.versions).toHaveLength(2);
    expect(body.total).toBe(2);
    expect(body.versions[0].version_number).toBe(2);
  });

  test('returns empty array for no versions', async () => {
    pushResult('proposal_versions', { data: [], error: null, count: 0 });

    const [req, params] = makeGetRequest('prop-123');
    const res = await GET(req, params);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.versions).toEqual([]);
    expect(body.total).toBe(0);
  });

  test('returns 401 without session', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );

    const [req, params] = makeGetRequest('prop-123');
    const res = await GET(req, params);
    expect(res.status).toBe(401);
  });
});

describe('POST /api/proposals/[id]/versions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromResults.length = 0;
    mockRequireSession.mockResolvedValue(validSession);
  });

  test('creates version with incrementing number', async () => {
    // POST calls: 1) proposals.select (fetch), 2) proposal_versions.select (max), 3) proposal_versions.insert
    pushResult('proposals', {
      data: { id: 'prop-123', org_id: 'org-456', title: 'Test', data: {}, slug: 'test', created_at: '', updated_at: '', auto_saved_at: null },
      error: null,
    });
    pushResult('proposal_versions', {
      data: null,
      error: { code: 'PGRST116', message: 'No rows found' },
    });
    pushResult('proposal_versions', {
      data: { id: 'ver-new', version_number: 1, save_type: 'manual', created_at: '2025-01-01' },
      error: null,
    });

    const [req, params] = makePostRequest('prop-123', { save_type: 'manual' });
    const res = await POST(req, params);
    expect(res.status).toBe(201);

    const body = await res.json();
    expect(body).toHaveProperty('id');
    expect(body).toHaveProperty('version_number');
  });

  test('auto save_type updates auto_saved_at', async () => {
    // POST calls: 1) proposals.select, 2) proposal_versions.select (max), 3) proposal_versions.insert, 4) proposals.update
    pushResult('proposals', {
      data: { id: 'prop-123', org_id: 'org-456', title: 'Test', data: {}, slug: 'test', created_at: '', updated_at: '', auto_saved_at: null },
      error: null,
    });
    pushResult('proposal_versions', {
      data: null,
      error: { code: 'PGRST116', message: 'No rows found' },
    });
    pushResult('proposal_versions', {
      data: { id: 'ver-new', version_number: 1, save_type: 'auto', created_at: '2025-01-01' },
      error: null,
    });
    pushResult('proposals', { data: null, error: null }); // update auto_saved_at

    const [req, params] = makePostRequest('prop-123', { save_type: 'auto' });
    const res = await POST(req, params);
    expect(res.status).toBe(201);
  });

  test('returns 404 for missing proposal', async () => {
    pushResult('proposals', { data: null, error: { message: 'Not found' } });

    const [req, params] = makePostRequest('nonexistent', { save_type: 'manual' });
    const res = await POST(req, params);
    expect(res.status).toBe(404);
  });

  test('returns 401 without session', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );

    const [req, params] = makePostRequest('prop-123', { save_type: 'manual' });
    const res = await POST(req, params);
    expect(res.status).toBe(401);
  });
});
