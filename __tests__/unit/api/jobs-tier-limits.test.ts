/**
 * MEDIUM-3: Jobs POST Tier Limits
 *
 * Verifies that POST /api/jobs enforces tier limits via checkLimit().
 * When the org has hit their limit, returns 403 with limit_reached error.
 * When under limit, job is created normally.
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

// ── Mock checkLimit ──────────────────────────────────────────────────
const mockCheckLimit = vi.fn();
vi.mock('@/lib/check-limit', () => ({
  checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
}));

// ── Mock parseJsonBody ──────────────────────────────────────────────
vi.mock('@/lib/api-helpers', () => ({
  parseJsonBody: vi.fn(async (req: NextRequest) => req.json()),
}));

// ── Mock Supabase ────────────────────────────────────────────────────
const mockInsertResult = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: (table: string) => {
      if (table === 'organizations') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { ai_enabled: true }, error: null }),
            }),
          }),
        };
      }
      if (table === 'system_settings') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
        };
      }
      // jobs table
      return {
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockImplementation(() => mockInsertResult()),
          }),
        }),
      };
    },
  })),
}));

import { POST } from '@/app/api/jobs/route';

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/jobs', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('POST /api/jobs — tier limit enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
  });

  test('returns 403 with limit_reached when org exceeds tier limit', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: false, current: 10, max: 10 });

    const res = await POST(makeRequest({
      job_type: 'generate_proposal',
      payload: { notes: 'Build me a website' },
    }));

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe('limit_reached');
    expect(body.limit).toBe('ai_proposals');
    expect(body.current).toBe(10);
    expect(body.max).toBe(10);
    expect(body.upgrade_url).toBe('/pricing');
  });

  test('creates job when under tier limit', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: true, current: 3, max: 10 });
    mockInsertResult.mockResolvedValue({
      data: { id: 'job-new', status: 'queued' },
      error: null,
    });

    const res = await POST(makeRequest({
      job_type: 'generate_proposal',
      payload: { notes: 'Build me a website' },
    }));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe('job-new');
    expect(body.status).toBe('queued');
  });

  test('calls checkLimit with correct orgId and resource type', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: true, current: 0, max: 10 });
    mockInsertResult.mockResolvedValue({
      data: { id: 'job-new', status: 'queued' },
      error: null,
    });

    await POST(makeRequest({
      job_type: 'generate_proposal',
      payload: { notes: 'test' },
    }));

    expect(mockCheckLimit).toHaveBeenCalledWith('org-456', 'ai_proposals');
  });

  test('returns 400 for invalid job_type', async () => {
    const res = await POST(makeRequest({
      job_type: 'steal_data',
      payload: {},
    }));

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Invalid job_type');
  });

  test('returns 400 when generate_proposal is missing notes', async () => {
    const res = await POST(makeRequest({
      job_type: 'generate_proposal',
      payload: {},
    }));

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Missing notes');
  });
});
