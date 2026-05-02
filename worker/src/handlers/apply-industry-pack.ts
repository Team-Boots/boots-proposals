import { logger } from '../logger';
import { getIndustryPack } from '../lib/intel/industry-packs';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';
import { getRun, queueNextIntelJob, readRunId, setRunStatus, withRunFailure } from './intel-pipeline-helpers';

// Pass-through marker: status transition + audit-log line + pack id forwarded
// to score_intel. The actual risk-pattern matching and confidence math runs in
// score_intel against lib/intel so we can persist the deterministic confidence
// without needing risk-severity columns on client_intel_findings.
export async function handleApplyIndustryPack(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const runId = readRunId(job);
  return withRunFailure(runId, async () => {
    const run = await getRun(runId);

    await setRunStatus(runId, 'applying_pack');

    const industryPackId = (job.payload.industryPackId as string | null | undefined) ?? null;
    const pack = industryPackId ? getIndustryPack(industryPackId) : undefined;

    log.info('Industry pack stage', {
      run_id: runId,
      pack_id: pack?.id ?? null,
      requested: industryPackId,
    });

    await queueNextIntelJob(run, job, 'score_intel', industryPackId ? { industryPackId } : {});

    return { data: { runId, pack_id: pack?.id ?? null } };
  });
}
