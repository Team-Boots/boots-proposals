import { getProviderConfig, type ProviderKey } from '@/lib/integrations/providers';

export interface TokenExchangeResult {
  accessToken: string;
  refreshToken: string | null;
  expiresInSec: number | null;
  scopes: string[];
}

interface ProviderTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

export async function exchangeCodeForTokens(
  provider: ProviderKey,
  code: string,
  redirectUri: string,
): Promise<TokenExchangeResult> {
  const cfg = getProviderConfig(provider);
  const clientId = process.env[cfg.clientIdEnv]?.trim();
  const clientSecret = process.env[cfg.clientSecretEnv]?.trim();

  if (!clientId) {
    throw new Error(`[oauth-exchange] ${cfg.clientIdEnv} is not set`);
  }
  if (!clientSecret) {
    throw new Error(`[oauth-exchange] ${cfg.clientSecretEnv} is not set`);
  }

  const headers: Record<string, string> = {
    'content-type': 'application/x-www-form-urlencoded',
    accept: 'application/json',
  };

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  });

  // QuickBooks uses HTTP Basic auth and omits client creds from the body.
  // Others (HubSpot, Google, Gmail) send client creds in the form body.
  if (provider === 'quickbooks') {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    headers.authorization = `Basic ${basic}`;
  } else {
    body.set('client_id', clientId);
    body.set('client_secret', clientSecret);
  }

  const res = await fetch(cfg.tokenUrl, {
    method: 'POST',
    headers,
    body: body.toString(),
  });

  let parsed: ProviderTokenResponse;
  try {
    parsed = (await res.json()) as ProviderTokenResponse;
  } catch {
    throw new Error(
      `[oauth-exchange] ${cfg.displayName} token endpoint returned non-JSON (status ${res.status})`,
    );
  }

  if (!res.ok) {
    const reason = parsed.error_description || parsed.error || `status ${res.status}`;
    throw new Error(`[oauth-exchange] ${cfg.displayName} token exchange failed: ${reason}`);
  }

  if (!parsed.access_token) {
    throw new Error(
      `[oauth-exchange] ${cfg.displayName} response missing access_token`,
    );
  }

  const scopes =
    typeof parsed.scope === 'string' && parsed.scope.length > 0
      ? parsed.scope.split(/\s+/)
      : [...cfg.scopes];

  return {
    accessToken: parsed.access_token,
    refreshToken: parsed.refresh_token ?? null,
    expiresInSec: typeof parsed.expires_in === 'number' ? parsed.expires_in : null,
    scopes,
  };
}
