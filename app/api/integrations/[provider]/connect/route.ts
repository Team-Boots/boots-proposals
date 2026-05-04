import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import {
  getProviderConfig,
  isProviderEnabled,
  isProviderKey,
  isIntegrationsAllowedForOrg,
  PROVIDER_KEYS,
} from '@/lib/integrations/providers';

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  if (!isIntegrationsAllowedForOrg(ctx.orgId)) {
    return Response.json(
      { error: 'Integrations are not available for your organization yet.' },
      { status: 403 },
    );
  }

  const { provider } = await context.params;
  if (!isProviderKey(provider)) {
    return Response.json(
      {
        error: `Invalid provider: ${provider}. Supported: ${PROVIDER_KEYS.join(', ')}`,
      },
      { status: 400 },
    );
  }

  if (!isProviderEnabled(provider)) {
    return Response.json(
      { error: `${provider} is not enabled` },
      { status: 403 },
    );
  }

  const cfg = getProviderConfig(provider);

  const clientId = process.env[cfg.clientIdEnv]?.trim();
  if (!clientId) {
    return Response.json(
      {
        error: `OAuth not configured for ${cfg.displayName} (missing ${cfg.clientIdEnv})`,
      },
      { status: 500 },
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!appUrl) {
    return Response.json(
      { error: 'NEXT_PUBLIC_APP_URL is not configured' },
      { status: 500 },
    );
  }

  const state = crypto.randomUUID();

  const supabase = await createSupabaseServer();

  const { data: existing, error: selectErr } = await supabase
    .from('connected_sources')
    .select('id, status')
    .eq('org_id', ctx.orgId)
    .eq('provider', provider)
    .in('status', ['pending', 'active'])
    .maybeSingle();

  if (selectErr) {
    return Response.json(
      { error: `Database error: ${selectErr.message}` },
      { status: 500 },
    );
  }

  if (existing?.status === 'active') {
    return Response.json(
      { error: `${cfg.displayName} is already connected for this org` },
      { status: 409 },
    );
  }

  if (existing?.status === 'pending') {
    const { error: updateErr } = await supabase
      .from('connected_sources')
      .update({
        oauth_state: state,
        connected_by: ctx.userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);

    if (updateErr) {
      return Response.json(
        { error: `Database error: ${updateErr.message}` },
        { status: 500 },
      );
    }
  } else {
    const { error: insertErr } = await supabase.from('connected_sources').insert({
      org_id: ctx.orgId,
      provider,
      display_name: cfg.displayName,
      status: 'pending',
      oauth_state: state,
      connected_by: ctx.userId,
    });

    if (insertErr) {
      return Response.json(
        { error: `Database error: ${insertErr.message}` },
        { status: 500 },
      );
    }
  }

  const redirectUri = `${appUrl.replace(/\/$/, '')}/api/integrations/${provider}/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: cfg.scopes.join(' '),
    state,
    response_type: 'code',
    ...(cfg.extraAuthParams ?? {}),
  });

  return Response.json({ authUrl: `${cfg.authUrl}?${params.toString()}` });
}
