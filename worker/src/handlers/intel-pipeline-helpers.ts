import { getSupabase } from '../db';
import type { Job } from '../jobs';

export type IntelJobType =
  | 'collect_sources'
  | 'extract_intel'
  | 'apply_industry_pack'
  | 'score_intel'
  | 'await_human_review'
  | 'write_memory';

export type IntelRunStatus =
  | 'pending'
  | 'collecting'
  | 'extracting'
  | 'applying_pack'
  | 'scoring'
  | 'awaiting_review'
  | 'writing_memory'
  | 'complete'
  | 'failed';

export interface IntelRun {
  id: string;
  org_id: string;
  client_id: string | null;
  proposal_id: string | null;
  status: IntelRunStatus;
  source_mode: string;
  confidence: number;
  requires_approval: boolean;
}

export function readRunId(job: Job): string {
  const runId = job.payload.runId;
  if (typeof runId !== 'string' || runId.length === 0) {
    throw new Error('Missing runId in job payload');
  }
  return runId;
}

export async function getRun(runId: string): Promise<IntelRun> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('client_intel_runs')
    .select('id, org_id, client_id, proposal_id, status, source_mode, confidence, requires_approval')
    .eq('id', runId)
    .single();
  if (error || !data) {
    throw new Error(`client_intel_run ${runId} not found: ${error?.message ?? 'no data'}`);
  }
  return data as IntelRun;
}

// Refuses to overwrite a run already in 'failed' (e.g. user-cancelled). The
// next handler call will throw → withRunFailure catches → pipeline stops.
// Without this, a cancel that lands mid-pipeline gets silently overwritten by
// the next handler's status update — leaving a row with status='awaiting_review'
// but error_text='cancelled by user' (the bug PR #262 caught in smoke testing).
export async function setRunStatus(runId: string, status: IntelRunStatus): Promise<void> {
  const supabase = getSupabase();
  const { error, data } = await supabase
    .from('client_intel_runs')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', runId)
    .neq('status', 'failed')
    .select('id');
  if (error) {
    throw new Error(`Failed to set run ${runId} status to ${status}: ${error.message}`);
  }
  if (!data || data.length === 0) {
    throw new Error(`Run ${runId} is already failed; aborting pipeline`);
  }
}

export async function withRunFailure<T>(
  runId: string,
  fn: () => Promise<T>,
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const supabase = getSupabase();
    // Only mark failed if the row isn't already failed. Preserves the user's
    // "cancelled by user" error_text when a cancel landed mid-pipeline and
    // the next handler's setRunStatus threw "already failed; aborting".
    await supabase
      .from('client_intel_runs')
      .update({ status: 'failed', error_text: message, updated_at: new Date().toISOString() })
      .eq('id', runId)
      .neq('status', 'failed');
    throw err;
  }
}

export async function queueNextIntelJob(
  run: IntelRun,
  job: Job,
  jobType: IntelJobType,
  extraPayload: Record<string, unknown> = {},
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('jobs').insert({
    org_id: run.org_id,
    created_by: job.created_by,
    job_type: jobType,
    payload: { runId: run.id, ...extraPayload },
  });
  if (error) {
    throw new Error(`Failed to queue ${jobType} job for run ${run.id}: ${error.message}`);
  }
}
