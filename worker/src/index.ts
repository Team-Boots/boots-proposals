import { initSentry, Sentry } from './sentry';
import { getConfig } from './config';
import { claimNextJob, getJob, writeResult, writeError, markCancelled } from './jobs';
import { isKillSwitchActive } from './kill-switch';
import { handleGenerateProposal } from './handlers/generate-proposal';
import { handleParseReadme } from './handlers/parse-readme';
import { handleExtractText } from './handlers/extract-text';
import { handleGenerateContract } from './handlers/generate-contract';
import { logger } from './logger';

initSentry();

let shuttingDown = false;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const config = getConfig();
  logger.info('Worker starting', { poll_interval_ms: config.POLL_INTERVAL_MS });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully');
    shuttingDown = true;
  });
  process.on('SIGINT', () => {
    logger.info('SIGINT received, shutting down gracefully');
    shuttingDown = true;
  });

  while (!shuttingDown) {
    const jobId = await claimNextJob();

    if (!jobId) {
      await sleep(config.POLL_INTERVAL_MS);
      continue;
    }

    const log = logger.forJob(jobId);
    log.info('Job claimed');

    let jobType = 'unknown';
    try {
      const job = await getJob(jobId);
      jobType = job.job_type;

      // Check kill switches before processing
      if (await isKillSwitchActive(jobId, job.org_id)) {
        await markCancelled(jobId);
        log.info('Job cancelled due to kill switch');
        continue;
      }

      // Route to handler
      let result: Record<string, unknown>;
      switch (job.job_type) {
        case 'generate_proposal':
          result = await handleGenerateProposal(job);
          break;
        case 'parse_readme':
          result = await handleParseReadme(job);
          break;
        case 'extract_text':
          result = await handleExtractText(job);
          break;
        case 'generate_contract':
          result = await handleGenerateContract(job);
          break;
        default:
          throw new Error(`Unknown job type: ${job.job_type}`);
      }

      await writeResult(jobId, result);
      log.info('Job completed successfully');
    } catch (err) {
      Sentry.captureException(err, { extra: { jobId, jobType } });
      log.error('Job failed', { error: err instanceof Error ? err.message : String(err) });
      await writeError(jobId, err);
    }
  }

  logger.info('Worker stopped');
}

main().catch(async (err) => {
  Sentry.captureException(err);
  await Sentry.flush(2000);
  logger.error('Worker crashed', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
