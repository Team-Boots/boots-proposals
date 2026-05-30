import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { finalizeRunIfAllDecided } from '@/lib/intel/finalize-run';

// POST /api/client-intel/findings/[id]/approve — approve a single finding.
// RLS scopes by intel_run join so this is safely org-isolated.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('client_intel_findings')
    .update({
      approved_at: new Date().toISOString(),
      approved_by: ctx.userId,
      rejected_at: null,
    })
    .eq('id', id)
    .select('id, intel_run_id')
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: safeError(error, 'Finding not found') },
      { status: 404 },
    );
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client_intel.finding_approved',
    actorScope: 'user',
    resourceType: 'client_intel_finding',
    resourceId: id,
    metadata: { intel_run_id: data.intel_run_id },
    request,
  });

  const { finalized } = await finalizeRunIfAllDecided({
    supabase,
    runId: data.intel_run_id,
    orgId: ctx.orgId,
    userId: ctx.userId,
  });

  return NextResponse.json({ id: data.id, approved: true, run_finalized: finalized });
}
