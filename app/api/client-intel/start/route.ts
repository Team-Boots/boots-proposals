import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

const VALID_SOURCE_TYPES = new Set([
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

interface StartBody {
  clientId?: string;
  proposalId?: string;
  industryPackId?: string;
  sourcesRequested?: string[];
  websiteScanApproved?: boolean;
}

// POST /api/client-intel/start — create a client_intel_run + queue collect_sources
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  let body: StartBody;
  try {
    body = (await request.json()) as StartBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body.clientId || typeof body.clientId !== 'string') {
    return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
  }

  const sourcesRequested = Array.isArray(body.sourcesRequested) ? body.sourcesRequested : [];
  for (const s of sourcesRequested) {
    if (!VALID_SOURCE_TYPES.has(s)) {
      return NextResponse.json({ error: `Invalid sourceType: ${s}` }, { status: 400 });
    }
  }

  if (sourcesRequested.includes('website') && body.websiteScanApproved !== true) {
    return NextResponse.json(
      { error: 'websiteScanApproved must be true to include "website" in sourcesRequested' },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServer();

  // Verify the client belongs to this org (RLS would also block, but a clean
  // 404 is friendlier than a 500 on the run insert).
  const { data: client, error: clientErr } = await supabase
    .from('clients')
    .select('id')
    .eq('id', body.clientId)
    .eq('org_id', ctx.orgId)
    .single();
  if (clientErr || !client) {
    return NextResponse.json({ error: 'Client not found' }, { status: 404 });
  }

  const { data: run, error: runErr } = await supabase
    .from('client_intel_runs')
    .insert({
      org_id: ctx.orgId,
      client_id: body.clientId,
      proposal_id: body.proposalId ?? null,
      status: 'pending',
      source_mode: 'on_demand',
      requires_approval: true,
    })
    .select('id')
    .single();

  if (runErr || !run) {
    return NextResponse.json({ error: safeError(runErr, 'Failed to create run') }, { status: 500 });
  }

  const { error: jobErr } = await supabase.from('jobs').insert({
    org_id: ctx.orgId,
    created_by: ctx.userId,
    job_type: 'collect_sources',
    payload: {
      runId: run.id,
      sourcesRequested,
      websiteScanApproved: body.websiteScanApproved === true,
      industryPackId: body.industryPackId ?? null,
    },
  });

  if (jobErr) {
    return NextResponse.json(
      { error: safeError(jobErr, 'Failed to queue intake job') },
      { status: 500 },
    );
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client_intel.run_started',
    actorScope: 'user',
    resourceType: 'client_intel_run',
    resourceId: run.id,
    metadata: {
      client_id: body.clientId,
      sources_requested: sourcesRequested,
      website_scan_approved: body.websiteScanApproved === true,
      industry_pack_id: body.industryPackId ?? null,
    },
    request,
  });

  return NextResponse.json({ runId: run.id }, { status: 201 });
}
