import { NextRequest } from 'next/server';
import { getSessionContext } from '@/lib/auth-helpers';
import { supabaseAdmin } from '@/lib/supabase';
import {
  getProviderConfig,
  isProviderKey,
} from '@/lib/integrations/providers';
import { storeTokenInVault } from '@/lib/integrations/vault';
import { exchangeCodeForTokens } from '@/lib/integrations/oauth-exchange';
import { extractErrorCode } from '@/lib/integrations/error-codes';

const STATE_TTL_MS = 10 * 60 * 1000;

function settingsRedirect(
  appUrl: string,
  params: Record<string, string>,
): Response {
  const url = new URL('/settings/integrations', appUrl);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return Response.redirect(url.toString(), 302);
}

/**
 * Write a sanitized status message to `connected_sources.status_message`.
 *
 * `stage` is a stable, developer-controlled token (e.g. `exchange_failed`).
 * `err`, if present, is passed through `extractErrorCode` to pull only a
 * known code word (e.g. `invalid_grant`) from the raw message — raw upstream
 * error bodies never reach the DB.
 *
 * Raw `err.message` is still surfaced via `console.error` at each call site
 * so operators can diagnose via Vercel logs.
 */
async function markSourceError(
  sourceId: string,
  stage: string,
  err?: unknown,
): Promise<void> {
  const code = err
    ? extractErrorCode(err instanceof Error ? err.message : String(err))
    : 'unknown';
  await supabaseAdmin()
    .from('connected_sources')
    .update({
      status: 'error',
      status_message: `${stage}:${code}`,
      oauth_state: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sourceId);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin;

  const { provider } = await context.params;
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const providerError = url.searchParams.get('error');

  if (!isProviderKey(provider)) {
    return settingsRedirect(appUrl, {
      error: 'invalid_provider',
      provider,
    });
  }

  const ctx = await getSessionContext();
  if (!ctx) {
    return Response.redirect(new URL('/login', appUrl).toString(), 302);
  }

  if (providerError) {
    // Map external OAuth error to a known allowlist — never forward raw
    // provider strings to the UI, which could reflect attacker-controlled input.
    const OAUTH_ERRORS: Record<string, string> = {
      access_denied: 'access_denied',
      server_error: 'server_error',
      temporarily_unavailable: 'temporarily_unavailable',
    };
    return settingsRedirect(appUrl, {
      error: OAUTH_ERRORS[providerError] ?? 'provider_error',
      provider,
    });
  }

  if (!code || !state) {
    return settingsRedirect(appUrl, { error: 'missing_params', provider });
  }

  const supabase = supabaseAdmin();

  const { data: pending, error: lookupErr } = await supabase
    .from('connected_sources')
    .select('id, org_id, provider, updated_at')
    .eq('oauth_state', state)
    .eq('status', 'pending')
    .maybeSingle();

  if (lookupErr || !pending) {
    return settingsRedirect(appUrl, { error: 'invalid_state', provider });
  }

  const row = pending as {
    id: string;
    org_id: string;
    provider: string;
    updated_at: string;
  };

  if (row.provider !== provider) {
    return settingsRedirect(appUrl, { error: 'provider_mismatch', provider });
  }

  if (row.org_id !== ctx.orgId) {
    return settingsRedirect(appUrl, { error: 'cross_org', provider });
  }

  if (Date.now() - new Date(row.updated_at).getTime() > STATE_TTL_MS) {
    await markSourceError(row.id, 'state_expired');
    return settingsRedirect(appUrl, { error: 'state_expired', provider });
  }

  const cfg = getProviderConfig(provider);
  const redirectUri = `${appUrl.replace(/\/$/, '')}/api/integrations/${provider}/callback`;

  let tokens;
  try {
    tokens = await exchangeCodeForTokens(provider, code, redirectUri);
  } catch (err) {
    console.error('[integrations/callback] token exchange failed', {
      provider,
      source_id: row.id,
      error: (err as Error).message,
    });
    await markSourceError(row.id, 'exchange_failed', err);
    return settingsRedirect(appUrl, { error: 'exchange_failed', provider });
  }

  let accessVaultId: string;
  let refreshVaultId: string | null = null;
  try {
    accessVaultId = await storeTokenInVault(
      tokens.accessToken,
      `${provider}-access:${row.org_id}`,
    );
    if (tokens.refreshToken) {
      refreshVaultId = await storeTokenInVault(
        tokens.refreshToken,
        `${provider}-refresh:${row.org_id}`,
      );
    }
  } catch (err) {
    console.error('[integrations/callback] vault write failed', {
      provider,
      source_id: row.id,
      error: (err as Error).message,
    });
    await markSourceError(row.id, 'vault_failed', err);
    return settingsRedirect(appUrl, { error: 'vault_failed', provider });
  }

  const tokenExpiresAt =
    tokens.expiresInSec != null
      ? new Date(Date.now() + tokens.expiresInSec * 1000).toISOString()
      : null;

  const { error: activateErr } = await supabase
    .from('connected_sources')
    .update({
      status: 'active',
      oauth_state: null,
      access_token_vault_id: accessVaultId,
      refresh_token_vault_id: refreshVaultId,
      scopes: tokens.scopes,
      token_expires_at: tokenExpiresAt,
      mcp_server_url: cfg.mcpServerUrl,
      last_synced_at: null,
      status_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', row.id);

  if (activateErr) {
    console.error('[integrations/callback] activate failed', {
      provider,
      source_id: row.id,
      error: activateErr.message,
    });
    await markSourceError(row.id, 'activate_failed', activateErr);
    return settingsRedirect(appUrl, { error: 'activate_failed', provider });
  }

  const { data: jobRow, error: jobErr } = await supabase
    .from('ingestion_jobs')
    .insert({
      org_id: row.org_id,
      source_id: row.id,
      job_type: 'full_sync',
      status: 'queued',
    })
    .select('id')
    .single();

  if (jobErr || !jobRow) {
    console.error('[integrations/callback] job insert failed', {
      provider,
      source_id: row.id,
      error: jobErr?.message ?? 'unknown',
    });
    await markSourceError(row.id, 'job_failed', jobErr);
    return settingsRedirect(appUrl, { error: 'job_failed', provider });
  }

  const { error: enqueueErr } = await supabase.rpc('ingestion_enqueue', {
    queue_name: 'ingestion_queue',
    payload: {
      source_id: row.id,
      job_id: (jobRow as { id: string }).id,
      provider,
      org_id: row.org_id,
    },
  });

  if (enqueueErr) {
    console.error('[integrations/callback] enqueue failed', {
      provider,
      source_id: row.id,
      error: enqueueErr.message,
    });
    await markSourceError(row.id, 'enqueue_failed', enqueueErr);
    return settingsRedirect(appUrl, { error: 'enqueue_failed', provider });
  }

  return settingsRedirect(appUrl, { connected: provider });
}
