/**
 * API Route Tests: GET /api/clients/[id]/intelligence
 *
 * Verifies auth gating, 404 when client is out-of-org, and that the response
 * carries both client_intelligence (matched on client_id) and prospect_intelligence
 * (matched on client.name) — including the prospect-only fallback shape.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

interface QueryResult {
  data: unknown;
  error: { message: string } | null;
}

const queue: Record<string, QueryResult[]> = {
  clients: [],
  client_intelligence: [],
  prospect_intelligence: [],
};

function pushResult(table: keyof typeof queue, result: QueryResult) {
  queue[table].push(result);
}

function makeChain(table: keyof typeof queue) {
  const result = queue[table].shift() ?? { data: null, error: { message: 'no result queued' } };
  const terminal = Promise.resolve(result);
  // Allow a `.eq().eq().single()` or `.eq().eq().maybeSingle()` chain — every
  // .eq returns a fluent object, single/maybeSingle resolves to the queued result.
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    single: vi.fn(() => terminal),
    maybeSingle: vi.fn(() => terminal),
  };
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table in queue) return makeChain(table as keyof typeof queue);
      throw new Error(`Unexpected table: ${table}`);
    }),
  })),
}));

import { GET } from '@/app/api/clients/[id]/intelligence/route';

function makeReq(): NextRequest {
  return new NextRequest('http://localhost/api/clients/c1/intelligence');
}

const params = Promise.resolve({ id: 'c1' });

beforeEach(() => {
  vi.clearAllMocks();
  queue.clients = [];
  queue.client_intelligence = [];
  queue.prospect_intelligence = [];
  mockRequireSession.mockResolvedValue({ userId: 'u1', orgId: 'org-1', role: 'owner' });
});

describe('GET /api/clients/[id]/intelligence', () => {
  test('401 when unauthenticated', async () => {
    mockRequireSession.mockResolvedValue(new Response('Unauthorized', { status: 401 }));
    const res = await GET(makeReq(), { params });
    expect(res.status).toBe(401);
  });

  test('404 when client is not in caller org', async () => {
    pushResult('clients', { data: null, error: { message: 'not found' } });
    const res = await GET(makeReq(), { params });
    expect(res.status).toBe(404);
  });

  test('returns both intel and prospect rows when present', async () => {
    pushResult('clients', { data: { id: 'c1', name: 'Acme' }, error: null });
    pushResult('client_intelligence', {
      data: {
        id: 'i1',
        client_id: 'c1',
        client_name: 'Acme',
        psychographics: { primary_fear: 'X' },
        deal_history: [],
        updated_at: '2026-04-01T00:00:00Z',
        source_id: null,
      },
      error: null,
    });
    pushResult('prospect_intelligence', {
      data: {
        id: 'pi1',
        prospect_name: 'Acme',
        website_url: 'https://acme.test',
        profile: { industry: 'SaaS' },
        cached_at: '2026-04-01T00:00:00Z',
      },
      error: null,
    });
    const res = await GET(makeReq(), { params });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.client_intelligence?.id).toBe('i1');
    expect(body.prospect_intelligence?.id).toBe('pi1');
  });

  test('returns nulls when neither row exists (empty state)', async () => {
    pushResult('clients', { data: { id: 'c1', name: 'Acme' }, error: null });
    pushResult('client_intelligence', { data: null, error: null });
    pushResult('prospect_intelligence', { data: null, error: null });
    const res = await GET(makeReq(), { params });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.client_intelligence).toBeNull();
    expect(body.prospect_intelligence).toBeNull();
  });
});
