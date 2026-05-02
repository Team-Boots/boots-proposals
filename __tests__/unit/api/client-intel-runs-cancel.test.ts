/**
 * API Route Tests: POST /api/client-intel/runs/[id]/cancel
 *
 * Covers: auth, RLS-by-org, terminal-status guard, happy path, audit-log call,
 * DB-failure path. Pattern follows __tests__/unit/api/job-cancel.test.ts.
 *
 * Why this matters: each in-flight client_intel_run can be burning Anthropic
 * spend. The cancel route is what bounds that blast radius.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

const mockWriteAuditLog = vi.fn();
vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: (...args: unknown[]) => mockWriteAuditLog(...args),
}));

const mockSelectResult = vi.fn();
const mockUpdateResult = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table !== 'client_intel_runs') {
        // No other tables touched by this route.
        return {};
      }
      const chain: Record<string, ReturnType<typeof vi.fn>> = {};

      // .select(...).eq().eq().single()
      chain.select = vi.fn().mockReturnValue(chain);
      chain.eq = vi.fn().mockReturnValue(chain);
      chain.single = vi.fn().mockResolvedValue(mockSelectResult());

      // .update(...).eq().eq()
      chain.update = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue(mockUpdateResult()),
        }),
      });

      return chain;
    }),
  })),
}));

import { POST } from '@/app/api/client-intel/runs/[id]/cancel/route';

function makeRequest(runId: string): [NextRequest, { params: Promise<{ id: string }> }] {
  const req = new NextRequest(`http://localhost:3000/api/client-intel/runs/${runId}/cancel`, {
    method: 'POST',
  });
  return [req, { params: Promise.resolve({ id: runId }) }];
}

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

describe('POST /api/client-intel/runs/[id]/cancel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
    mockUpdateResult.mockReturnValue({ error: null });
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    );
    const [req, ctx] = makeRequest('run-1');
    const res = await POST(req, ctx);
    expect(res.status).toBe(401);
    expect(mockWriteAuditLog).not.toHaveBeenCalled();
  });

  test('returns 404 when run belongs to a different org (RLS scoped)', async () => {
    mockSelectResult.mockReturnValue({
      data: null,
      error: { message: 'No rows found', code: 'PGRST116' },
    });
    const [req, ctx] = makeRequest('run-other-org');
    const res = await POST(req, ctx);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toMatch(/not found/i);
    expect(mockWriteAuditLog).not.toHaveBeenCalled();
  });

  test('rejects cancelling a complete run with 400', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'run-2', org_id: validSession.orgId, status: 'complete' },
      error: null,
    });
    const [req, ctx] = makeRequest('run-2');
    const res = await POST(req, ctx);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/cannot be cancelled/i);
    expect(mockWriteAuditLog).not.toHaveBeenCalled();
  });

  test('rejects cancelling a failed run with 400', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'run-3', org_id: validSession.orgId, status: 'failed' },
      error: null,
    });
    const [req, ctx] = makeRequest('run-3');
    const res = await POST(req, ctx);
    expect(res.status).toBe(400);
  });

  test('rejects cancelling an awaiting_review run with 400', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'run-4', org_id: validSession.orgId, status: 'awaiting_review' },
      error: null,
    });
    const [req, ctx] = makeRequest('run-4');
    const res = await POST(req, ctx);
    expect(res.status).toBe(400);
  });

  test('cancels an in-flight run and writes an audit log', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'run-5', org_id: validSession.orgId, status: 'extracting' },
      error: null,
    });
    const [req, ctx] = makeRequest('run-5');
    const res = await POST(req, ctx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ id: 'run-5', cancelled: true });
    expect(mockWriteAuditLog).toHaveBeenCalledTimes(1);
    const auditCall = mockWriteAuditLog.mock.calls[0][0];
    expect(auditCall.action).toBe('client_intel.run_cancelled');
    expect(auditCall.resourceType).toBe('client_intel_run');
    expect(auditCall.resourceId).toBe('run-5');
    expect(auditCall.metadata).toEqual({ previous_status: 'extracting' });
  });

  test('returns 500 when DB update fails', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'run-6', org_id: validSession.orgId, status: 'collecting' },
      error: null,
    });
    mockUpdateResult.mockReturnValue({ error: { message: 'DB exploded' } });
    const [req, ctx] = makeRequest('run-6');
    const res = await POST(req, ctx);
    expect(res.status).toBe(500);
  });
});
