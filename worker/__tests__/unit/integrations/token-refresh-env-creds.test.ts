import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ─────────────────────────────────────────────────────────────
// Mocks: db, config, logger — same shape as max-retries.test.ts.
// ─────────────────────────────────────────────────────────────

const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock('../../../src/db', () => ({
  getSupabase: () => ({ rpc: mockRpc, from: mockFrom }),
}));

vi.mock('../../../src/config', () => ({
  getConfig: () => ({
    BOOTS_BRAIN_URL: 'http://brain:8000',
    BRAIN_API_SECRET: 'test-secret',
    EMBEDDING_BATCH_SIZE: 32,
    INTEGRATIONS_USE_FIXTURES: false,
    TOKEN_REFRESH_SKEW_SECONDS: 60,
    INGESTION_POLL_INTERVAL_MS: 5000,
    GMAIL_INITIAL_SYNC_MAX_THREADS: 500,
    DRIVE_INITIAL_SYNC_MAX_FILES: 200,
    SUPABASE_URL: 'http://localhost:54321',
    SUPABASE_SERVICE_ROLE_KEY: 'test',
    ANTHROPIC_API_KEY: 'test',
    POLL_INTERVAL_MS: 2000,
    MAX_JOB_DURATION_MS: 120000,
  }),
}));

vi.mock('../../../src/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    forJob: () => ({ info: vi.fn(), error: vi.fn() }),
  },
}));

// ─────────────────────────────────────────────────────────────
// Helper: a stale HubSpot source that will force a refresh path.
// ─────────────────────────────────────────────────────────────

function staleHubspotSource() {
  return {
    id: 'src-hubspot-1',
    org_id: 'org-1',
    provider: 'hubspot' as const,
    display_name: 'HubSpot',
    mcp_server_url: null,
    access_token_vault_id: 'vault-access-1',
    refresh_token_vault_id: 'vault-refresh-1',
    // Far in the past → needsRefresh=true.
    token_expires_at: '2000-01-01T00:00:00Z',
    scopes: null,
    provider_metadata: {
      // Intentionally wrong values — asserting the refresh flow IGNORES
      // this column and reads creds from env instead.
      client_id: 'SHOULD_NOT_BE_USED',
      client_secret: 'SHOULD_NOT_BE_USED',
    },
    status: 'active',
    status_message: null,
    last_synced_at: null,
  };
}

// ─────────────────────────────────────────────────────────────
// Shared wiring: db mocks that drive refreshIfStale through a
// successful refresh. Returns the `fetch` spy for body assertions.
// ─────────────────────────────────────────────────────────────

function wireSuccessfulRefresh() {
  // 1st fetch call: the token URL.
  const fetchSpy = vi.fn().mockResolvedValue({
    ok: true,
    text: async () => '',
    json: async () => ({
      access_token: 'new-access-token',
      refresh_token: 'new-refresh-token',
      expires_in: 3600,
    }),
  });
  vi.stubGlobal('fetch', fetchSpy);

  mockRpc.mockImplementation((fn: string) => {
    if (fn === 'vault_read_secret') {
      return Promise.resolve({ data: 'old-refresh-token', error: null });
    }
    if (fn === 'vault_store_secret') {
      return Promise.resolve({ data: 'new-vault-id', error: null });
    }
    return Promise.resolve({ data: null, error: null });
  });

  // from('connected_sources').select().eq().single() — return current source.
  // from('connected_sources').update().eq().eq().select().maybeSingle() — return row.
  const selectChain = {
    single: vi.fn().mockResolvedValue({
      data: {
        token_expires_at: '2000-01-01T00:00:00Z',
        access_token_vault_id: 'vault-access-1',
        refresh_token_vault_id: 'vault-refresh-1',
      },
      error: null,
    }),
  };
  const updateChain = {
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi
      .fn()
      .mockResolvedValue({ data: { access_token_vault_id: 'new-vault-id' }, error: null }),
  };
  mockFrom.mockReturnValue({
    select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue(selectChain) }),
    update: vi.fn().mockReturnValue(updateChain),
  });

  return fetchSpy;
}

// ─────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────

describe('exchangeRefreshToken reads OAuth creds from process.env', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.unstubAllGlobals();
    // Remove any pre-existing provider env so each test's stub is explicit.
    for (const k of [
      'HUBSPOT_CLIENT_ID',
      'HUBSPOT_CLIENT_SECRET',
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET',
      'QUICKBOOKS_CLIENT_ID',
      'QUICKBOOKS_CLIENT_SECRET',
      'GMAIL_CLIENT_ID',
      'GMAIL_CLIENT_SECRET',
    ]) {
      delete process.env[k];
    }
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.unstubAllGlobals();
  });

  it('sends client_id/client_secret from env, not from provider_metadata', async () => {
    process.env.HUBSPOT_CLIENT_ID = 'env-hubspot-client-id';
    process.env.HUBSPOT_CLIENT_SECRET = 'env-hubspot-client-secret';

    const fetchSpy = wireSuccessfulRefresh();

    const { refreshIfStale } = await import(
      '../../../src/integrations/token-refresh'
    );
    const res = await refreshIfStale(staleHubspotSource());
    expect(res.refreshed).toBe(true);
    expect(res.accessToken).toBe('new-access-token');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.hubapi.com/oauth/v1/token');

    const body = (init as RequestInit).body as string;
    const params = new URLSearchParams(body);
    expect(params.get('grant_type')).toBe('refresh_token');
    expect(params.get('refresh_token')).toBe('old-refresh-token');
    expect(params.get('client_id')).toBe('env-hubspot-client-id');
    expect(params.get('client_secret')).toBe('env-hubspot-client-secret');

    // Defense in depth: the metadata column values MUST NOT appear.
    expect(body).not.toContain('SHOULD_NOT_BE_USED');
  });

  it('throws "OAuth creds not configured" when env is unset', async () => {
    // Leave HUBSPOT_CLIENT_ID / HUBSPOT_CLIENT_SECRET unset.
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'vault_read_secret') {
        return Promise.resolve({ data: 'old-refresh-token', error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });
    const selectChain = {
      single: vi.fn().mockResolvedValue({
        data: {
          token_expires_at: '2000-01-01T00:00:00Z',
          access_token_vault_id: 'vault-access-1',
          refresh_token_vault_id: 'vault-refresh-1',
        },
        error: null,
      }),
    };
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue(selectChain) }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(),
      }),
    });

    const { refreshIfStale, TokenRefreshTransientError } = await import(
      '../../../src/integrations/token-refresh'
    );

    // The thrown error is wrapped in a TransientError (same path as any
    // non-invalid_grant failure in exchangeRefreshToken).
    await expect(refreshIfStale(staleHubspotSource())).rejects.toBeInstanceOf(
      TokenRefreshTransientError,
    );

    // And token URL was never hit.
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
