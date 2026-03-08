/**
 * CRITICAL-1: IDOR Protection on /api/jobs/[id] and /api/jobs/[id]/cancel
 *
 * Verifies that job endpoints enforce org_id scoping via .eq('org_id', ctx.orgId)
 * so that users from one org cannot read or cancel jobs belonging to another org.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock safeError ───────────────────────────────────────────────────
vi.mock('@/lib/api-error', () => ({
  safeError: () => 'An unexpected error occurred',
}));

// ── Mock Supabase ────────────────────────────────────────────────────
const mockFromReturn: Record<string, unknown> = {};
const mockFrom = vi.fn(() => mockFromReturn);

function setupChain(resolvedValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.update = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(resolvedValue);
  Object.assign(mockFromReturn, chain);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: mockFrom,
  })),
}));

import { GET } from '@/app/api/jobs/[id]/route';
import { POST as CancelPOST } from '@/app/api/jobs/[id]/cancel/route';

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makeRequest(url = 'http://localhost:3000/api/jobs/job-123'): NextRequest {
  return new NextRequest(url, { method: 'GET' });
}

function makeCancelRequest(): NextRequest {
  return new NextRequest('http://localhost:3000/api/jobs/job-123/cancel', { method: 'POST' });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

// ── GET /api/jobs/[id] — IDOR tests ─────────────────────────────────
describe('GET /api/jobs/[id] — IDOR protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns 404 when job exists but belongs to different org (org_id mismatch)', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    // Supabase returns no data because .eq('org_id', ctx.orgId) filters it out
    const chain = setupChain({ data: null, error: { message: 'Not found' } });

    const res = await GET(makeRequest(), makeParams('job-from-other-org'));
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe('Job not found');

    // Verify the org_id filter was applied
    expect(chain.eq).toHaveBeenCalledWith('org_id', 'org-456');
  });

  test('returns job data when org_id matches', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    setupChain({
      data: { id: 'job-123', status: 'completed', result: { data: 'ok' }, error: null, error_code: null, retry_count: 0 },
      error: null,
    });

    const res = await GET(makeRequest(), makeParams('job-123'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe('job-123');
    expect(body.status).toBe('completed');
  });

  test('query chain applies both id and org_id filters', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    const chain = setupChain({ data: null, error: null });

    await GET(makeRequest(), makeParams('target-job'));

    // Should call .eq twice: once for 'id' and once for 'org_id'
    const eqCalls = chain.eq.mock.calls;
    expect(eqCalls).toEqual(
      expect.arrayContaining([
        ['id', 'target-job'],
        ['org_id', 'org-456'],
      ])
    );
  });
});

// ── POST /api/jobs/[id]/cancel — IDOR tests ─────────────────────────
describe('POST /api/jobs/[id]/cancel — IDOR protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns 404 when job belongs to different org', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    // First query (fetch job) returns nothing because org filter excludes it
    setupChain({ data: null, error: { message: 'Not found' } });

    const res = await CancelPOST(makeCancelRequest(), makeParams('other-org-job'));
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe('Job not found');
  });

  test('returns 400 when job status is not cancellable', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    setupChain({ data: { id: 'job-123', status: 'completed' }, error: null });

    const res = await CancelPOST(makeCancelRequest(), makeParams('job-123'));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Cannot cancel');
  });

  test('successfully cancels a queued job within own org', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    // The cancel route makes two queries: first select, then update
    // We need both to succeed. The chain mock returns the same object for both calls.
    const chain = setupChain({ data: { id: 'job-123', status: 'queued' }, error: null });
    // Override update to also return the chain (for the second .eq call)
    chain.update = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    });
    Object.assign(mockFromReturn, chain);

    const res = await CancelPOST(makeCancelRequest(), makeParams('job-123'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('cancelled');
  });

  test('cancel applies org_id filter on the fetch query', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    const chain = setupChain({ data: null, error: { message: 'Not found' } });

    await CancelPOST(makeCancelRequest(), makeParams('job-123'));

    const eqCalls = chain.eq.mock.calls;
    expect(eqCalls).toEqual(
      expect.arrayContaining([
        ['org_id', 'org-456'],
      ])
    );
  });
});
