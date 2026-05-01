import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

export interface ClientIntelligencePayload {
  id: string;
  client_id: string | null;
  client_name: string;
  psychographics: Record<string, unknown> | null;
  deal_history: unknown[] | null;
  updated_at: string | null;
  source_id: string | null;
}

export interface ProspectIntelligencePayload {
  id: string;
  prospect_name: string;
  website_url: string | null;
  profile: Record<string, unknown> | null;
  cached_at: string | null;
}

export interface IntelligenceResponse {
  client_intelligence: ClientIntelligencePayload | null;
  prospect_intelligence: ProspectIntelligencePayload | null;
}

// GET /api/clients/[id]/intelligence — Read-only client intel dossier.
// Returns client_intelligence (matched on client_id) and, when no client row
// exists, prospect_intelligence matched on the client's name. Both are nullable.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: client, error: clientErr } = await supabase
    .from('clients')
    .select('id, name')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (clientErr || !client) {
    return NextResponse.json(
      { error: safeError(clientErr, 'Client not found') },
      { status: 404 }
    );
  }

  const [intelRes, prospectRes] = await Promise.allSettled([
    supabase
      .from('client_intelligence')
      .select('id, client_id, client_name, psychographics, deal_history, updated_at, source_id')
      .eq('client_id', id)
      .eq('org_id', ctx.orgId)
      .maybeSingle(),
    supabase
      .from('prospect_intelligence')
      .select('id, prospect_name, website_url, profile, cached_at')
      .eq('prospect_name', client.name)
      .eq('org_id', ctx.orgId)
      .maybeSingle(),
  ]);

  const client_intelligence =
    intelRes.status === 'fulfilled' && !intelRes.value.error
      ? (intelRes.value.data as ClientIntelligencePayload | null)
      : null;

  const prospect_intelligence =
    prospectRes.status === 'fulfilled' && !prospectRes.value.error
      ? (prospectRes.value.data as ProspectIntelligencePayload | null)
      : null;

  const body: IntelligenceResponse = {
    client_intelligence,
    prospect_intelligence,
  };

  return NextResponse.json(body);
}
