import { getSupabase } from '../db';
import { logger } from '../logger';

export interface DispatchIntelRunResult {
  runId: string;
  sourceId: string;
}

// Inserts the client_intel_runs + client_intel_sources rows that represent
// an upload-driven intel run, then enqueues a collect_sources job to start
// the standard pipeline. The source row carries the parsed transcript text
// directly so the existing extract_intel handler has the corpus to work
// with — collect_sources finds nothing new to fetch (sourcesRequested is
// empty) and immediately advances the pipeline to extract_intel.
export async function dispatchUploadIntelRun(input: {
  orgId: string;
  createdBy: string;
  clientId: string;
  uploadSessionId: string;
  rawText: string;
}): Promise<DispatchIntelRunResult> {
  const supabase = getSupabase();

  const { data: run, error: runErr } = await supabase
    .from('client_intel_runs')
    .insert({
      org_id: input.orgId,
      client_id: input.clientId,
      status: 'pending',
      source_mode: 'upload',
      requires_approval: true,
      confidence: 0,
    })
    .select('id')
    .single();

  if (runErr || !run) {
    throw new Error(
      `dispatchUploadIntelRun: client_intel_runs INSERT failed: ${runErr?.message ?? 'no data'}`,
    );
  }
  const runId = run.id as string;

  const { data: source, error: srcErr } = await supabase
    .from('client_intel_sources')
    .insert({
      intel_run_id: runId,
      source_type: 'uploaded_doc',
      source_title: `Upload session ${input.uploadSessionId}`,
      raw_text: input.rawText,
      trust_level: 'high',
    })
    .select('id')
    .single();

  if (srcErr || !source) {
    throw new Error(
      `dispatchUploadIntelRun: client_intel_sources INSERT failed: ${srcErr?.message ?? 'no data'}`,
    );
  }
  const sourceId = source.id as string;

  const { error: jobErr } = await supabase.from('jobs').insert({
    org_id: input.orgId,
    created_by: input.createdBy,
    job_type: 'collect_sources',
    payload: { runId, sourcesRequested: [] },
  });

  if (jobErr) {
    throw new Error(
      `dispatchUploadIntelRun: collect_sources job INSERT failed: ${jobErr.message}`,
    );
  }

  logger.info('Dispatched upload intel run', {
    org_id: input.orgId,
    client_id: input.clientId,
    run_id: runId,
    source_id: sourceId,
  });

  return { runId, sourceId };
}
