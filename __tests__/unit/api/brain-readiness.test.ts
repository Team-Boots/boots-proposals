/**
 * API Route Tests: GET /api/brain/readiness
 *
 * Verifies readiness percentage calculation, breakdown shape, auth gating,
 * and the private Cache-Control header (tenancy guard).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock Supabase ─────────────────────────────────────────────────────
const mockEq = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: (...args: unknown[]) => mockEq(...args),
      })),
    })),
  })),
}));

import { GET } from '@/app/api/brain/readiness/route';

describe('GET /api/brain/readiness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({
      userId: 'user-1',
      orgId: 'org-1',
      role: 'owner',
    });
  });

  test('returns 0% with all-false breakdown when no rows', async () => {
    mockEq.mockResolvedValue({ data: [], error: null });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.pct).toBe(0);
    expect(body.breakdown).toEqual({
      service: false,
      pricing: false,
      voice: false,
      case_study: false,
      proposal_pattern: false,
      company_profile: false,
    });
  });

  test('returns 50% (3/6 types) and marks correct breakdown flags', async () => {
    mockEq.mockResolvedValue({
      data: [
        { content_type: 'service' },
        { content_type: 'pricing' },
        { content_type: 'voice' },
      ],
      error: null,
    });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.pct).toBe(50);
    expect(body.breakdown.service).toBe(true);
    expect(body.breakdown.pricing).toBe(true);
    expect(body.breakdown.voice).toBe(true);
    expect(body.breakdown.case_study).toBe(false);
    expect(body.breakdown.proposal_pattern).toBe(false);
    expect(body.breakdown.company_profile).toBe(false);
  });

  test('duplicate content_type rows count as one type (no inflated pct)', async () => {
    mockEq.mockResolvedValue({
      data: [
        { content_type: 'service' },
        { content_type: 'service' },
        { content_type: 'service' },
      ],
      error: null,
    });

    const res = await GET();
    const body = await res.json();

    // 1 distinct type out of 6 = 17%, NOT 50%
    expect(body.pct).toBe(17);
    expect(body.breakdown.service).toBe(true);
  });

  test('returns 100% when all 6 content_types present', async () => {
    mockEq.mockResolvedValue({
      data: [
        { content_type: 'service' },
        { content_type: 'pricing' },
        { content_type: 'voice' },
        { content_type: 'case_study' },
        { content_type: 'proposal_pattern' },
        { content_type: 'company_profile' },
      ],
      error: null,
    });

    const res = await GET();
    const body = await res.json();

    expect(body.pct).toBe(100);
    expect(Object.values(body.breakdown).every(Boolean)).toBe(true);
  });

  test('ignores unknown content_type rows (defensive)', async () => {
    mockEq.mockResolvedValue({
      data: [
        { content_type: 'service' },
        { content_type: 'not_a_real_type' },
      ],
      error: null,
    });

    const res = await GET();
    const body = await res.json();

    // Only 'service' counted
    expect(body.pct).toBe(17);
    expect(body.breakdown.service).toBe(true);
  });

  test('sets Cache-Control: private, max-age=60 (tenancy guard)', async () => {
    mockEq.mockResolvedValue({ data: [], error: null });

    const res = await GET();

    expect(res.headers.get('Cache-Control')).toBe('private, max-age=60');
  });

  test('returns 401 when unauthenticated', async () => {
    mockRequireSession.mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );

    const res = await GET();
    expect(res.status).toBe(401);
  });

  test('returns 500 with safe error message on Supabase failure', async () => {
    mockEq.mockResolvedValue({
      data: null,
      error: { message: 'connection refused' },
    });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error).toBe('Could not load Brain readiness');
    // Real error message must NOT leak to client
    expect(body.error).not.toContain('connection refused');
  });
});
