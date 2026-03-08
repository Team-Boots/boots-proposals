/**
 * API Route Tests: GET /api/public/signup-count
 *
 * Tests the public signup count endpoint used by the landing page
 * to show "X of Y spots claimed" during pilot launch.
 *
 * After the Pilot Control Center feature:
 * - Count should EXCLUDE orgs where is_test = true
 * - Limit should come from system_settings.launch_limit, NOT hard-coded
 * - Response shape: { count, limit, remaining, soldOut }
 *
 * These tests define the spec — they will fail until the route is updated.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// ── Mock supabaseAdmin ────────────────────────────────────────────────
const mockOrgCountResult = vi.fn();
const mockSettingsResult = vi.fn();

// Track which table + filters are used so we can assert correct query shape
const fromCalls: { table: string; eqCalls: Array<[string, unknown]> }[] = [];

function createChain(finalValue: unknown) {
  const callRecord: { eqCalls: Array<[string, unknown]> } = { eqCalls: [] };
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockImplementation((col: string, val: unknown) => {
    callRecord.eqCalls.push([col, val]);
    return chain;
  });
  chain.single = vi.fn().mockImplementation(() => Promise.resolve(finalValue));
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) =>
    Promise.resolve(resolve(finalValue))
  );
  return { chain, callRecord };
}

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === 'organizations') {
        const { chain, callRecord } = createChain(mockOrgCountResult());
        fromCalls.push({ table, ...callRecord });
        return chain;
      }
      if (table === 'system_settings') {
        const { chain, callRecord } = createChain(mockSettingsResult());
        fromCalls.push({ table, ...callRecord });
        return chain;
      }
      const { chain } = createChain({ data: null, error: null });
      return chain;
    }),
  })),
}));

import { GET } from '@/app/api/public/signup-count/route';

// ── Tests ─────────────────────────────────────────────────────────────
describe('GET /api/public/signup-count', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCalls.length = 0;

    // Default: 3 real orgs, limit 50 from system_settings
    mockOrgCountResult.mockReturnValue({ count: 3, error: null });
    mockSettingsResult.mockReturnValue({
      data: { key: 'launch_limit', value: { limit: 50 } },
      error: null,
    });
  });

  test('returns valid JSON with count, limit, remaining, soldOut fields', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toHaveProperty('count');
    expect(body).toHaveProperty('limit');
    expect(body).toHaveProperty('remaining');
    expect(body).toHaveProperty('soldOut');

    expect(typeof body.count).toBe('number');
    expect(typeof body.limit).toBe('number');
    expect(typeof body.remaining).toBe('number');
    expect(typeof body.soldOut).toBe('boolean');
  });

  test('returns count excluding orgs where is_test = true', async () => {
    // The query should filter with .eq('is_test', false) so test orgs are excluded
    mockOrgCountResult.mockReturnValue({ count: 7, error: null });
    mockSettingsResult.mockReturnValue({
      data: { key: 'launch_limit', value: { limit: 50 } },
      error: null,
    });

    const res = await GET();
    const body = await res.json();
    expect(body.count).toBe(7);

    // Verify the organizations query included the is_test filter
    const orgQuery = fromCalls.find((c) => c.table === 'organizations');
    expect(orgQuery).toBeDefined();
    expect(orgQuery!.eqCalls).toContainEqual(['is_test', false]);
  });

  test('returns limit from system_settings (not hard-coded)', async () => {
    mockSettingsResult.mockReturnValue({
      data: { key: 'launch_limit', value: { limit: 75 } },
      error: null,
    });
    mockOrgCountResult.mockReturnValue({ count: 10, error: null });

    const res = await GET();
    const body = await res.json();
    expect(body.limit).toBe(75);
  });

  test('soldOut is true when real org count >= limit', async () => {
    mockOrgCountResult.mockReturnValue({ count: 50, error: null });
    mockSettingsResult.mockReturnValue({
      data: { key: 'launch_limit', value: { limit: 50 } },
      error: null,
    });

    const res = await GET();
    const body = await res.json();
    expect(body.soldOut).toBe(true);
    expect(body.remaining).toBe(0);
  });

  test('soldOut is false when real org count < limit', async () => {
    mockOrgCountResult.mockReturnValue({ count: 30, error: null });
    mockSettingsResult.mockReturnValue({
      data: { key: 'launch_limit', value: { limit: 50 } },
      error: null,
    });

    const res = await GET();
    const body = await res.json();
    expect(body.soldOut).toBe(false);
    expect(body.remaining).toBe(20);
  });

  test('remaining is correctly calculated as limit - count', async () => {
    mockOrgCountResult.mockReturnValue({ count: 12, error: null });
    mockSettingsResult.mockReturnValue({
      data: { key: 'launch_limit', value: { limit: 50 } },
      error: null,
    });

    const res = await GET();
    const body = await res.json();
    expect(body.remaining).toBe(38);
  });

  test('remaining does not go negative when count exceeds limit', async () => {
    mockOrgCountResult.mockReturnValue({ count: 55, error: null });
    mockSettingsResult.mockReturnValue({
      data: { key: 'launch_limit', value: { limit: 50 } },
      error: null,
    });

    const res = await GET();
    const body = await res.json();
    expect(body.remaining).toBe(0);
    expect(body.soldOut).toBe(true);
  });

  test('returns 500 when database query fails', async () => {
    mockOrgCountResult.mockReturnValue({ count: null, error: { message: 'DB error' } });

    const res = await GET();
    expect(res.status).toBe(500);
  });

  test('response has cache headers for CDN caching', async () => {
    const res = await GET();
    const cacheControl = res.headers.get('Cache-Control');
    expect(cacheControl).toBeDefined();
    expect(cacheControl).toContain('s-maxage');
  });
});
