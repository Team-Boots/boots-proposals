/**
 * Tests for the type/company additions to /api/clients and /api/clients/[id].
 *
 * Covers:
 * - POST rejects invalid `type`
 * - POST inserts default 'Residential' when type omitted
 * - PUT MUTABLE_FIELDS includes 'type' and 'company'
 * - PUT rejects invalid `type`
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api-error', () => ({
  safeError: () => 'An unexpected error occurred',
}));

vi.mock('@/lib/check-limit', () => ({
  checkLimit: vi.fn().mockResolvedValue({ allowed: true, current: 0, max: 100 }),
}));

const insertMock = vi.fn();
const updateMock = vi.fn();
const fromHandlers: Record<string, unknown> = {};

function insertChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.insert = insertMock.mockReturnValue(chain);
  chain.select = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(result);
  return chain;
}

function updateChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.update = updateMock.mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.select = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(result);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: (table: string) => fromHandlers[table],
  })),
}));

import { POST as ClientsPost } from '@/app/api/clients/route';
import { PUT as ClientsPut } from '@/app/api/clients/[id]/route';

const session = { userId: 'u1', orgId: 'org-A', role: 'member' };

function jsonRequest(url: string, body: unknown, method = 'POST'): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(fromHandlers)) delete fromHandlers[k];
});

describe('POST /api/clients (type/company)', () => {
  test('400 when type invalid', async () => {
    mockRequireSession.mockResolvedValue(session);
    const res = await ClientsPost(
      jsonRequest('http://localhost/api/clients', { name: 'X', type: 'Industrial' })
    );
    expect(res.status).toBe(400);
  });

  test('inserts with default type=Residential when omitted', async () => {
    mockRequireSession.mockResolvedValue(session);
    fromHandlers['clients'] = insertChain({ data: { id: 'c1' }, error: null });

    const res = await ClientsPost(
      jsonRequest('http://localhost/api/clients', { name: 'X', company: 'Acme' })
    );
    expect(res.status).toBe(201);
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'Residential', company: 'Acme', org_id: 'org-A' })
    );
  });

  test('inserts when type=Commercial', async () => {
    mockRequireSession.mockResolvedValue(session);
    fromHandlers['clients'] = insertChain({ data: { id: 'c1' }, error: null });

    await ClientsPost(
      jsonRequest('http://localhost/api/clients', { name: 'X', type: 'Commercial' })
    );
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'Commercial' })
    );
  });
});

describe('PUT /api/clients/[id] (type/company)', () => {
  test('400 when type invalid', async () => {
    mockRequireSession.mockResolvedValue(session);
    const res = await ClientsPut(
      jsonRequest('http://localhost/api/clients/c1', { type: 'Industrial' }, 'PUT'),
      makeParams('c1')
    );
    expect(res.status).toBe(400);
  });

  test('updates type and company when provided', async () => {
    mockRequireSession.mockResolvedValue(session);
    fromHandlers['clients'] = updateChain({ data: { id: 'c1' }, error: null });

    const res = await ClientsPut(
      jsonRequest(
        'http://localhost/api/clients/c1',
        { type: 'Commercial', company: 'Acme' },
        'PUT'
      ),
      makeParams('c1')
    );
    expect(res.status).toBe(200);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'Commercial', company: 'Acme' })
    );
  });
});
