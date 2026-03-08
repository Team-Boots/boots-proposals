/**
 * API Route Tests: GET /api/analytics
 *
 * Mocks requireSession() and createSupabaseServer() to test
 * analytics aggregation and IP masking.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock Supabase ─────────────────────────────────────────────────────
const mockPageViewsResult = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.gte = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  // Make thenable for await
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) =>
    Promise.resolve(resolve(finalValue))
  );
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'page_views') return createChain(mockPageViewsResult());
      return createChain({ data: null, error: null });
    }),
  })),
}));

import { GET } from '@/app/api/analytics/route';

// ── Helpers ────────────────────────────────────────────────────────────
function makeRequest(queryParams = ''): NextRequest {
  return new NextRequest(`http://localhost:3000/api/analytics${queryParams}`);
}

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

const sampleViews = [
  {
    id: 'v1',
    document_type: 'proposal',
    document_id: 'doc-1',
    slug: 'test-proposal',
    viewer_ip: '192.168.1.42',
    device_type: 'desktop',
    duration_seconds: 60,
    sections_viewed: ['Cover', 'Summary'],
    viewed_at: new Date().toISOString(),
  },
  {
    id: 'v2',
    document_type: 'proposal',
    document_id: 'doc-1',
    slug: 'test-proposal',
    viewer_ip: '10.0.0.1',
    device_type: 'mobile',
    duration_seconds: 30,
    sections_viewed: ['Cover'],
    viewed_at: new Date().toISOString(),
  },
];

// ── Tests ──────────────────────────────────────────────────────────────
describe('GET /api/analytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
    mockPageViewsResult.mockReturnValue({ data: sampleViews, error: null });
  });

  test('returns metrics for default 30d period', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.period).toBe('30d');
    expect(body.total_views).toBe(2);
    expect(body.unique_viewers).toBe(2);
    expect(body.avg_duration).toBe(45); // (60+30)/2
    expect(body).toHaveProperty('views_by_day');
    expect(body).toHaveProperty('top_documents');
    expect(body).toHaveProperty('recent_views');
  });

  test('period=7d filters correctly', async () => {
    const res = await GET(makeRequest('?period=7d'));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.period).toBe('7d');
  });

  test('document_type=proposal filters results', async () => {
    const res = await GET(makeRequest('?document_type=proposal'));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.total_views).toBe(2);
  });

  test('IP masking hides last 2 octets', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);

    const body = await res.json();
    const maskedIps = body.recent_views.map((v: { viewer_ip: string }) => v.viewer_ip);
    expect(maskedIps).toContain('192.168.***.*');
    expect(maskedIps).toContain('10.0.***.*');
    // Should NOT contain original IPs
    expect(maskedIps).not.toContain('192.168.1.42');
    expect(maskedIps).not.toContain('10.0.0.1');
  });

  test('returns 401 without session', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );

    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
  });

  test('returns zeros for no data', async () => {
    mockPageViewsResult.mockReturnValue({ data: [], error: null });

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.total_views).toBe(0);
    expect(body.unique_viewers).toBe(0);
    expect(body.avg_duration).toBe(0);
  });
});
