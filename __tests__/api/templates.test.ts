/**
 * API Route Tests: GET/POST /api/templates
 *
 * Mocks requireSession() and createSupabaseServer() to test
 * template listing and creation.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock Supabase ─────────────────────────────────────────────────────
const mockOrgTemplatesResult = vi.fn();
const mockSystemTemplatesResult = vi.fn();
const mockInsertResult = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.is = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockImplementation(() => finalValue);
  chain.insert = vi.fn().mockReturnValue(chain);
  // Make thenable for await
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) =>
    Promise.resolve(resolve(finalValue))
  );
  return chain;
}

// Track templates from() call count to distinguish org vs system queries
let templatesCallCount = 0;

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'templates') {
        templatesCallCount++;
        if (templatesCallCount === 1) return createChain(mockOrgTemplatesResult());
        if (templatesCallCount === 2) return createChain(mockSystemTemplatesResult());
        return createChain(mockInsertResult());
      }
      return createChain({ data: null, error: null });
    }),
  })),
}));

import { GET, POST } from '@/app/api/templates/route';

// ── Helpers ────────────────────────────────────────────────────────────
function makeGetRequest(queryParams = ''): NextRequest {
  return new NextRequest(`http://localhost:3000/api/templates${queryParams}`);
}

function makePostRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/templates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

const orgTemplates = [
  { id: 't-1', name: 'My Template', type: 'proposal', is_system: false },
];
const systemTemplates = [
  { id: 't-sys', name: 'Default', type: 'proposal', is_system: true },
];

// ── Tests ──────────────────────────────────────────────────────────────
describe('GET /api/templates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    templatesCallCount = 0;
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgTemplatesResult.mockReturnValue({ data: orgTemplates, error: null });
    mockSystemTemplatesResult.mockReturnValue({ data: systemTemplates, error: null });
  });

  test('returns org templates filtered by org_id', async () => {
    // include_system=false so only org templates returned
    const res = await GET(makeGetRequest('?include_system=false'));
    expect(res.status).toBe(200);

    const body = await res.json();
    // Should only have org templates (system query not made when include_system=false)
    expect(body).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 't-1', is_system: false }),
    ]));
  });

  test('include_system=true returns org + system templates', async () => {
    const res = await GET(makeGetRequest('?include_system=true'));
    expect(res.status).toBe(200);

    const body = await res.json();
    // Should include both org and system templates
    expect(body.length).toBe(2);
    expect(body).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 't-sys', is_system: true }),
      expect.objectContaining({ id: 't-1', is_system: false }),
    ]));
  });

  test('include_system=false excludes system templates', async () => {
    const res = await GET(makeGetRequest('?include_system=false'));
    expect(res.status).toBe(200);

    const body = await res.json();
    const systemItems = body.filter((t: { is_system: boolean }) => t.is_system);
    expect(systemItems).toHaveLength(0);
  });

  test('returns 401 without session', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });
});

describe('POST /api/templates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    templatesCallCount = 0;
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgTemplatesResult.mockReturnValue({
      data: { id: 't-new', name: 'New Template', org_id: 'org-456', type: 'proposal' },
      error: null,
    });
  });

  test('creates template scoped to org', async () => {
    const res = await POST(makePostRequest({
      name: 'New Template',
      type: 'proposal',
      data: { sections_included: ['Cover', 'Summary'] },
    }));
    expect(res.status).toBe(201);

    const body = await res.json();
    expect(body).toHaveProperty('id');
  });
});
