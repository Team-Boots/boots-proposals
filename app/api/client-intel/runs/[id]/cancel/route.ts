import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

// Statuses that cannot be cancelled: terminal or human-review pause point.
// awaiting_review is excluded because the user has the approve/reject UI for it.
const NON_CANCELLABLE_STATUSES = new Set(['complete', 'failed', 'awaiting_review']);

// POST /api/client-intel/runs/[id]/cancel — flip a non-terminal run to failed
// so the worker stops bleeding API spend and the UI's poll loop terminates.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: run, error: runErr } = await supabase
    .from('client_intel_runs')
    .select('id, org_id, status')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();
  if (runErr || !run) {
    return NextResponse.json({ error: safeError(runErr, 'Run not found') }, { status: 404 });
  }

  if (NON_CANCELLABLE_STATUSES.has(run.status)) {
    return NextResponse.json(
      { error: `Run cannot be cancelled in status '${run.status}'` },
      { status: 400 },
    );
  }

  const nowIso = new Date().toISOString();
  const { error: updateErr } = await supabase
    .from('client_intel_runs')
    .update({
      status: 'failed',
      error_text: 'cancelled by user',
      updated_at: nowIso,
    })
    .eq('id', id)
    .eq('org_id', ctx.orgId);
  if (updateErr) {
    return NextResponse.json(
      { error: safeError(updateErr, 'Failed to cancel run') },
      { status: 500 },
    );
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client_intel.run_cancelled',
    actorScope: 'user',
    resourceType: 'client_intel_run',
    resourceId: id,
    metadata: { previous_status: run.status },
    request,
  });

  return NextResponse.json({ id, cancelled: true });
}
