import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';

export const VALID_SOURCE_TYPES = new Set([
  'meeting_notes',
  'uploaded_doc',
  'website',
  'linkedin',
  'google_business',
  'crm',
  'manual_entry',
  'past_proposal',
  'prospect_research',
]);

export interface DispatchInput {
  orgId: string;
  userId: string;
  clientId: string;
  proposalId?: string | null;
  industryPackId?: string | null;
  sourcesRequested?: string[];
  websiteScanApproved?: boolean;
  sourceMode?: 'on_demand' | 'auto_silent';
  requiresApproval?: boolean;
}

export type DispatchResult =
  | { ok: true; runId: string }
  | { ok: false; status: number; error: string };

export async function dispatchClientIntelRun(
  supabase: SupabaseClient<Database>,
  input: DispatchInput,
): Promise<DispatchResult> {
  const sourcesRequested = Array.isArray(input.sourcesRequested) ? input.sourcesRequested : [];
  for (const s of sourcesRequested) {
    if (!VALID_SOURCE_TYPES.has(s)) {
      return { ok: false, status: 400, error: `Invalid sourceType: ${s}` };
    }
  }

  if (sourcesRequested.includes('website') && input.websiteScanApproved !== true) {
    return {
      ok: false,
      status: 400,
      error: 'websiteScanApproved must be true to include "website" in sourcesRequested',
    };
  }

  const { data: client, error: clientErr } = await supabase
    .from('clients')
    .select('id')
    .eq('id', input.clientId)
    .eq('org_id', input.orgId)
    .single();
  if (clientErr || !client) {
    return { ok: false, status: 404, error: 'Client not found' };
  }

  const { data: run, error: runErr } = await supabase
    .from('client_intel_runs')
    .insert({
      org_id: input.orgId,
      client_id: input.clientId,
      proposal_id: input.proposalId ?? null,
      status: 'pending',
      source_mode: input.sourceMode ?? 'on_demand',
      requires_approval: input.requiresApproval ?? true,
    })
    .select('id')
    .single();

  if (runErr || !run) {
    console.error('[dispatchClientIntelRun] insert run failed', runErr);
    return { ok: false, status: 500, error: 'Failed to create run' };
  }

  const { error: jobErr } = await supabase.from('jobs').insert({
    org_id: input.orgId,
    created_by: input.userId,
    job_type: 'collect_sources',
    payload: {
      runId: run.id,
      sourcesRequested,
      websiteScanApproved: input.websiteScanApproved === true,
      industryPackId: input.industryPackId ?? null,
    },
  });

  if (jobErr) {
    console.error('[dispatchClientIntelRun] insert job failed', jobErr);
    return { ok: false, status: 500, error: 'Failed to queue intake job' };
  }

  return { ok: true, runId: run.id };
}
