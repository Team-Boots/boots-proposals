import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

// Auth
const mockGetSessionContext = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  getSessionContext: (...args: unknown[]) => mockGetSessionContext(...args),
  requireSession: vi.fn(),
}));

// Vault helpers
const mockStoreTokenInVault = vi.fn();
vi.mock('@/lib/integrations/vault', () => ({
  storeTokenInVault: (...args: unknown[]) => mockStoreTokenInVault(...args),
  readTokenFromVault: vi.fn(),
}));

// OAuth exchange
const mockExchangeCodeForTokens = vi.fn();
vi.mock('@/lib/integrations/oauth-exchange', () => ({
  exchangeCodeForTokens: (...args: unknown[]) => mockExchangeCodeForTokens(...args),
}));

// Supabase admin client chain
const mockLookupMaybeSingle = vi.fn();
const mockUpdateActiveEq = vi.fn();
const mockUpdateErrorEq = vi.fn();
const mockInsertJobSingle = vi.fn();
const mockRpc = vi.fn();

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === 'connected_sources') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: mockLookupMaybeSingle,
              })),
            })),
          })),
          // Route based on the update payload content: status='error' vs status='active'
          update: vi.fn((payload: Record<string, unknown>) => ({
            eq: payload?.status === 'error' ? mockUpdateErrorEq : mockUpdateActiveEq,
          })),
        };
      }
      if (table === 'ingestion_jobs') {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: mockInsertJobSingle,
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    }),
    rpc: mockRpc,
  })),
  createSupabaseServer: vi.fn(),
}));

async function callGET(
  provider: string,
  query: Record<string, string> = {},
): Promise<Response> {
  const { GET } = await import('@/app/api/integrations/[provider]/callback/route');
  const qs = new URLSearchParams(query).toString();
  const req = new NextRequest(
    new Request(
      `https://app.boots.test/api/integrations/${provider}/callback${qs ? `?${qs}` : ''}`,
    ),
  );
  return GET(req, { params: Promise.resolve({ provider }) });
}

function freshPendingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'row-1',
    org_id: 'org-abc',
    provider: 'hubspot',
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('GET /api/integrations/[provider]/callback', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.boots.test';

    mockGetSessionContext.mockResolvedValue({
      userId: 'user-1',
      orgId: 'org-abc',
      role: 'owner',
    });

    mockLookupMaybeSingle.mockResolvedValue({ data: freshPendingRow(), error: null });
    mockUpdateActiveEq.mockResolvedValue({ data: null, error: null });
    mockUpdateErrorEq.mockResolvedValue({ data: null, error: null });
    mockInsertJobSingle.mockResolvedValue({ data: { id: 'job-1' }, error: null });
    mockRpc.mockResolvedValue({ data: 42, error: null });

    mockStoreTokenInVault
      .mockResolvedValueOnce('vault-access-id')
      .mockResolvedValueOnce('vault-refresh-id');

    mockExchangeCodeForTokens.mockResolvedValue({
      accessToken: 'access-xyz',
      refreshToken: 'refresh-xyz',
      expiresInSec: 3600,
      scopes: ['crm.objects.contacts.read'],
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.resetModules();
  });

  function expectRedirect(res: Response, expectedPathAndQuery: RegExp) {
    expect([302, 307]).toContain(res.status);
    const loc = res.headers.get('location') ?? '';
    expect(loc).toMatch(expectedPathAndQuery);
  }

  test('redirects to /login when not authenticated', async () => {
    mockGetSessionContext.mockResolvedValueOnce(null);
    const res = await callGET('hubspot', { code: 'c', state: 's' });
    expectRedirect(res, /\/login/);
  });

  test('redirects with access_denied when provider returned ?error=access_denied', async () => {
    const res = await callGET('hubspot', { error: 'access_denied', state: 's' });
    expectRedirect(res, /\/settings\/integrations\?.*error=access_denied.*provider=hubspot/);
  });

  test('redirects with missing_params when code is absent', async () => {
    const res = await callGET('hubspot', { state: 's' });
    expectRedirect(res, /\/settings\/integrations\?.*error=missing_params/);
  });

  test('redirects with invalid_provider for unknown path provider', async () => {
    const res = await callGET('slack', { code: 'c', state: 's' });
    expectRedirect(res, /error=invalid_provider/);
  });

  test('redirects with invalid_state when no pending row matches', async () => {
    mockLookupMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    const res = await callGET('hubspot', { code: 'c', state: 'unknown-state' });
    expectRedirect(res, /error=invalid_state/);
  });

  test('redirects with provider_mismatch when path provider differs from pending row', async () => {
    mockLookupMaybeSingle.mockResolvedValueOnce({
      data: freshPendingRow({ provider: 'gmail' }),
      error: null,
    });
    const res = await callGET('hubspot', { code: 'c', state: 's' });
    expectRedirect(res, /error=provider_mismatch/);
  });

  test('redirects with state_expired when pending row is older than 10 minutes', async () => {
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    mockLookupMaybeSingle.mockResolvedValueOnce({
      data: freshPendingRow({ updated_at: fifteenMinAgo }),
      error: null,
    });
    const res = await callGET('hubspot', { code: 'c', state: 's' });
    expectRedirect(res, /error=state_expired/);
  });

  test('redirects with cross_org when session org differs from pending row org', async () => {
    mockGetSessionContext.mockResolvedValueOnce({
      userId: 'user-2',
      orgId: 'org-other',
      role: 'owner',
    });
    const res = await callGET('hubspot', { code: 'c', state: 's' });
    expectRedirect(res, /error=(cross_org|invalid_state)/);
  });

  test('happy path: exchanges code, stores vault secrets, updates row, enqueues, redirects to success', async () => {
    const res = await callGET('hubspot', { code: 'auth-code', state: 'state-xyz' });

    expect(mockExchangeCodeForTokens).toHaveBeenCalledWith(
      'hubspot',
      'auth-code',
      'https://app.boots.test/api/integrations/hubspot/callback',
    );

    expect(mockStoreTokenInVault).toHaveBeenCalledTimes(2);
    expect(mockStoreTokenInVault.mock.calls[0][0]).toBe('access-xyz');
    expect(mockStoreTokenInVault.mock.calls[1][0]).toBe('refresh-xyz');

    // First update call persists tokens + activates row
    expect(mockUpdateActiveEq).toHaveBeenCalledTimes(1);

    expect(mockInsertJobSingle).toHaveBeenCalledTimes(1);

    expect(mockRpc).toHaveBeenCalledWith(
      'ingestion_enqueue',
      expect.objectContaining({
        queue_name: 'ingestion_queue',
        payload: expect.objectContaining({
          source_id: 'row-1',
          job_id: 'job-1',
          provider: 'hubspot',
          org_id: 'org-abc',
        }),
      }),
    );

    expectRedirect(res, /\/settings\/integrations\?connected=hubspot/);
  });

  test('on token-exchange failure, marks row status=error and redirects with error', async () => {
    mockExchangeCodeForTokens.mockRejectedValueOnce(new Error('invalid_grant'));
    const res = await callGET('hubspot', { code: 'bad', state: 's' });

    expect(mockUpdateErrorEq).toHaveBeenCalledTimes(1);
    expectRedirect(res, /error=exchange_failed/);
  });

  test('on vault-store failure, marks row status=error and redirects', async () => {
    mockStoreTokenInVault.mockReset();
    mockStoreTokenInVault.mockRejectedValueOnce(new Error('vault offline'));

    const res = await callGET('hubspot', { code: 'c', state: 's' });

    expect(mockUpdateErrorEq).toHaveBeenCalledTimes(1);
    expectRedirect(res, /error=vault_failed/);
  });

  test('on enqueue failure, marks row status=error and redirects', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'queue offline' } });

    const res = await callGET('hubspot', { code: 'c', state: 's' });

    expect(mockUpdateErrorEq).toHaveBeenCalledTimes(1);
    expectRedirect(res, /error=enqueue_failed/);
  });
});
