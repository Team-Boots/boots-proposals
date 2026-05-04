import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

// Auth mock
const mockRequireRole = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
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

// Supabase chain mocks
const mockMaybeSingle = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            in: vi.fn(() => ({
              maybeSingle: mockMaybeSingle,
            })),
          })),
        })),
      })),
      insert: mockInsert,
      update: vi.fn(() => ({
        eq: mockUpdate,
      })),
    })),
  })),
}));

async function callPOST(provider: string) {
  const { POST } = await import('@/app/api/integrations/[provider]/connect/route');
  const req = new NextRequest(
    new Request(`http://localhost/api/integrations/${provider}/connect`, { method: 'POST' }),
  );
  return POST(req, { params: Promise.resolve({ provider }) });
}

describe('POST /api/integrations/[provider]/connect', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    mockIsIntegrationsAllowedForOrg.mockReturnValue(true);
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.boots.test';
    process.env.HUBSPOT_CLIENT_ID = 'test-hubspot-client';
    process.env.HUBSPOT_CLIENT_SECRET = 'test-hubspot-secret';
    process.env.INTEGRATIONS_HUBSPOT_ENABLED = 'true';
    process.env.INTEGRATIONS_GOOGLE_DRIVE_ENABLED = 'true';

    mockRequireRole.mockResolvedValue({
      userId: 'user-123',
      orgId: 'org-abc',
      role: 'owner',
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockInsert.mockResolvedValue({ data: null, error: null });
    mockUpdate.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.resetModules();
  });

  test('returns 401 when unauthenticated', async () => {
    mockRequireRole.mockResolvedValueOnce(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const res = await callPOST('hubspot');
    expect(res.status).toBe(401);
  });

  test('returns 403 when caller is not admin or owner', async () => {
    mockRequireRole.mockResolvedValueOnce(
      Response.json({ error: 'Forbidden' }, { status: 403 }),
    );
    const res = await callPOST('hubspot');
    expect(res.status).toBe(403);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  test('returns 400 for unknown provider', async () => {
    const res = await callPOST('slack');
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/Invalid provider/);
  });

  test('returns 403 when provider feature flag is not enabled', async () => {
    delete process.env.INTEGRATIONS_HUBSPOT_ENABLED;
    const res = await callPOST('hubspot');
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/not enabled/);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  test('returns 500 when client id env var is missing', async () => {
    delete process.env.HUBSPOT_CLIENT_ID;
    const res = await callPOST('hubspot');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/HUBSPOT_CLIENT_ID/);
  });

  test('returns 500 when NEXT_PUBLIC_APP_URL is missing', async () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    const res = await callPOST('hubspot');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/NEXT_PUBLIC_APP_URL/);
  });

  test('returns 409 when an active connection already exists for that provider', async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: 'existing-id', status: 'active' },
      error: null,
    });
    const res = await callPOST('hubspot');
    expect(res.status).toBe(409);
  });

  test('happy path: inserts pending row and returns auth URL with required query params', async () => {
    const res = await callPOST('hubspot');
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(typeof body.authUrl).toBe('string');
    expect(body.authUrl).toMatch(/^https:\/\/app\.hubspot\.com\/oauth\/authorize\?/);

    const url = new URL(body.authUrl);
    expect(url.searchParams.get('client_id')).toBe('test-hubspot-client');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('state')).toBeTruthy();
    expect(url.searchParams.get('redirect_uri')).toBe(
      'https://app.boots.test/api/integrations/hubspot/callback',
    );
    expect(url.searchParams.get('scope')).toContain('crm.objects.contacts.read');

    expect(mockInsert).toHaveBeenCalledTimes(1);
    const insertedRow = mockInsert.mock.calls[0][0];
    expect(insertedRow).toMatchObject({
      org_id: 'org-abc',
      provider: 'hubspot',
      status: 'pending',
      connected_by: 'user-123',
    });
    expect(insertedRow.oauth_state).toBe(url.searchParams.get('state'));
  });

  test('updates existing pending row instead of inserting a new one', async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: 'existing-pending', status: 'pending' },
      error: null,
    });
    const res = await callPOST('hubspot');
    expect(res.status).toBe(200);

    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  test('includes extraAuthParams for google providers', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-google-client';
    const res = await callPOST('google_drive');
    expect(res.status).toBe(200);
    const body = await res.json();
    const url = new URL(body.authUrl);
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('prompt')).toBe('consent');
  });

  test('returns 500 when database insert fails', async () => {
    mockInsert.mockResolvedValueOnce({
      data: null,
      error: { message: 'unique constraint violation' },
    });
    const res = await callPOST('hubspot');
    expect(res.status).toBe(500);
  });

  test('returns 403 for org not in the integrations allowlist', async () => {
    mockIsIntegrationsAllowedForOrg.mockReturnValueOnce(false);
    const res = await callPOST('hubspot');
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/not available/);
    expect(mockInsert).not.toHaveBeenCalled();
  });
});
