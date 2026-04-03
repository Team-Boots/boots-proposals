import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { id } = await params;

  const supabase = await createSupabaseServer();

  // Get the latest agent_run for this proposal (scoped to org via RLS)
  const { data: agentRun } = await supabase
    .from('agent_runs')
    .select('status, current_step, needs_human_review, updated_at, internal_log, failed_step, cached_writer_output, strategy_output, approved_strategy')
    .eq('proposal_id', id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  // Also fetch brain_status from proposals as secondary signal
  const { data: proposal } = await supabase
    .from('proposals')
    .select('brain_status')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .maybeSingle();

  return NextResponse.json({
    agent_run: agentRun ?? null,
    brain_status: proposal?.brain_status ?? null,
  });
}
