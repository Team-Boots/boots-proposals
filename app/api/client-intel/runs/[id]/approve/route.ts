import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

// POST /api/client-intel/runs/[id]/approve — auto-approve any pending findings
// in the run, mark the run approved, and queue write_memory.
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

  if (run.status === 'complete') {
    return NextResponse.json({ error: 'Run is already complete' }, { status: 400 });
  }

  const nowIso = new Date().toISOString();

  // Auto-approve any findings still pending (no approved_at, no rejected_at)
  const { data: autoApproved, error: autoErr } = await supabase
    .from('client_intel_findings')
    .update({ approved_at: nowIso, approved_by: ctx.userId })
    .eq('intel_run_id', id)
    .is('approved_at', null)
    .is('rejected_at', null)
    .select('id');
  if (autoErr) {
    return NextResponse.json(
      { error: safeError(autoErr, 'Failed to auto-approve findings') },
      { status: 500 },
    );
  }

  const { error: runUpdateErr } = await supabase
    .from('client_intel_runs')
    .update({
      approved_at: nowIso,
      approved_by: ctx.userId,
      updated_at: nowIso,
    })
    .eq('id', id);
  if (runUpdateErr) {
    return NextResponse.json(
      { error: safeError(runUpdateErr, 'Failed to mark run approved') },
      { status: 500 },
    );
  }

  const { error: jobErr } = await supabase.from('jobs').insert({
    org_id: ctx.orgId,
    created_by: ctx.userId,
    job_type: 'write_memory',
    payload: { runId: id },
  });
  if (jobErr) {
    return NextResponse.json(
      { error: safeError(jobErr, 'Failed to queue write_memory job') },
      { status: 500 },
    );
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client_intel.run_approved',
    actorScope: 'user',
    resourceType: 'client_intel_run',
    resourceId: id,
    metadata: { auto_approved_findings: (autoApproved ?? []).length },
    request,
  });

  return NextResponse.json({
    id,
    approved: true,
    auto_approved_findings: (autoApproved ?? []).length,
  });
}
