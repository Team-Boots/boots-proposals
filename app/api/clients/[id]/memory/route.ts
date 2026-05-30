import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

export interface ClientMemoryRow {
  id: string;
  memory_type: string;
  label: string | null;
  value: unknown;
  source_intel_finding_id: string | null;
  approved_at: string;
  approved_by: string | null;
  created_at: string;
}

export interface ClientMemoryResponse {
  memory: ClientMemoryRow[];
}

// GET /api/clients/[id]/memory — approved client_memory rows for the client.
// Org-scoped via active_org_id() RLS on client_memory; we still filter explicitly
// for a clean 404 path when the client isn't in the caller's org.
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
    .select('id')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();
  if (clientErr || !client) {
    return NextResponse.json(
      { error: safeError(clientErr, 'Client not found') },
      { status: 404 }
    );
  }

  const { data, error } = await supabase
    .from('client_memory')
    .select(
      'id, memory_type, label, value, source_intel_finding_id, approved_at, approved_by, created_at'
    )
    .eq('client_id', id)
    .eq('org_id', ctx.orgId)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: safeError(error, 'Failed to load client memory') },
      { status: 500 }
    );
  }

  const body: ClientMemoryResponse = {
    memory: (data ?? []) as ClientMemoryRow[],
  };
  return NextResponse.json(body);
}
