/**
 * API Route Tests: GET /api/jobs/[id]
 *
 * Tests the job polling endpoint used by the frontend.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock auth
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Mock Supabase
const mockJobSelect = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'jobs') return createChain(mockJobSelect());
      return createChain({ data: null, error: null });
    }),
  })),
}));

import { GET } from '@/app/api/jobs/[id]/route';

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makeRequest(): NextRequest {
  return new NextRequest('http://localhost:3000/api/jobs/job-123');
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('GET /api/jobs/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }));
    const res = await GET(makeRequest(), makeParams('job-123'));
    expect(res.status).toBe(401);
  });

  test('returns 404 when job is not found', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({ data: null, error: { message: 'Not found' } });
    const res = await GET(makeRequest(), makeParams('nonexistent'));
    expect(res.status).toBe(404);
  });

  test('returns queued job status', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: { id: 'job-123', status: 'queued', result: null, error: null },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('queued');
    expect(body.result).toBeNull();
  });

  test('returns completed job with result', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: {
        id: 'job-123',
        status: 'completed',
        result: { project_name: 'My Project' },
        error: null,
      },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('completed');
    expect(body.result.project_name).toBe('My Project');
  });

  test('returns failed job with error', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: {
        id: 'job-123',
        status: 'failed',
        result: null,
        error: 'Claude API timeout',
      },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('failed');
    expect(body.error).toBe('Claude API timeout');
  });

  test('failed job response includes error_code field', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: {
        id: 'job-123',
        status: 'failed',
        result: null,
        error: 'AI service is busy',
        error_code: 'rate_limit',
        retry_count: 0,
      },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    const body = await res.json();
    expect(body.error_code).toBe('rate_limit');
  });

  test('completed job response includes null error_code', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: {
        id: 'job-123',
        status: 'completed',
        result: { project_name: 'Done' },
        error: null,
        error_code: null,
        retry_count: 0,
      },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    const body = await res.json();
    expect(body.error_code).toBeNull();
  });

  test('retried job shows retry_count in status check', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: {
        id: 'job-123',
        status: 'queued',
        result: null,
        error: null,
        error_code: null,
        retry_count: 1,
      },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    const body = await res.json();
    expect(body.retry_count).toBe(1);
  });
});

// ── Frontend polling utility ─────────────────────────────────────────
import { pollJobUntilDone } from '@/lib/jobs';

describe('pollJobUntilDone()', () => {
  test('returns errorCode from failed job', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        status: 'failed',
        error: 'AI service is busy',
        error_code: 'rate_limit',
      }),
    });
    global.fetch = mockFetch;

    const result = await pollJobUntilDone('job-123');
    expect(result.error).toBe('AI service is busy');
    expect(result.errorCode).toBe('rate_limit');
  });
});
