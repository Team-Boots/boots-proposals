import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import {
  PROVIDER_KEYS,
  PROVIDERS,
  isProviderEnabled,
  isIntegrationsAllowedForOrg,
} from '@/lib/integrations/providers';
import type { ProviderSummary } from '@/lib/integrations/types';

export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  if (!isIntegrationsAllowedForOrg(ctx.orgId)) {
    const providers: ProviderSummary[] = PROVIDER_KEYS.map((key) => ({
      provider: key,
      displayName: PROVIDERS[key].displayName,
      status: 'not_connected',
      statusMessage: null,
      lastSyncedAt: null,
      connectedAt: null,
      itemsCount: 0,
      oauthConfigured: false,
      enabled: false,
    }));
    return NextResponse.json({ providers, availableForOrg: false });
  }

  const supabase = await createSupabaseServer();

  const { data: rows, error } = await supabase
    .from('connected_sources')
    .select('id, provider, status, status_message, last_synced_at, created_at')
    .eq('org_id', ctx.orgId)
    .in('status', ['pending', 'active', 'error', 'expired'])
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[api/integrations] select failed:', error.message);
    return NextResponse.json({ error: 'Failed to load integrations' }, { status: 500 });
  }

  const byProvider = new Map<string, (typeof rows)[number]>();
  for (const row of rows ?? []) {
    if (!byProvider.has(row.provider)) byProvider.set(row.provider, row);
  }

  const activeSourceIds = (rows ?? [])
    .filter((r) => r.status === 'active')
    .map((r) => r.id);

  const countsBySource = new Map<string, number>();
  if (activeSourceIds.length > 0) {
    const { data: docs, error: docsErr } = await supabase
      .from('source_documents')
      .select('source_id')
      .eq('org_id', ctx.orgId)
      .in('source_id', activeSourceIds);

    if (docsErr) {
      console.error('[api/integrations] source_documents count failed:', docsErr.message);
    } else {
      for (const d of docs ?? []) {
        if (!d.source_id) continue;
        countsBySource.set(d.source_id, (countsBySource.get(d.source_id) ?? 0) + 1);
      }
    }
  }

  const providers: ProviderSummary[] = PROVIDER_KEYS.map((key) => {
    const row = byProvider.get(key);
    const cfg = PROVIDERS[key];
    const oauthConfigured =
      !!process.env[cfg.clientIdEnv]?.trim() &&
      !!process.env[cfg.clientSecretEnv]?.trim();

    return {
      provider: key,
      displayName: cfg.displayName,
      status: (row?.status as ProviderSummary['status']) ?? 'not_connected',
      statusMessage: row?.status_message ?? null,
      lastSyncedAt: row?.last_synced_at ?? null,
      connectedAt: row?.created_at ?? null,
      itemsCount: row?.id ? (countsBySource.get(row.id) ?? 0) : 0,
      oauthConfigured,
      enabled: isProviderEnabled(key),
    };
  });

  return NextResponse.json({ providers, availableForOrg: true });
}
