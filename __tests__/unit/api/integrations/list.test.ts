import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Default: org is allowed. Override per-test to simulate the gate blocking.
const mockIsIntegrationsAllowedForOrg = vi.fn(() => true);
vi.mock('@/lib/integrations/providers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/integrations/providers')>();
  return {
    ...actual,
    isIntegrationsAllowedForOrg: (...args: unknown[]) =>
      mockIsIntegrationsAllowedForOrg(...args),
  };
});

// connected_sources query: .select().eq().in().order()
const mockSourcesOrder = vi.fn();
// source_documents count query: .select().eq().in()
const mockDocsIn = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'connected_sources') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              in: vi.fn(() => ({
                order: mockSourcesOrder,
              })),
            })),
          })),
        };
      }
      if (table === 'source_documents') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              in: mockDocsIn,
            })),
          })),
        };
      }
      throw new Error(`unexpected table: ${table}`);
    }),
  })),
}));

async function callGET() {
  const { GET } = await import('@/app/api/integrations/route');
  return GET();
}

describe('GET /api/integrations', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    mockIsIntegrationsAllowedForOrg.mockReturnValue(true);
    process.env.HUBSPOT_CLIENT_ID = 'test-hubspot';
    process.env.HUBSPOT_CLIENT_SECRET = 'test-hubspot-secret';
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.QUICKBOOKS_CLIENT_ID;
    delete process.env.QUICKBOOKS_CLIENT_SECRET;
    delete process.env.GMAIL_CLIENT_ID;
    delete process.env.GMAIL_CLIENT_SECRET;
    delete process.env.INTEGRATIONS_HUBSPOT_ENABLED;
    delete process.env.INTEGRATIONS_GOOGLE_DRIVE_ENABLED;
    delete process.env.INTEGRATIONS_QUICKBOOKS_ENABLED;
    delete process.env.INTEGRATIONS_GMAIL_ENABLED;

    mockRequireSession.mockResolvedValue({
      userId: 'user-123',
      orgId: 'org-abc',
      role: 'owner',
    });
    mockSourcesOrder.mockResolvedValue({ data: [], error: null });
    mockDocsIn.mockResolvedValue({ data: [], error: null });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.resetModules();
  });

  test('returns 401 when unauthenticated', async () => {
    mockRequireSession.mockResolvedValueOnce(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const res = await callGET();
    expect(res.status).toBe(401);
  });

  test('returns all four providers with not_connected when org has no sources', async () => {
    const res = await callGET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.providers).toHaveLength(4);
    const keys = body.providers.map((p: { provider: string }) => p.provider);
    expect(keys).toEqual(['hubspot', 'google_drive', 'quickbooks', 'gmail']);
    for (const p of body.providers) {
      expect(p.status).toBe('not_connected');
      expect(p.itemsCount).toBe(0);
    }
  });

  test('reports oauthConfigured based on env var presence', async () => {
    const res = await callGET();
    const body = await res.json();
    const summaryByKey = Object.fromEntries(
      body.providers.map((p: { provider: string; oauthConfigured: boolean }) => [
        p.provider,
        p.oauthConfigured,
      ]),
    );
    expect(summaryByKey.hubspot).toBe(true);
    expect(summaryByKey.google_drive).toBe(false);
    expect(summaryByKey.quickbooks).toBe(false);
    expect(summaryByKey.gmail).toBe(false);
  });

  test('reports enabled based on per-provider flag env vars', async () => {
    process.env.INTEGRATIONS_HUBSPOT_ENABLED = 'true';
    // google_drive intentionally not set
    process.env.INTEGRATIONS_QUICKBOOKS_ENABLED = 'false';
    process.env.INTEGRATIONS_GMAIL_ENABLED = '  true  ';
    const res = await callGET();
    const body = await res.json();
    const summaryByKey = Object.fromEntries(
      body.providers.map((p: { provider: string; enabled: boolean }) => [
        p.provider,
        p.enabled,
      ]),
    );
    expect(summaryByKey.hubspot).toBe(true);
    expect(summaryByKey.google_drive).toBe(false);
    expect(summaryByKey.quickbooks).toBe(false);
    expect(summaryByKey.gmail).toBe(true);
  });

  test('maps active connections and counts source_documents per source', async () => {
    mockSourcesOrder.mockResolvedValueOnce({
      data: [
        {
          id: 'hs-1',
          provider: 'hubspot',
          status: 'active',
          status_message: null,
          last_synced_at: '2026-04-17T10:00:00Z',
          created_at: '2026-04-10T00:00:00Z',
        },
      ],
      error: null,
    });
    mockDocsIn.mockResolvedValueOnce({
      data: [{ source_id: 'hs-1' }, { source_id: 'hs-1' }, { source_id: 'hs-1' }],
      error: null,
    });
    const res = await callGET();
    const body = await res.json();
    const hubspot = body.providers.find(
      (p: { provider: string }) => p.provider === 'hubspot',
    );
    expect(hubspot).toMatchObject({
      status: 'active',
      lastSyncedAt: '2026-04-17T10:00:00Z',
      itemsCount: 3,
    });
  });

  test('surfaces status_message for error-state connections without crashing', async () => {
    mockSourcesOrder.mockResolvedValueOnce({
      data: [
        {
          id: 'qb-1',
          provider: 'quickbooks',
          status: 'error',
          status_message: 'exchange_failed:invalid_grant',
          last_synced_at: null,
          created_at: '2026-04-15T00:00:00Z',
        },
      ],
      error: null,
    });
    const res = await callGET();
    const body = await res.json();
    const qb = body.providers.find(
      (p: { provider: string }) => p.provider === 'quickbooks',
    );
    expect(qb.status).toBe('error');
    expect(qb.statusMessage).toBe('exchange_failed:invalid_grant');
  });

  test('picks the most-recent row when multiple rows exist for same provider', async () => {
    // Rows arrive ordered DESC by created_at per the route's .order() call.
    mockSourcesOrder.mockResolvedValueOnce({
      data: [
        {
          id: 'hs-new',
          provider: 'hubspot',
          status: 'active',
          status_message: null,
          last_synced_at: '2026-04-17T10:00:00Z',
          created_at: '2026-04-17T09:00:00Z',
        },
        {
          id: 'hs-old',
          provider: 'hubspot',
          status: 'error',
          status_message: 'old',
          last_synced_at: null,
          created_at: '2026-04-10T00:00:00Z',
        },
      ],
      error: null,
    });
    const res = await callGET();
    const body = await res.json();
    const hubspot = body.providers.find(
      (p: { provider: string }) => p.provider === 'hubspot',
    );
    expect(hubspot.status).toBe('active');
    expect(hubspot.connectedAt).toBe('2026-04-17T09:00:00Z');
  });

  test('returns 500 when connected_sources query fails', async () => {
    mockSourcesOrder.mockResolvedValueOnce({
      data: null,
      error: { message: 'db error' },
    });
    const res = await callGET();
    expect(res.status).toBe(500);
  });

  test('returns availableForOrg: false and all providers disabled for non-allowlisted org', async () => {
    mockIsIntegrationsAllowedForOrg.mockReturnValueOnce(false);
    const res = await callGET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.availableForOrg).toBe(false);
    expect(body.providers).toHaveLength(4);
    for (const p of body.providers) {
      expect(p.enabled).toBe(false);
      expect(p.oauthConfigured).toBe(false);
      expect(p.status).toBe('not_connected');
    }
    // No DB queries should have been made
    expect(mockSourcesOrder).not.toHaveBeenCalled();
  });
});
