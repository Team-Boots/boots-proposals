import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

// GET /api/client-intel/runs/[id] — poll run status + sources + findings
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: run, error: runErr } = await supabase
    .from('client_intel_runs')
    .select(
      'id, org_id, client_id, proposal_id, status, source_mode, confidence, requires_approval, approved_at, approved_by, created_at, updated_at',
    )
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .maybeSingle();
  if (runErr || !run) {
    return NextResponse.json({ error: safeError(runErr, 'Run not found') }, { status: 404 });
  }

  const [sourcesRes, findingsRes] = await Promise.all([
    supabase
      .from('client_intel_sources')
      .select('id, source_type, source_url, source_title, trust_level, fetched_at')
      .eq('intel_run_id', id)
      .order('fetched_at', { ascending: true }),
    supabase
      .from('client_intel_findings')
      .select(
        'id, category, finding, evidence, confidence, is_inferred, approved_at, approved_by, rejected_at, created_at',
      )
      .eq('intel_run_id', id)
      .order('created_at', { ascending: true }),
  ]);

  if (sourcesRes.error) {
    return NextResponse.json(
      { error: safeError(sourcesRes.error, 'Failed to load sources') },
      { status: 500 },
    );
  }
  if (findingsRes.error) {
    return NextResponse.json(
      { error: safeError(findingsRes.error, 'Failed to load findings') },
      { status: 500 },
    );
  }

  return NextResponse.json({
    run,
    sources: sourcesRes.data ?? [],
    findings: findingsRes.data ?? [],
  });
}
