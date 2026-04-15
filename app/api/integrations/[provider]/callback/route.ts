import { NextRequest } from 'next/server';
import { getSessionContext } from '@/lib/auth-helpers';
import { supabaseAdmin } from '@/lib/supabase';
import {
  getProviderConfig,
  isProviderKey,
} from '@/lib/integrations/providers';
import { storeTokenInVault } from '@/lib/integrations/vault';
import { exchangeCodeForTokens } from '@/lib/integrations/oauth-exchange';

const STATE_TTL_MS = 10 * 60 * 1000;

function settingsRedirect(
  appUrl: string,
  params: Record<string, string>,
): Response {
  const url = new URL('/settings/integrations', appUrl);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return Response.redirect(url.toString(), 302);
}

async function markSourceError(sourceId: string, message: string): Promise<void> {
  await supabaseAdmin()
    .from('connected_sources')
    .update({
      status: 'error',
      status_message: message,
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
    return settingsRedirect(appUrl, {
      error: providerError === 'access_denied' ? 'access_denied' : providerError,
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
    await markSourceError(row.id, 'State token expired before callback.');
    return settingsRedirect(appUrl, { error: 'state_expired', provider });
  }

  const cfg = getProviderConfig(provider);
  const redirectUri = `${appUrl.replace(/\/$/, '')}/api/integrations/${provider}/callback`;

  let tokens;
  try {
    tokens = await exchangeCodeForTokens(provider, code, redirectUri);
  } catch (err) {
    await markSourceError(row.id, `Token exchange failed: ${(err as Error).message}`);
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
    await markSourceError(row.id, `Vault write failed: ${(err as Error).message}`);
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
    await markSourceError(row.id, `Activate failed: ${activateErr.message}`);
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
    await markSourceError(row.id, `Job insert failed: ${jobErr?.message ?? 'unknown'}`);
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
    await markSourceError(row.id, `Enqueue failed: ${enqueueErr.message}`);
    return settingsRedirect(appUrl, { error: 'enqueue_failed', provider });
  }

  return settingsRedirect(appUrl, { connected: provider });
}
