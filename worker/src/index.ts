import http from 'node:http';
import { initSentry, Sentry } from './sentry';
import { getConfig } from './config';
import { claimNextJob, getJob, writeResult, writeError, markCancelled, sanitizeErrorForUser, shouldRetry, requeueForRetry } from './jobs';
import type { HandlerResult } from './types';
import { isKillSwitchActive, getActiveKillSwitchLevel, isJobCancelled } from './kill-switch';
import { writeWorkerAuditLog } from './audit-log';
import { upsertClientIntelligence } from './client-intelligence';
import { handleGenerateProposal } from './handlers/generate-proposal';
import { handleParseReadme } from './handlers/parse-readme';
import { handleExtractText } from './handlers/extract-text';
import { handleGenerateContract } from './handlers/generate-contract';
import { logger } from './logger';

initSentry();

// Health check HTTP server for uptime monitoring (UptimeRobot, Fly.io checks)
const HEALTH_PORT = Number(process.env.PORT) || 8080;
const startedAt = new Date().toISOString();

const healthServer = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: 'ok', started_at: startedAt }));
});

healthServer.listen(HEALTH_PORT, () => {
  logger.info('Health check listening', { port: HEALTH_PORT });
});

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

    let job;
    let jobType = 'unknown';
    const claimedAt = Date.now();
    try {
      job = await getJob(jobId);
      jobType = job.job_type;

      // Check kill switches before processing
      if (await isKillSwitchActive(jobId, job.org_id)) {
        await markCancelled(jobId);
        const level = await getActiveKillSwitchLevel(jobId, job.org_id);
        await writeWorkerAuditLog({
          orgId: job.org_id,
          userId: job.created_by,
          action: 'job.cancelled_by_kill_switch',
          resourceType: 'job',
          resourceId: jobId,
          metadata: { job_type: job.job_type, kill_switch_level: level },
        });
        log.info('Job cancelled due to kill switch');
        continue;
      }

      // Route to handler with timeout + mid-flight cancellation
      let handlerResult: HandlerResult;

      const handlerPromise = (async (): Promise<HandlerResult> => {
        switch (job.job_type) {
          case 'generate_proposal':
            return handleGenerateProposal(job);
          case 'parse_readme':
            return handleParseReadme(job);
          case 'extract_text':
            return handleExtractText(job);
          case 'generate_contract':
            return handleGenerateContract(job);
          default:
            throw new Error(`Unknown job type: ${job.job_type}`);
        }
      })();

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Job timed out')), config.MAX_JOB_DURATION_MS)
      );

      // Check for cancellation every 5 seconds while handler runs
      let cancelCheckStopped = false;
      const cancellationCheck = (async (): Promise<never> => {
        while (!cancelCheckStopped) {
          await sleep(5000);
          if (cancelCheckStopped) break;
          if (await isJobCancelled(jobId)) {
            throw new Error('Job was cancelled');
          }
        }
        // Never resolves — only throws or stops silently
        return new Promise<never>(() => {});
      })();

      try {
        handlerResult = await Promise.race([handlerPromise, timeoutPromise, cancellationCheck]);
      } finally {
        cancelCheckStopped = true;
      }

      await writeResult(jobId, handlerResult.data, handlerResult.tokens);
      await writeWorkerAuditLog({
        orgId: job.org_id,
        userId: job.created_by,
        action: `${job.job_type}.completed`,
        resourceType: 'job',
        resourceId: jobId,
        metadata: {
          job_type: job.job_type,
          tokens_input: handlerResult.tokens?.input ?? null,
          tokens_output: handlerResult.tokens?.output ?? null,
          duration_ms: Date.now() - claimedAt,
        },
      });

      // Track client intelligence on proposal generation
      if (job.job_type === 'generate_proposal') {
        const clientName = (handlerResult.data.client_name as string) || '';
        const projectName = (handlerResult.data.project_name as string) || '';
        await upsertClientIntelligence(job.org_id, clientName, {
          proposal_id: jobId,
          project_name: projectName,
          created_at: new Date().toISOString(),
          outcome: 'pending',
        });
      }

      log.info('Job completed successfully');
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      const { code: errorCode } = sanitizeErrorForUser(rawMessage);

      // Retry transient failures
      if (job && shouldRetry(errorCode) && job.retry_count < job.max_retries) {
        log.info('Retrying transient error', { error_code: errorCode, retry_count: job.retry_count });
        await writeWorkerAuditLog({
          orgId: job.org_id,
          userId: job.created_by,
          action: `${jobType}.retried`,
          resourceType: 'job',
          resourceId: jobId,
          metadata: {
            job_type: jobType,
            retry_count: (job.retry_count ?? 0) + 1,
            error_code: errorCode,
            duration_ms: Date.now() - claimedAt,
          },
        });
        await requeueForRetry(jobId, job.retry_count);
      } else {
        Sentry.captureException(err, { extra: { jobId, jobType } });
        log.error('Job failed', { error: rawMessage, error_code: errorCode });
        await writeError(jobId, err);
        if (job) {
          await writeWorkerAuditLog({
            orgId: job.org_id,
            userId: job.created_by,
            action: `${jobType}.failed`,
            resourceType: 'job',
            resourceId: jobId,
            metadata: {
              job_type: jobType,
              error_code: errorCode,
              duration_ms: Date.now() - claimedAt,
            },
          });
        }
      }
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
