import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { id: proposalId } = await params;

  const supabase = await createSupabaseServer();

  // Verify the proposal belongs to this org
  const { data: proposal } = await supabase
    .from('proposals')
    .select('id')
    .eq('id', proposalId)
    .eq('org_id', ctx.orgId)
    .maybeSingle();

  if (!proposal) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  const admin = supabaseAdmin();

  // Mark the proposal as failed so the brain stops processing
  const { error: proposalError } = await admin
    .from('proposals')
    .update({ brain_status: 'failed' })
    .eq('id', proposalId);

  if (proposalError) {
    return NextResponse.json({ error: safeError(proposalError) }, { status: 500 });
  }

  // Update the agent_run status
  const { data: latestRun } = await admin
    .from('agent_runs')
    .select('id')
    .eq('proposal_id', proposalId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestRun) {
    await admin
      .from('agent_runs')
      .update({
        status: 'failed',
        current_step: 'Stopped by user.',
        resume_from: null,
      })
      .eq('id', latestRun.id);
  }

  return NextResponse.json({ status: 'stopped' });
}
