/**
 * Tests for /api/client-quotes (collection: GET, POST)
 *
 * Covers:
 * - 401 when unauthenticated
 * - 400 when client_id query param missing on GET
 * - 403 when caller is a viewer (write gate via requireRole)
 * - 400 on invalid status / quote_type
 * - 400 when status='accepted' without signature_path
 * - 404 when client_id belongs to a different org
 * - 201 happy path with org_id pinned to ctx.orgId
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

const fromHandlers: Record<string, unknown> = {};
const mockFrom = vi.fn((table: string) => fromHandlers[table]);

function clientLookupChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.maybeSingle = vi.fn().mockResolvedValue(result);
  return chain;
}

function listChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockResolvedValue(result);
  return chain;
}

function insertChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.insert = vi.fn().mockReturnValue(chain);
  chain.select = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(result);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({ from: mockFrom })),
}));

import { GET, POST } from '@/app/api/client-quotes/route';

const session = { userId: 'u1', orgId: 'org-A', role: 'member' };

function jsonRequest(url: string, body?: unknown, method = 'POST'): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of Object.keys(fromHandlers)) delete fromHandlers[key];
});

describe('GET /api/client-quotes', () => {
  test('401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 })
    );
    const res = await GET(new NextRequest('http://localhost/api/client-quotes?client_id=c1'));
    expect(res.status).toBe(401);
  });

  test('400 when client_id missing', async () => {
    mockRequireSession.mockResolvedValue(session);
    const res = await GET(new NextRequest('http://localhost/api/client-quotes'));
    expect(res.status).toBe(400);
  });

  test('200 returns rows scoped to org_id and client_id', async () => {
    mockRequireSession.mockResolvedValue(session);
    const chain = listChain({ data: [{ id: 'q1' }], error: null });
    fromHandlers['client_quotes'] = chain;

    const res = await GET(new NextRequest('http://localhost/api/client-quotes?client_id=c1'));
    expect(res.status).toBe(200);
    expect(chain.eq).toHaveBeenCalledWith('org_id', 'org-A');
    expect(chain.eq).toHaveBeenCalledWith('client_id', 'c1');
  });
});

describe('POST /api/client-quotes', () => {
  test('403 when role is viewer (writes gated)', async () => {
    mockRequireRole.mockResolvedValue(
      Response.json({ error: 'Forbidden' }, { status: 403 })
    );
    const res = await POST(jsonRequest('http://localhost/api/client-quotes', { client_id: 'c1' }));
    expect(res.status).toBe(403);
  });

  test('400 when client_id missing', async () => {
    mockRequireRole.mockResolvedValue(session);
    const res = await POST(jsonRequest('http://localhost/api/client-quotes', {}));
    expect(res.status).toBe(400);
  });

  test('400 when status invalid', async () => {
    mockRequireRole.mockResolvedValue(session);
    const res = await POST(
      jsonRequest('http://localhost/api/client-quotes', { client_id: 'c1', status: 'maybe' })
    );
    expect(res.status).toBe(400);
  });

  test("400 when quote_type invalid", async () => {
    mockRequireRole.mockResolvedValue(session);
    const res = await POST(
      jsonRequest('http://localhost/api/client-quotes', {
        client_id: 'c1',
        quote_type: 'SOW',
      })
    );
    expect(res.status).toBe(400);
  });

  test("400 when status='accepted' without signature_path", async () => {
    mockRequireRole.mockResolvedValue(session);
    const res = await POST(
      jsonRequest('http://localhost/api/client-quotes', {
        client_id: 'c1',
        status: 'accepted',
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/signature_path/);
  });

  test('404 when client_id belongs to another org', async () => {
    mockRequireRole.mockResolvedValue(session);
    fromHandlers['clients'] = clientLookupChain({ data: null, error: null });

    const res = await POST(
      jsonRequest('http://localhost/api/client-quotes', { client_id: 'c-other-org' })
    );
    expect(res.status).toBe(404);
  });

  test('201 happy path inserts with org_id pinned to session', async () => {
    mockRequireRole.mockResolvedValue(session);
    fromHandlers['clients'] = clientLookupChain({ data: { id: 'c1' }, error: null });
    const insert = insertChain({ data: { id: 'q-new', org_id: 'org-A' }, error: null });
    fromHandlers['client_quotes'] = insert;

    const res = await POST(
      jsonRequest('http://localhost/api/client-quotes', { client_id: 'c1', service: 'Lawn' })
    );
    expect(res.status).toBe(201);
    expect(insert.insert).toHaveBeenCalledWith(
      expect.objectContaining({ org_id: 'org-A', client_id: 'c1', service: 'Lawn' })
    );
  });
});
