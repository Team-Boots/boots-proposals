import { getSupabase } from '../db';
import { logger } from '../logger';
import { applyIndustryPack } from '../lib/intel/apply-industry-pack';
import {
  APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD,
  calculateFindingConfidence,
} from '../lib/intel/confidence';
import { getIndustryPack } from '../lib/intel/industry-packs';
import type {
  ClientIntelFinding,
  ClientIntelCategory,
  SourceType,
} from '../lib/intel/types';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';
import { getRun, queueNextIntelJob, readRunId, setRunStatus, withRunFailure } from './intel-pipeline-helpers';

interface FindingRow {
  id: string;
  category: string;
  finding: string;
  evidence: string | null;
  is_inferred: boolean;
  confidence: number;
}

interface SourceCountRow {
  source_type: string;
}

export async function handleScoreIntel(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const runId = readRunId(job);
  return withRunFailure(runId, async () => {
  const run = await getRun(runId);

  await setRunStatus(runId, 'scoring');

  const industryPackId = (job.payload.industryPackId as string | null | undefined) ?? null;
  const pack = industryPackId ? getIndustryPack(industryPackId) : undefined;

  const supabase = getSupabase();
  const [findingsRes, sourcesRes] = await Promise.all([
    supabase
      .from('client_intel_findings')
      .select('id, category, finding, evidence, is_inferred, confidence')
      .eq('intel_run_id', runId),
    supabase
      .from('client_intel_sources')
      .select('source_type')
      .eq('intel_run_id', runId),
  ]);

  if (findingsRes.error) {
    throw new Error(`Failed to load findings: ${findingsRes.error.message}`);
  }
  if (sourcesRes.error) {
    throw new Error(`Failed to load sources: ${sourcesRes.error.message}`);
  }

  const rows = (findingsRes.data ?? []) as FindingRow[];
  const sourceCount = (sourcesRes.data ?? []).length;
  const dominantSource = pickDominantSource((sourcesRes.data ?? []) as SourceCountRow[]);

  // Build the lib-shape findings with the dominant source type
  let libFindings: ClientIntelFinding[] = rows.map((r) => ({
    id: r.id,
    category: r.category as ClientIntelCategory,
    finding: r.finding,
    evidence: r.evidence ?? undefined,
    sourceType: dominantSource,
    isInferred: r.is_inferred,
    confidence: r.confidence,
  }));

  // Apply the industry pack in memory (sets riskSeverity + requiresHumanApproval
  // on findings whose text matches a riskPattern). Pure transformation; no DB.
  if (pack) {
    const applied = applyIndustryPack({
      pack,
      findings: libFindings,
      presentFields: [],
    });
    libFindings = applied.findings;
  }

  // Deterministic per-finding scoring
  const scored = libFindings.map((finding) => ({
    finding,
    output: calculateFindingConfidence({
      finding,
      sourceCount,
    }),
  }));

  // Persist the deterministic confidence back. (risk_severity isn't a column on
  // client_intel_findings; the awaiting_approval gate uses confidence threshold +
  // is_inferred per the lib/intel contract.)
  const updates = scored
    .filter((s) => s.finding.id)
    .map((s) =>
      supabase
        .from('client_intel_findings')
        .update({ confidence: s.output.score })
        .eq('id', s.finding.id as string),
    );
  const updateResults = await Promise.all(updates);
  for (const r of updateResults) {
    if (r.error) {
      throw new Error(`Failed to persist confidence: ${r.error.message}`);
    }
  }

  // Roll up run-level confidence as the mean of finding scores.
  const meanConfidence =
    scored.length === 0
      ? 0
      : scored.reduce((sum, s) => sum + s.output.score, 0) / scored.length;
  const requiresApproval =
    scored.length === 0 ||
    scored.some((s) => s.output.requiresHumanApproval) ||
    meanConfidence < APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD;

  const { error: runUpdateErr } = await supabase
    .from('client_intel_runs')
    .update({
      confidence: Number(meanConfidence.toFixed(2)),
      requires_approval: requiresApproval,
      updated_at: new Date().toISOString(),
    })
    .eq('id', runId);
  if (runUpdateErr) {
    throw new Error(`Failed to update run confidence: ${runUpdateErr.message}`);
  }

  log.info('Findings scored', {
    run_id: runId,
    findings_scored: scored.length,
    mean_confidence: Number(meanConfidence.toFixed(2)),
    requires_approval: requiresApproval,
    source_count: sourceCount,
  });

  await queueNextIntelJob(run, job, 'await_human_review');

  return {
    data: {
      runId,
      findings_scored: scored.length,
      mean_confidence: Number(meanConfidence.toFixed(2)),
      requires_approval: requiresApproval,
    },
  };
  });
}

const SOURCE_TYPE_FALLBACK: SourceType = 'manual_entry';

function pickDominantSource(rows: SourceCountRow[]): SourceType {
  if (rows.length === 0) return SOURCE_TYPE_FALLBACK;
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.source_type, (counts.get(row.source_type) ?? 0) + 1);
  }
  let bestType = SOURCE_TYPE_FALLBACK as string;
  let bestCount = -1;
  for (const [type, count] of counts) {
    if (count > bestCount) {
      bestType = type;
      bestCount = count;
    }
  }
  return bestType as SourceType;
}
