/**
 * API Route Tests: PATCH /api/proposals/[id]/outcome
 *
 * Marks a proposal as won, lost, or pending.
 * Also updates the matching deal_history entry in client_intelligence.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock Supabase ─────────────────────────────────────────────────────
const mockSelectSingle = vi.fn();
const mockUpdate = vi.fn();
const mockRpc = vi.fn();

const mockFrom = vi.fn(() => ({
  select: vi.fn(() => ({
    eq: vi.fn(() => ({
      eq: vi.fn(() => ({
        single: mockSelectSingle,
      })),
    })),
  })),
  update: vi.fn(() => ({
    eq: vi.fn(() => ({
      eq: vi.fn(() => mockUpdate()),
    })),
  })),
}));

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: mockFrom,
  })),
  supabaseAdmin: vi.fn(() => ({
    rpc: mockRpc,
  })),
}));

import { PATCH } from '@/app/api/proposals/[id]/outcome/route';

const makeRequest = (body: unknown) =>
  new NextRequest('http://localhost/api/proposals/test-id/outcome', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const mockParams = Promise.resolve({ id: 'proposal-123' });

describe('PATCH /api/proposals/[id]/outcome', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({
      userId: 'user-1',
      orgId: 'org-1',
      role: 'owner',
    });
    mockSelectSingle.mockResolvedValue({
      data: { id: 'proposal-123', org_id: 'org-1', client_name: 'TechFlow' },
      error: null,
    });
    mockUpdate.mockResolvedValue({ error: null });
    mockRpc.mockResolvedValue({ error: null });
  });

  test('sets outcome = won successfully', async () => {
    const res = await PATCH(makeRequest({ outcome: 'won' }), { params: mockParams });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.outcome).toBe('won');
  });

  test('sets outcome = lost successfully', async () => {
    const res = await PATCH(makeRequest({ outcome: 'lost' }), { params: mockParams });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.outcome).toBe('lost');
  });

  test('rejects invalid outcome value', async () => {
    const res = await PATCH(makeRequest({ outcome: 'cancelled' }), { params: mockParams });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/invalid outcome/i);
  });

  test('calls rpc to update deal_history in client_intelligence', async () => {
    await PATCH(makeRequest({ outcome: 'won' }), { params: mockParams });

    expect(mockRpc).toHaveBeenCalledWith('update_deal_outcome', {
      p_org_id: 'org-1',
      p_proposal_id: 'proposal-123',
      p_outcome: 'won',
    });
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(new Response(null, { status: 401 }));

    const res = await PATCH(makeRequest({ outcome: 'won' }), { params: mockParams });
    expect(res.status).toBe(401);
  });

  test('returns 404 when proposal belongs to another org', async () => {
    mockSelectSingle.mockResolvedValue({
      data: null,
      error: { message: 'No rows found' },
    });

    const res = await PATCH(makeRequest({ outcome: 'won' }), { params: mockParams });
    expect(res.status).toBe(404);
  });
});
