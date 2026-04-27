import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { isProviderKey, PROVIDER_KEYS } from '@/lib/integrations/providers';

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const { provider } = await context.params;
  if (!isProviderKey(provider)) {
    return NextResponse.json(
      {
        error: `Invalid provider: ${provider}. Supported: ${PROVIDER_KEYS.join(', ')}`,
      },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServer();

  const { data: row, error: selectErr } = await supabase
    .from('connected_sources')
    .select('id, status')
    .eq('org_id', ctx.orgId)
    .eq('provider', provider)
    .in('status', ['pending', 'active', 'error', 'expired'])
    .maybeSingle();

  if (selectErr) {
    console.error('[api/integrations/disconnect] select failed:', selectErr.message);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }

  if (!row) {
    return NextResponse.json({ error: 'Not connected' }, { status: 404 });
  }

  // `connected_sources_unique_active` enforces UNIQUE (org_id, provider, status),
  // so a prior 'revoked' row from an earlier disconnect cycle would collide with
  // this UPDATE. Clear it first — the newer disconnect supersedes it.
  const { error: cleanupErr } = await supabase
    .from('connected_sources')
    .delete()
    .eq('org_id', ctx.orgId)
    .eq('provider', provider)
    .eq('status', 'revoked');

  if (cleanupErr) {
    console.error('[api/integrations/disconnect] cleanup failed:', cleanupErr.message);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }

  const { error: updateErr } = await supabase
    .from('connected_sources')
    .update({
      status: 'revoked',
      status_message: 'disconnected_by_user',
      access_token_vault_id: null,
      refresh_token_vault_id: null,
      oauth_state: null,
      token_expires_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .eq('org_id', ctx.orgId);

  if (updateErr) {
    console.error('[api/integrations/disconnect] update failed:', updateErr.message);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, provider });
}
