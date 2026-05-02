import { getSupabase } from '../db';
import { logger } from '../logger';
import type { ClientIntelCategory } from '../lib/intel/types';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';
import { getRun, readRunId, setRunStatus, withRunFailure } from './intel-pipeline-helpers';

// Maps ClientIntelCategory → client_memory.memory_type.
// missing_info is excluded: incomplete data should not become approved truth.
const CATEGORY_TO_MEMORY_TYPE: Record<ClientIntelCategory, string | null> = {
  company_profile: 'company_profile',
  pain_signal: 'pain_point',
  voice: 'tone_preference',
  buying_context: 'buyer_preference',
  opportunity_fit: 'service_interest',
  risk: 'compliance_note',
  missing_info: null,
};

interface ApprovedFinding {
  id: string;
  category: string;
  finding: string;
  evidence: string | null;
  confidence: number;
  is_inferred: boolean;
  approved_at: string;
  approved_by: string;
}

export async function handleWriteMemory(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const runId = readRunId(job);
  return withRunFailure(runId, async () => {
  const run = await getRun(runId);

  await setRunStatus(runId, 'writing_memory');

  if (!run.client_id) {
    log.warn('Run has no client_id; cannot write memory', { run_id: runId });
    await setRunStatus(runId, 'complete');
    return { data: { runId, memory_rows_inserted: 0, reason: 'no_client_id' } };
  }

  const supabase = getSupabase();
  const { data: findings, error } = await supabase
    .from('client_intel_findings')
    .select('id, category, finding, evidence, confidence, is_inferred, approved_at, approved_by')
    .eq('intel_run_id', runId)
    .not('approved_at', 'is', null)
    .is('rejected_at', null);
  if (error) {
    throw new Error(`Failed to load approved findings: ${error.message}`);
  }

  const approved = (findings ?? []) as ApprovedFinding[];

  const rows = approved
    .map((f) => {
      const memoryType = CATEGORY_TO_MEMORY_TYPE[f.category as ClientIntelCategory];
      if (!memoryType) return null;
      const label = f.finding.length > 80 ? `${f.finding.slice(0, 77)}...` : f.finding;
      return {
        org_id: run.org_id,
        client_id: run.client_id as string,
        memory_type: memoryType,
        label,
        value: {
          finding: f.finding,
          evidence: f.evidence,
          confidence: f.confidence,
          is_inferred: f.is_inferred,
        },
        source_intel_finding_id: f.id,
        approved_at: f.approved_at,
        approved_by: f.approved_by,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  let inserted = 0;
  if (rows.length > 0) {
    const { error: insertErr } = await supabase.from('client_memory').insert(rows);
    if (insertErr) {
      throw new Error(`Failed to insert client_memory rows: ${insertErr.message}`);
    }
    inserted = rows.length;
  }

  await setRunStatus(runId, 'complete');

  log.info('Memory written', {
    run_id: runId,
    approved_count: approved.length,
    memory_rows_inserted: inserted,
    skipped: approved.length - inserted,
  });

  return {
    data: {
      runId,
      approved_count: approved.length,
      memory_rows_inserted: inserted,
    },
  };
  });
}
