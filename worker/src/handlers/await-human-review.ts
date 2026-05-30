import { logger } from '../logger';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';
import { readRunId, setRunStatus, withRunFailure } from './intel-pipeline-helpers';

// Pause point in the pipeline. Flips run.status to 'awaiting_review' and
// exits — the API's /findings/[id]/approve and /runs/[id]/approve routes
// resume the pipeline by queueing a write_memory job once the user has
// acted on the findings.
export async function handleAwaitHumanReview(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const runId = readRunId(job);
  return withRunFailure(runId, async () => {
    await setRunStatus(runId, 'awaiting_review');
    log.info('Run awaiting human review', { run_id: runId });

    return { data: { runId, status: 'awaiting_review' } };
  });
}
