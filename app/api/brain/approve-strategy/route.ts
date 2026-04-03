import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

interface StrategyOutput {
  positioning: string;
  key_themes: string[];
  pricing_strategy: string;
  risks_to_address: string[];
  tone: string;
}

function isValidStrategy(s: unknown): s is StrategyOutput {
  if (!s || typeof s !== 'object') return false;
  const obj = s as Record<string, unknown>;
  return (
    typeof obj.positioning === 'string' &&
    Array.isArray(obj.key_themes) &&
    obj.key_themes.every((t: unknown) => typeof t === 'string') &&
    typeof obj.pricing_strategy === 'string' &&
    Array.isArray(obj.risks_to_address) &&
    obj.risks_to_address.every((r: unknown) => typeof r === 'string') &&
    typeof obj.tone === 'string'
  );
}

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const { proposal_id, approved_strategy } = body;

  if (!proposal_id || typeof proposal_id !== 'string') {
    return NextResponse.json({ error: 'proposal_id is required' }, { status: 400 });
  }

  if (!isValidStrategy(approved_strategy)) {
    return NextResponse.json(
      { error: 'approved_strategy must include positioning, key_themes, pricing_strategy, risks_to_address, and tone' },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServer();

  // Verify the proposal belongs to this org
  const { data: proposal } = await supabase
    .from('proposals')
    .select('id')
    .eq('id', proposal_id)
    .eq('org_id', ctx.orgId)
    .maybeSingle();

  if (!proposal) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  // Use admin client for agent_runs — rows are created by the Python brain (service role),
  // so the user's session can't update them through RLS. We already verified proposal
  // ownership above, so this is safe.
  const admin = supabaseAdmin();

  // Find the latest agent_run for this proposal, then update by id
  const { data: latestRun } = await admin
    .from('agent_runs')
    .select('id')
    .eq('proposal_id', proposal_id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latestRun) {
    return NextResponse.json({ error: 'No agent run found for this proposal' }, { status: 404 });
  }

  const { error: runError } = await admin
    .from('agent_runs')
    .update({
      approved_strategy,
      resume_from: 'strategy',
    })
    .eq('id', latestRun.id);

  if (runError) {
    return NextResponse.json({ error: safeError(runError) }, { status: 500 });
  }

  // Re-queue the proposal so the Python poll loop picks it up
  const { error: proposalError } = await supabase
    .from('proposals')
    .update({ brain_status: 'queued' })
    .eq('id', proposal_id)
    .eq('org_id', ctx.orgId);

  if (proposalError) {
    return NextResponse.json({ error: safeError(proposalError) }, { status: 500 });
  }

  return NextResponse.json({ status: 'resumed' });
}
