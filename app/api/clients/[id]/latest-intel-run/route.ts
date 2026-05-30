import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

export interface LatestIntelRunPayload {
  id: string;
  status: string;
  source_mode: string | null;
  confidence: number | null;
  requires_approval: boolean;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LatestIntelRunResponse {
  run: LatestIntelRunPayload | null;
}

// GET /api/clients/[id]/latest-intel-run — the most recent client_intel_run
// for this client (used by the run-state chip in ClientIntelSection).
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
    .from('client_intel_runs')
    .select(
      'id, status, source_mode, confidence, requires_approval, approved_at, created_at, updated_at'
    )
    .eq('client_id', id)
    .eq('org_id', ctx.orgId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: safeError(error, 'Failed to load latest run') },
      { status: 500 }
    );
  }

  const body: LatestIntelRunResponse = {
    run: (data as LatestIntelRunPayload | null) ?? null,
  };
  return NextResponse.json(body);
}
