import { getSupabase } from '../db';
import { logger } from '../logger';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';
import { getRun, queueNextIntelJob, readRunId, setRunStatus, withRunFailure } from './intel-pipeline-helpers';

const WEBSITE_FETCH_TIMEOUT_MS = 8000;
const WEBSITE_RAW_TEXT_LIMIT = 32_000;

interface SourceRow {
  intel_run_id: string;
  source_type: string;
  source_url: string | null;
  source_title: string | null;
  raw_text: string | null;
  trust_level: string;
}

export async function handleCollectSources(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const runId = readRunId(job);
  return withRunFailure(runId, async () => {
  const run = await getRun(runId);

  await setRunStatus(runId, 'collecting');

  const supabase = getSupabase();
  const sourcesRequested = (job.payload.sourcesRequested as string[] | undefined) ?? [];
  const websiteScanApproved = job.payload.websiteScanApproved === true;
  const industryPackId = (job.payload.industryPackId as string | null | undefined) ?? null;

  const rows: SourceRow[] = [];
  const skipped: string[] = [];

  // Pull client metadata once (used by multiple source collectors)
  let clientNotes: string | null = null;
  let clientName: string | null = null;
  let clientWebsiteUrl: string | null = null;
  if (run.client_id) {
    const { data: client } = await supabase
      .from('clients')
      .select('name, notes, website_url')
      .eq('id', run.client_id)
      .single();
    clientNotes = (client?.notes as string | null) ?? null;
    clientName = (client?.name as string | null) ?? null;
    clientWebsiteUrl = (client?.website_url as string | null) ?? null;
  }

  // meeting_notes — pull from clients.notes
  if (sourcesRequested.includes('meeting_notes') && clientNotes && clientNotes.trim().length > 0) {
    rows.push({
      intel_run_id: runId,
      source_type: 'meeting_notes',
      source_url: null,
      source_title: 'Client notes',
      raw_text: clientNotes,
      trust_level: 'high',
    });
  }

  // prospect_research — ingest matching prospect_intelligence row by client name
  if (sourcesRequested.includes('prospect_research') && clientName) {
    const { data: prospect } = await supabase
      .from('prospect_intelligence')
      .select('website_url, profile')
      .eq('org_id', run.org_id)
      .ilike('client_name', clientName)
      .maybeSingle();
    if (prospect) {
      rows.push({
        intel_run_id: runId,
        source_type: 'prospect_research',
        source_url: (prospect.website_url as string | null) ?? null,
        source_title: 'Pre-research prospect profile',
        raw_text: JSON.stringify(prospect.profile ?? {}),
        trust_level: 'medium',
      });
    }
  }

  // website — fetch URL HTML if explicit consent provided
  if (sourcesRequested.includes('website') && websiteScanApproved && clientWebsiteUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), WEBSITE_FETCH_TIMEOUT_MS);
      const res = await fetch(clientWebsiteUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'BootsClientIntel/1.0 (+https://bootsagentai.com)' },
      });
      clearTimeout(timer);
      if (res.ok) {
        const text = (await res.text()).slice(0, WEBSITE_RAW_TEXT_LIMIT);
        rows.push({
          intel_run_id: runId,
          source_type: 'website',
          source_url: clientWebsiteUrl,
          source_title: 'Public website',
          raw_text: text,
          trust_level: 'medium',
        });
      } else {
        skipped.push(`website (HTTP ${res.status})`);
      }
    } catch (err) {
      log.warn('Website fetch failed', { url: clientWebsiteUrl, err: err instanceof Error ? err.message : String(err) });
      skipped.push('website (fetch error)');
    }
  } else if (sourcesRequested.includes('website')) {
    skipped.push('website (consent missing or no URL)');
  }

  // Stubs — not yet implemented in v1
  for (const stub of ['linkedin', 'google_business', 'crm', 'uploaded_doc', 'past_proposal', 'manual_entry']) {
    if (sourcesRequested.includes(stub)) {
      skipped.push(`${stub} (collector not yet implemented)`);
    }
  }

  if (rows.length > 0) {
    const { error } = await supabase.from('client_intel_sources').insert(rows);
    if (error) {
      throw new Error(`Failed to insert client_intel_sources rows: ${error.message}`);
    }
  }

  log.info('Sources collected', { run_id: runId, count: rows.length, skipped });

  await queueNextIntelJob(run, job, 'extract_intel', industryPackId ? { industryPackId } : {});

  return {
    data: {
      runId,
      sources_inserted: rows.length,
      skipped,
    },
  };
  });
}
