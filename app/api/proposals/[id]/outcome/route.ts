import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { supabaseAdmin } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

const VALID_OUTCOMES = ['won', 'lost', 'pending'] as const;
type Outcome = (typeof VALID_OUTCOMES)[number];

// PATCH /api/proposals/[id]/outcome
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const { outcome } = body as { outcome?: string };

  if (!outcome || !VALID_OUTCOMES.includes(outcome as Outcome)) {
    return NextResponse.json(
      { error: `Invalid outcome. Must be one of: ${VALID_OUTCOMES.join(', ')}` },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServer();

  // Get the proposal to verify ownership and get client_name
  const { data: proposal, error: fetchError } = await supabase
    .from('proposals')
    .select('id, org_id, client_name')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError || !proposal) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  // Update deal_outcome on the proposal
  const { error: updateError } = await supabase
    .from('proposals')
    .update({ deal_outcome: outcome })
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (updateError) {
    return NextResponse.json({ error: safeError(updateError) }, { status: 500 });
  }

  // Update matching deal_history entry in client_intelligence (via admin for complex JSONB)
  if (proposal.client_name) {
    const admin = supabaseAdmin();
    await admin.rpc('update_deal_outcome', {
      p_org_id: ctx.orgId,
      p_proposal_id: id,
      p_outcome: outcome,
    }).then(({ error }) => {
      if (error) {
        // Non-fatal: proposal outcome is already saved
        console.warn('Failed to update client_intelligence deal_history:', error.message);
      }
    });
  }

  return NextResponse.json({ success: true, outcome });
}
