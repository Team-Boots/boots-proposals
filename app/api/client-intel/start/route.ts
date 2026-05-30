import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { dispatchClientIntelRun } from '@/lib/client-intel/dispatch';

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

  const supabase = await createSupabaseServer();

  const result = await dispatchClientIntelRun(supabase, {
    orgId: ctx.orgId,
    userId: ctx.userId,
    clientId: body.clientId,
    proposalId: body.proposalId ?? null,
    industryPackId: body.industryPackId ?? null,
    sourcesRequested: body.sourcesRequested,
    websiteScanApproved: body.websiteScanApproved === true,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client_intel.run_started',
    actorScope: 'user',
    resourceType: 'client_intel_run',
    resourceId: result.runId,
    metadata: {
      client_id: body.clientId,
      sources_requested: Array.isArray(body.sourcesRequested) ? body.sourcesRequested : [],
      website_scan_approved: body.websiteScanApproved === true,
      industry_pack_id: body.industryPackId ?? null,
    },
    request,
  });

  return NextResponse.json({ runId: result.runId }, { status: 201 });
}
