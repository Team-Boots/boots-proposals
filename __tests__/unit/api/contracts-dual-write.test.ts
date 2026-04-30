/**
 * Tests dual-write of typed columns alongside legacy text columns on the
 * /api/contracts POST and /api/contracts/[id] PUT handlers (Issue #237 Phase 6).
 *
 * The API handler is responsible for parsing client-supplied text inputs
 * (effective_date, signed_date, total_value) into the typed counterparts
 * (effective_on, signed_on, total_value_amount). Clients never set the typed
 * columns directly — that's enforced by the MUTABLE_FIELDS allowlist on PUT.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireSession = vi.fn().mockResolvedValue({
  userId: 'u1',
  orgId: 'org-A',
  role: 'owner',
});

vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

vi.mock('@/lib/check-limit', () => ({
  checkLimit: vi.fn().mockResolvedValue({ allowed: true, current: 0, max: 100 }),
}));

vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api-error', () => ({
  safeError: () => 'An unexpected error occurred',
}));

const insertMock = vi.fn();
const updateMock = vi.fn();

const insertChain = {
  insert: (...args: unknown[]) => {
    insertMock(...args);
    return insertChain;
  },
  select: () => insertChain,
  single: () => Promise.resolve({ data: { id: 'c1' }, error: null }),
};

const updateChain = {
  update: (...args: unknown[]) => {
    updateMock(...args);
    return updateChain;
  },
  eq: () => updateChain,
  select: () => updateChain,
  single: () => Promise.resolve({ data: { id: 'c1' }, error: null }),
};

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: () => ({
      ...insertChain,
      ...updateChain,
    }),
  })),
}));

import { POST } from '@/app/api/contracts/route';
import { PUT } from '@/app/api/contracts/[id]/route';

function jsonRequest(url: string, body: unknown, method = 'POST'): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  insertMock.mockClear();
  updateMock.mockClear();
});

describe('POST /api/contracts dual-write', () => {
  it('writes total_value_amount alongside total_value when parseable', async () => {
    await POST(jsonRequest('http://localhost/api/contracts', {
      title: 'Test',
      total_value: '$10,500',
    }));
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        total_value: '$10,500',
        total_value_amount: 10500,
      }),
    );
  });

  it('writes total_value_amount=null when total_value is unparseable', async () => {
    await POST(jsonRequest('http://localhost/api/contracts', {
      title: 'Test',
      total_value: 'TBD',
    }));
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        total_value: 'TBD',
        total_value_amount: null,
      }),
    );
  });

  it('writes effective_on alongside effective_date when ISO', async () => {
    await POST(jsonRequest('http://localhost/api/contracts', {
      title: 'Test',
      effective_date: '2026-05-01',
    }));
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        effective_date: '2026-05-01',
        effective_on: '2026-05-01',
      }),
    );
  });

  it('writes effective_on from default ISO when client omits effective_date', async () => {
    await POST(jsonRequest('http://localhost/api/contracts', { title: 'Test' }));
    const call = insertMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(call.effective_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(call.effective_on).toBe(call.effective_date);
  });

  it('writes signed_on alongside signed_date when ISO; null otherwise', async () => {
    await POST(jsonRequest('http://localhost/api/contracts', {
      title: 'Test',
      signed_date: '2026-05-15',
    }));
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        signed_date: '2026-05-15',
        signed_on: '2026-05-15',
      }),
    );

    insertMock.mockClear();
    await POST(jsonRequest('http://localhost/api/contracts', { title: 'Test' }));
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        signed_date: null,
        signed_on: null,
      }),
    );
  });
});

describe('PUT /api/contracts/[id] dual-write', () => {
  const params = { params: Promise.resolve({ id: 'c1' }) };

  it('derives typed columns when text fields are in the body', async () => {
    await PUT(
      jsonRequest('http://localhost/api/contracts/c1', {
        effective_date: '2026-06-01',
        signed_date: '2026-06-15',
        total_value: '$25,000',
      }, 'PUT'),
      params,
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        effective_date: '2026-06-01',
        effective_on: '2026-06-01',
        signed_date: '2026-06-15',
        signed_on: '2026-06-15',
        total_value: '$25,000',
        total_value_amount: 25000,
      }),
    );
  });

  it('does not set typed columns when text fields are absent from body', async () => {
    await PUT(
      jsonRequest('http://localhost/api/contracts/c1', { title: 'Renamed' }, 'PUT'),
      params,
    );
    const call = updateMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(call.title).toBe('Renamed');
    expect(call).not.toHaveProperty('effective_on');
    expect(call).not.toHaveProperty('signed_on');
    expect(call).not.toHaveProperty('total_value_amount');
  });

  it('writes total_value_amount=null when text is unparseable', async () => {
    await PUT(
      jsonRequest('http://localhost/api/contracts/c1', { total_value: 'TBD' }, 'PUT'),
      params,
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        total_value: 'TBD',
        total_value_amount: null,
      }),
    );
  });

  it('rejects client attempts to write typed columns directly', async () => {
    await PUT(
      jsonRequest('http://localhost/api/contracts/c1', {
        total_value: '$10,000',
        total_value_amount: 999_999_999,
      }, 'PUT'),
      params,
    );
    // Server-derived value wins; client-supplied amount is ignored.
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        total_value: '$10,000',
        total_value_amount: 10000,
      }),
    );
  });
});
