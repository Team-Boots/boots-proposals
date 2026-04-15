import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

const fetchMock = vi.fn();

describe('lib/integrations/oauth-exchange', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = fetchMock as typeof fetch;
    process.env.HUBSPOT_CLIENT_ID = 'hs-client';
    process.env.HUBSPOT_CLIENT_SECRET = 'hs-secret';
    process.env.GOOGLE_CLIENT_ID = 'g-client';
    process.env.GOOGLE_CLIENT_SECRET = 'g-secret';
    process.env.GMAIL_CLIENT_ID = 'gm-client';
    process.env.GMAIL_CLIENT_SECRET = 'gm-secret';
    process.env.QUICKBOOKS_CLIENT_ID = 'qb-client';
    process.env.QUICKBOOKS_CLIENT_SECRET = 'qb-secret';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.resetModules();
  });

  test('hubspot: exchanges code for tokens via form-encoded POST', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: 'hs-access',
          refresh_token: 'hs-refresh',
          expires_in: 1800,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const { exchangeCodeForTokens } = await import('@/lib/integrations/oauth-exchange');
    const result = await exchangeCodeForTokens('hubspot', 'auth-code', 'https://app.test/cb');

    expect(result.accessToken).toBe('hs-access');
    expect(result.refreshToken).toBe('hs-refresh');
    expect(result.expiresInSec).toBe(1800);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.hubapi.com/oauth/v1/token');
    expect(init.method).toBe('POST');
    expect(init.headers['content-type']).toBe('application/x-www-form-urlencoded');
    const body = new URLSearchParams(init.body as string);
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('client_id')).toBe('hs-client');
    expect(body.get('client_secret')).toBe('hs-secret');
    expect(body.get('code')).toBe('auth-code');
    expect(body.get('redirect_uri')).toBe('https://app.test/cb');
  });

  test('google_drive: exchanges via form-encoded POST to Google token endpoint', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: 'g-access',
          refresh_token: 'g-refresh',
          expires_in: 3600,
          scope: 'https://www.googleapis.com/auth/drive.readonly',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const { exchangeCodeForTokens } = await import('@/lib/integrations/oauth-exchange');
    const result = await exchangeCodeForTokens('google_drive', 'g-code', 'https://app.test/cb');

    expect(result.accessToken).toBe('g-access');
    expect(result.refreshToken).toBe('g-refresh');
    expect(result.scopes).toContain('https://www.googleapis.com/auth/drive.readonly');

    const [url] = fetchMock.mock.calls[0];
    expect(url).toBe('https://oauth2.googleapis.com/token');
  });

  test('quickbooks: uses Basic auth header with client id/secret', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: 'qb-access',
          refresh_token: 'qb-refresh',
          expires_in: 3600,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const { exchangeCodeForTokens } = await import('@/lib/integrations/oauth-exchange');
    await exchangeCodeForTokens('quickbooks', 'qb-code', 'https://app.test/cb');

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.authorization).toMatch(/^Basic /);
    const decoded = Buffer.from(init.headers.authorization.slice(6), 'base64').toString();
    expect(decoded).toBe('qb-client:qb-secret');
  });

  test('throws when provider returns non-2xx', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 }),
    );

    const { exchangeCodeForTokens } = await import('@/lib/integrations/oauth-exchange');
    await expect(
      exchangeCodeForTokens('hubspot', 'bad', 'https://app.test/cb'),
    ).rejects.toThrow(/invalid_grant|status 400/i);
  });

  test('throws when network call fails', async () => {
    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const { exchangeCodeForTokens } = await import('@/lib/integrations/oauth-exchange');
    await expect(
      exchangeCodeForTokens('hubspot', 'c', 'https://app.test/cb'),
    ).rejects.toThrow(/ECONNREFUSED/);
  });

  test('throws when response is missing access_token', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ refresh_token: 'only-refresh' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const { exchangeCodeForTokens } = await import('@/lib/integrations/oauth-exchange');
    await expect(
      exchangeCodeForTokens('hubspot', 'c', 'https://app.test/cb'),
    ).rejects.toThrow(/access_token/);
  });

  test('throws when client_secret env is missing', async () => {
    delete process.env.HUBSPOT_CLIENT_SECRET;

    const { exchangeCodeForTokens } = await import('@/lib/integrations/oauth-exchange');
    await expect(
      exchangeCodeForTokens('hubspot', 'c', 'https://app.test/cb'),
    ).rejects.toThrow(/HUBSPOT_CLIENT_SECRET/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
