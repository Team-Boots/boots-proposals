/**
 * API Route Tests: POST /api/jobs/[id]/cancel
 *
 * Tests the cancel endpoint for job lifecycle management.
 * Covers: auth, status validation, RLS scoping, happy paths.
 *
 * Bug ref: CRS-2 — Brain runs 7+ min with no cancel button
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock auth
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Mock Supabase
const mockSelectResult = vi.fn();
const mockUpdateResult = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  chain.update = vi.fn().mockReturnValue(chain);
  return chain;
}

let _lastFromTable = '';
vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      _lastFromTable = table;
      if (table === 'jobs') {
        const selectResult = mockSelectResult();
        const updateResult = mockUpdateResult();
        const chain: Record<string, ReturnType<typeof vi.fn>> = {};

        // For .select().eq().eq().single() — the fetch path
        chain.select = vi.fn().mockReturnValue(chain);
        chain.eq = vi.fn().mockReturnValue(chain);
        chain.single = vi.fn().mockResolvedValue(selectResult);

        // For .update().eq().eq() — the update path
        chain.update = vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue(updateResult),
          }),
        });

        return chain;
      }
      return createChain({ data: null, error: null });
    }),
  })),
}));

import { POST } from '@/app/api/jobs/[id]/cancel/route';

function makeRequest(jobId: string): [NextRequest, { params: Promise<{ id: string }> }] {
  const req = new NextRequest(`http://localhost:3000/api/jobs/${jobId}/cancel`, {
    method: 'POST',
  });
  return [req, { params: Promise.resolve({ id: jobId }) }];
}

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

describe('POST /api/jobs/[id]/cancel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
    mockUpdateResult.mockReturnValue({ error: null });
  });

  // TC-CAN-01: Cancel a queued job returns 200
  test('cancels a queued job successfully', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'job-1', status: 'queued' },
      error: null,
    });

    const [req, ctx] = makeRequest('job-1');
    const res = await POST(req, ctx);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe('job-1');
    expect(body.status).toBe('cancelled');
  });

  // TC-CAN-02: Cancel a running job returns 200
  test('cancels a running job successfully', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'job-2', status: 'running' },
      error: null,
    });

    const [req, ctx] = makeRequest('job-2');
    const res = await POST(req, ctx);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('cancelled');
  });

  // TC-CAN-03: Cancel a completed job returns 400
  test('rejects cancelling a completed job', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'job-3', status: 'completed' },
      error: null,
    });

    const [req, ctx] = makeRequest('job-3');
    const res = await POST(req, ctx);

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/cannot cancel/i);
  });

  // TC-CAN-04: Cancel without auth returns 401
  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );

    const [req, ctx] = makeRequest('job-4');
    const res = await POST(req, ctx);

    expect(res.status).toBe(401);
  });

  // TC-CAN-05: Cancel job from different org returns 404 (RLS)
  test('returns 404 when job belongs to different org', async () => {
    mockSelectResult.mockReturnValue({
      data: null,
      error: { message: 'No rows found', code: 'PGRST116' },
    });

    const [req, ctx] = makeRequest('job-other-org');
    const res = await POST(req, ctx);

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toMatch(/not found/i);
  });

  // Additional edge case: cancelled job cannot be cancelled again
  test('rejects cancelling an already-cancelled job', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'job-5', status: 'cancelled' },
      error: null,
    });

    const [req, ctx] = makeRequest('job-5');
    const res = await POST(req, ctx);

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/cannot cancel/i);
  });

  // Additional edge case: failed job cannot be cancelled
  test('rejects cancelling a failed job', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'job-6', status: 'failed' },
      error: null,
    });

    const [req, ctx] = makeRequest('job-6');
    const res = await POST(req, ctx);

    expect(res.status).toBe(400);
  });

  // Database error during update
  test('returns 500 when update fails', async () => {
    mockSelectResult.mockReturnValue({
      data: { id: 'job-7', status: 'queued' },
      error: null,
    });
    mockUpdateResult.mockReturnValue({
      error: { message: 'Database error' },
    });

    const [req, ctx] = makeRequest('job-7');
    const res = await POST(req, ctx);

    expect(res.status).toBe(500);
  });
});
