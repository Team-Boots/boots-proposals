import type { createSupabaseServer } from '@/lib/supabase';

type SupabaseServer = Awaited<ReturnType<typeof createSupabaseServer>>;

interface FinalizeArgs {
  supabase: SupabaseServer;
  runId: string;
  orgId: string;
  userId: string;
}

interface FinalizeResult {
  finalized: boolean;
  pendingCount: number;
}

// If every finding in the run has been decided (approved or rejected) and the
// run isn't already finalized, mark it approved and queue write_memory so
// per-finding decisions land in client_memory the same as Approve-all does.
export async function finalizeRunIfAllDecided({
  supabase,
  runId,
  orgId,
  userId,
}: FinalizeArgs): Promise<FinalizeResult> {
  const { data: run, error: runErr } = await supabase
    .from('client_intel_runs')
    .select('id, status, approved_at')
    .eq('id', runId)
    .eq('org_id', orgId)
    .single();
  if (runErr || !run) return { finalized: false, pendingCount: 0 };
  if (run.approved_at != null || run.status === 'complete') {
    return { finalized: false, pendingCount: 0 };
  }

  const { count, error: countErr } = await supabase
    .from('client_intel_findings')
    .select('id', { count: 'exact', head: true })
    .eq('intel_run_id', runId)
    .is('approved_at', null)
    .is('rejected_at', null);
  if (countErr) return { finalized: false, pendingCount: 0 };
  const pendingCount = count ?? 0;
  if (pendingCount > 0) return { finalized: false, pendingCount };

  const nowIso = new Date().toISOString();
  const { error: runUpdateErr } = await supabase
    .from('client_intel_runs')
    .update({ approved_at: nowIso, approved_by: userId, updated_at: nowIso })
    .eq('id', runId)
    .is('approved_at', null);
  if (runUpdateErr) return { finalized: false, pendingCount: 0 };

  const { error: jobErr } = await supabase.from('jobs').insert({
    org_id: orgId,
    created_by: userId,
    job_type: 'write_memory',
    payload: { runId },
  });
  if (jobErr) return { finalized: false, pendingCount: 0 };

  return { finalized: true, pendingCount: 0 };
}
