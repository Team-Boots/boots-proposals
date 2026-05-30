/**
 * Tests dual-write of proposal_date alongside the legacy date column on
 * /api/proposals POST and the proposal→contract conversion handler
 * (Issue #237 Phase 6).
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
let nextSelectResult: { data: unknown; error: unknown } = {
  data: { id: 'p1' },
  error: null,
};

const chain = {
  insert: (...args: unknown[]) => {
    insertMock(...args);
    return chain;
  },
  select: () => chain,
  eq: () => chain,
  single: () => Promise.resolve(nextSelectResult),
};

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: () => chain,
  })),
}));

import { POST as createProposal } from '@/app/api/proposals/route';
import { POST as convertProposal } from '@/app/api/proposals/[id]/convert/route';

function jsonRequest(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  insertMock.mockClear();
  nextSelectResult = { data: { id: 'p1' }, error: null };
});

describe('POST /api/proposals dual-write', () => {
  it('writes proposal_date as ISO alongside the legacy "Month YYYY" date string', async () => {
    await createProposal(jsonRequest('http://localhost/api/proposals', {
      project_name: 'Test',
    }));
    const row = insertMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(row.date).toMatch(/^[A-Z][a-z]+ \d{4}$/);
    expect(row.proposal_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('honors a client-supplied ISO proposal_date', async () => {
    await createProposal(jsonRequest('http://localhost/api/proposals', {
      project_name: 'Test',
      proposal_date: '2026-05-15',
    }));
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({ proposal_date: '2026-05-15' }),
    );
  });

  it('falls back to today when client supplies a non-ISO proposal_date', async () => {
    await createProposal(jsonRequest('http://localhost/api/proposals', {
      project_name: 'Test',
      proposal_date: 'next Tuesday',
    }));
    const row = insertMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(row.proposal_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row.proposal_date).not.toBe('next Tuesday');
  });
});

describe('POST /api/proposals/[id]/convert dual-write', () => {
  const params = { params: Promise.resolve({ id: 'p1' }) };

  it('writes effective_on and total_value_amount on the new contract', async () => {
    nextSelectResult = {
      data: {
        id: 'p1',
        org_id: 'org-A',
        project_name: 'Test',
        client_name: 'Client',
        prepared_for: '',
        client_id: null,
        features: { intro: '', items: [] },
        timeline: [],
        pricing: { total_amount: '$45,000' },
      },
      error: null,
    };

    await convertProposal(new NextRequest('http://localhost/api/proposals/p1/convert', { method: 'POST' }), params);

    const contractInsert = insertMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(contractInsert.total_value).toBe('$45,000');
    expect(contractInsert.total_value_amount).toBe(45000);
    expect(contractInsert.effective_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(contractInsert.effective_on).toBe(contractInsert.effective_date);
    expect(contractInsert.signed_date).toBe(null);
    expect(contractInsert.signed_on).toBe(null);
  });

  it('writes total_value_amount=null when proposal pricing is missing', async () => {
    nextSelectResult = {
      data: {
        id: 'p1',
        org_id: 'org-A',
        project_name: 'Test',
        client_name: 'Client',
        prepared_for: '',
        client_id: null,
        features: { intro: '', items: [] },
        timeline: [],
        pricing: null,
      },
      error: null,
    };

    await convertProposal(new NextRequest('http://localhost/api/proposals/p1/convert', { method: 'POST' }), params);
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        total_value: '',
        total_value_amount: null,
      }),
    );
  });
});
