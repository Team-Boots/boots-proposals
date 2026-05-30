import Anthropic from '@anthropic-ai/sdk';
import { getConfig } from '../config';
import { getSupabase } from '../db';
import { logger } from '../logger';
import { extractJson } from '../utils/extract-json';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';
import { getRun, queueNextIntelJob, readRunId, setRunStatus, withRunFailure } from './intel-pipeline-helpers';

const SYSTEM_PROMPT = `You are extracting structured client intelligence for proposal generation.

Rules:
- Do not invent facts.
- Separate explicit facts from inferred observations.
- Provide evidence for every finding when available.
- Assign confidence from 0 to 1.
- Flag regulated, sensitive, or risky claims.
- Do not write directly to memory.
- Do not make pricing, legal, medical, or financial assumptions.
- Output JSON only.

Return JSON in this shape:

{
  "findings": [
    {
      "category": "company_profile | pain_signal | voice | buying_context | opportunity_fit | risk | missing_info",
      "finding": "",
      "evidence": "",
      "sourceType": "meeting_notes | uploaded_doc | crm | past_proposal | website | linkedin | google_business | manual_entry | prospect_research",
      "confidence": 0,
      "isInferred": false,
      "riskSeverity": null,
      "requiresHumanApproval": false
    }
  ],
  "missingInfo": [],
  "overallConfidence": 0
}`;

const VALID_CATEGORIES = new Set([
  'company_profile',
  'pain_signal',
  'voice',
  'buying_context',
  'opportunity_fit',
  'risk',
  'missing_info',
]);

interface RawFinding {
  category?: string;
  finding?: string;
  evidence?: string;
  confidence?: number;
  isInferred?: boolean;
}

export async function handleExtractIntel(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const runId = readRunId(job);
  return withRunFailure(runId, async () => {
  const run = await getRun(runId);

  await setRunStatus(runId, 'extracting');

  const supabase = getSupabase();
  const { data: sources, error: sourcesErr } = await supabase
    .from('client_intel_sources')
    .select('source_type, source_title, source_url, raw_text')
    .eq('intel_run_id', runId);
  if (sourcesErr) {
    throw new Error(`Failed to load sources for run ${runId}: ${sourcesErr.message}`);
  }
  const industryPackId = (job.payload.industryPackId as string | null | undefined) ?? null;

  if (!sources || sources.length === 0) {
    log.info('No sources to extract from; skipping LLM call', { run_id: runId });
    await queueNextIntelJob(run, job, 'apply_industry_pack', industryPackId ? { industryPackId } : {});
    return { data: { runId, findings_inserted: 0, sources_count: 0 } };
  }

  const corpus = sources
    .map((s) => {
      const header = `[${s.source_type}${s.source_url ? ` ${s.source_url}` : ''}] ${s.source_title ?? ''}`.trim();
      return `${header}\n${s.raw_text ?? ''}`;
    })
    .join('\n\n---\n\n');

  const config = getConfig();
  const client = new Anthropic({
    apiKey: config.ANTHROPIC_API_KEY,
    timeout: 90_000,
  });

  const message = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: `Extract structured client intelligence findings from the following sources:\n\n${corpus}`,
      },
    ],
    system: [
      {
        type: 'text',
        text: SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
  });

  const textContent = message.content.find((c) => c.type === 'text');
  if (!textContent || textContent.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  const parsed = extractJson(textContent.text) as { findings?: RawFinding[] };
  const rawFindings = Array.isArray(parsed.findings) ? parsed.findings : [];

  const rows = rawFindings
    .filter((f) => f.finding && f.category && VALID_CATEGORIES.has(f.category))
    .map((f) => ({
      intel_run_id: runId,
      category: f.category!,
      finding: f.finding!,
      evidence: f.evidence ?? null,
      confidence: typeof f.confidence === 'number' ? f.confidence : 0,
      is_inferred: f.isInferred === true,
    }));

  if (rows.length > 0) {
    const { error: insertErr } = await supabase.from('client_intel_findings').insert(rows);
    if (insertErr) {
      throw new Error(`Failed to insert findings: ${insertErr.message}`);
    }
  }

  log.info('Findings extracted', {
    run_id: runId,
    sources_count: sources.length,
    findings_inserted: rows.length,
    input_tokens: message.usage.input_tokens,
    output_tokens: message.usage.output_tokens,
  });

  await queueNextIntelJob(run, job, 'apply_industry_pack', industryPackId ? { industryPackId } : {});

  return {
    data: {
      runId,
      sources_count: sources.length,
      findings_inserted: rows.length,
    },
    tokens: {
      input: message.usage.input_tokens,
      output: message.usage.output_tokens,
    },
  };
  });
}
