import { getSupabase } from '../db';
import { getConfig } from '../config';
import { logger } from '../logger';
import type { ConnectedSourceRow, Provider } from './types';

const PROVIDER_TOKEN_URLS: Record<Provider, string> = {
  hubspot: 'https://api.hubapi.com/oauth/v1/token',
  google_drive: 'https://oauth2.googleapis.com/token',
  quickbooks: 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer',
  gmail: 'https://oauth2.googleapis.com/token',
};

/**
 * OAuth client credentials live in the process environment (same place the
 * Next.js connect/callback flow reads them from — see lib/integrations/providers.ts).
 * They must NOT come from the source row's metadata JSON column: that column
 * is never populated with client creds today, and populating it would move
 * client secrets from env/secret-manager into a plain DB column.
 */
const PROVIDER_ENV_KEYS: Record<
  Provider,
  { clientIdEnv: string; clientSecretEnv: string }
> = {
  hubspot: { clientIdEnv: 'HUBSPOT_CLIENT_ID', clientSecretEnv: 'HUBSPOT_CLIENT_SECRET' },
  google_drive: { clientIdEnv: 'GOOGLE_CLIENT_ID', clientSecretEnv: 'GOOGLE_CLIENT_SECRET' },
  quickbooks: { clientIdEnv: 'QUICKBOOKS_CLIENT_ID', clientSecretEnv: 'QUICKBOOKS_CLIENT_SECRET' },
  gmail: { clientIdEnv: 'GMAIL_CLIENT_ID', clientSecretEnv: 'GMAIL_CLIENT_SECRET' },
};

interface RefreshResult {
  accessToken: string;
  refreshed: boolean;
}

export async function refreshIfStale(source: ConnectedSourceRow): Promise<RefreshResult> {
  const config = getConfig();
  const db = getSupabase();

  if (!needsRefresh(source.token_expires_at, config.TOKEN_REFRESH_SKEW_SECONDS)) {
    const accessToken = await readVaultToken(db, source.access_token_vault_id);
    return { accessToken, refreshed: false };
  }

  logger.info('Token needs refresh', { source_id: source.id, provider: source.provider });

  // Re-read the source to get current token_expires_at (another worker may have refreshed).
  const { data: currentSource } = await db
    .from('connected_sources')
    .select('token_expires_at, access_token_vault_id, refresh_token_vault_id')
    .eq('id', source.id)
    .single();

  if (!currentSource) {
    throw new Error(`Source ${source.id} not found during refresh`);
  }

  // Another worker refreshed while we waited.
  if (!needsRefresh(currentSource.token_expires_at, config.TOKEN_REFRESH_SKEW_SECONDS)) {
    const accessToken = await readVaultToken(db, currentSource.access_token_vault_id);
    return { accessToken, refreshed: false };
  }

  const refreshToken = await readVaultToken(db, currentSource.refresh_token_vault_id);
  const previousExpiresAt = currentSource.token_expires_at;

  try {
    const tokens = await exchangeRefreshToken(source.provider, refreshToken);

    // Write new tokens to vault FIRST (crash here = orphan vault rows, no data loss).
    const { data: newAccessVaultId } = await db.rpc('vault_store_secret', {
      secret_value: tokens.access_token,
      secret_name: `access_token:${source.id}:${Date.now()}`,
    });
    const { data: newRefreshVaultId } = await db.rpc('vault_store_secret', {
      secret_value: tokens.refresh_token ?? refreshToken,
      secret_name: `refresh_token:${source.id}:${Date.now()}`,
    });

    // Optimistic-concurrency update: only succeeds if no one else swapped tokens.
    const { data: updated } = await db
      .from('connected_sources')
      .update({
        access_token_vault_id: newAccessVaultId,
        refresh_token_vault_id: newRefreshVaultId,
        token_expires_at: tokens.expires_at,
      })
      .eq('id', source.id)
      .eq('token_expires_at', previousExpiresAt)
      .select('access_token_vault_id')
      .maybeSingle();

    if (!updated) {
      // Another worker won the race. Read their token.
      const { data: raceWinner } = await db
        .from('connected_sources')
        .select('access_token_vault_id')
        .eq('id', source.id)
        .single();
      const accessToken = await readVaultToken(db, raceWinner!.access_token_vault_id);
      return { accessToken, refreshed: false };
    }

    return { accessToken: tokens.access_token, refreshed: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isInvalidGrant = message.includes('invalid_grant') || message.includes('401');

    if (isInvalidGrant) {
      await db
        .from('connected_sources')
        .update({
          status: 'error',
          status_message: `refresh_token_invalid: ${extractErrorCode(message)}`,
        })
        .eq('id', source.id);
      throw new TokenRefreshPermanentError(source.id, source.provider, message);
    }
    throw new TokenRefreshTransientError(source.id, source.provider, message);
  }
}

function needsRefresh(expiresAt: string | null, skewSeconds: number): boolean {
  if (!expiresAt) return true;
  const expiresMs = new Date(expiresAt).getTime();
  return Date.now() >= expiresMs - skewSeconds * 1000;
}

async function readVaultToken(
  db: ReturnType<typeof getSupabase>,
  vaultId: string | null,
): Promise<string> {
  if (!vaultId) throw new Error('No vault ID for token');
  const { data, error } = await db.rpc('vault_read_secret', { secret_id: vaultId });
  if (error || !data) throw new Error(`Failed to read vault secret ${vaultId}: ${error?.message}`);
  return data as string;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_at: string;
}

async function exchangeRefreshToken(
  provider: Provider,
  refreshToken: string,
): Promise<TokenResponse> {
  const tokenUrl = PROVIDER_TOKEN_URLS[provider];
  const envKeys = PROVIDER_ENV_KEYS[provider];
  const clientId = process.env[envKeys.clientIdEnv];
  const clientSecret = process.env[envKeys.clientSecretEnv];
  if (!clientId || !clientSecret) {
    throw new Error(
      `OAuth creds not configured for ${provider} (missing ${envKeys.clientIdEnv} or ${envKeys.clientSecretEnv})`,
    );
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${res.status} ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as Record<string, unknown>;
  const expiresIn = Number(data.expires_in ?? 3600);
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

  return {
    access_token: data.access_token as string,
    refresh_token: data.refresh_token as string | undefined,
    expires_at: expiresAt,
  };
}

function extractErrorCode(message: string): string {
  const match = message.match(
    /\b(invalid_grant|invalid_client|unauthorized_client|access_denied)\b/,
  );
  return match?.[1] ?? 'unknown';
}

export class TokenRefreshPermanentError extends Error {
  constructor(
    public sourceId: string,
    public provider: string,
    message: string,
  ) {
    super(`Permanent refresh failure for ${provider} source ${sourceId}: ${message}`);
    this.name = 'TokenRefreshPermanentError';
  }
}

export class TokenRefreshTransientError extends Error {
  constructor(
    public sourceId: string,
    public provider: string,
    message: string,
  ) {
    super(`Transient refresh failure for ${provider} source ${sourceId}: ${message}`);
    this.name = 'TokenRefreshTransientError';
  }
}
