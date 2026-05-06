import { getSupabase } from '../db';
import { logger } from '../logger';

// Worker-side helper that INSERTs a row into public.job_events. Web subscribes
// via Supabase Realtime in lib/jobs/useJobEvents.ts to render live narration.
//
// Failure semantics: swallow + warn. Losing a progress row degrades the UI
// (a missing narration line) but must NEVER fail an extraction or other job.
// The job-status table remains the source of truth for completion.
export async function emitProgress(
  jobId: string,
  orgId: string,
  agent: string,
  message: string,
  evidence: string | null = null,
): Promise<void> {
  try {
    const { error } = await getSupabase()
      .from('job_events')
      .insert({ job_id: jobId, org_id: orgId, agent, message, evidence });
    if (error) {
      logger.warn('emit-progress insert failed', {
        job_id: jobId,
        agent,
        error: error.message,
      });
    }
  } catch (err) {
    logger.warn('emit-progress threw', {
      job_id: jobId,
      agent,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
