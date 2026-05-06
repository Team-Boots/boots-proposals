import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { parseJsonBody } from '@/lib/api-helpers';
import { safeError } from '@/lib/api-error';
import { writeAuditLog } from '@/lib/audit-log';
import { checkRateLimit } from '@/lib/rate-limit';

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Per-IP budget: extraction is one click per upload session, and a single user
// who keeps re-running burns Anthropic dollars fast. Tighter than presign.
const EXTRACT_RATE_LIMIT = { max: 10, windowSeconds: 60 };

interface ExtractDealBriefRequest {
  uploadSessionId: string;
}

interface ExtractDealBriefResponse {
  runId: string;
  status: string;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limit = checkRateLimit(ip, '/api/proposals/extract-deal-brief', EXTRACT_RATE_LIMIT);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many extraction requests — slow down and try again.' },
      { status: 429 },
    );
  }

  const ctx = await requireRole('owner', 'admin', 'member');
  if (ctx instanceof Response) return ctx;

  const body = await parseJsonBody<Partial<ExtractDealBriefRequest>>(request);
  if (body instanceof Response) return body;

  const { uploadSessionId } = body;
  if (typeof uploadSessionId !== 'string' || !UUID_V4_RE.test(uploadSessionId)) {
    return NextResponse.json({ error: 'uploadSessionId must be a UUID v4' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  const { data: uploads, error: uploadsErr } = await supabase
    .from('proposal_uploads')
    .select('id')
    .eq('org_id', ctx.orgId)
    .eq('upload_session_id', uploadSessionId)
    .limit(1);
  if (uploadsErr) {
    return NextResponse.json({ error: safeError(uploadsErr) }, { status: 500 });
  }
  if (!uploads || uploads.length === 0) {
    return NextResponse.json(
      { error: 'No uploads found for this session. Upload at least one file first.' },
      { status: 400 },
    );
  }

  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled')
    .eq('id', ctx.orgId)
    .single();
  if (org && org.ai_enabled === false) {
    await writeAuditLog({
      orgId: ctx.orgId,
      userId: ctx.userId,
      action: 'extract_deal_brief.blocked_by_kill_switch',
      actorScope: 'system',
      resourceType: 'job',
      metadata: { reason: 'org_ai_disabled', job_type: 'extract_deal_brief' },
      request,
    });
    return NextResponse.json({ error: 'AI features are disabled for your organization' }, { status: 403 });
  }

  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'ai_kill_switch')
    .single();
  if (setting?.value && (setting.value as { enabled?: boolean }).enabled === true) {
    await writeAuditLog({
      orgId: ctx.orgId,
      userId: ctx.userId,
      action: 'extract_deal_brief.blocked_by_kill_switch',
      actorScope: 'system',
      resourceType: 'job',
      metadata: { reason: 'global_kill_switch', job_type: 'extract_deal_brief' },
      request,
    });
    return NextResponse.json({ error: 'AI features are temporarily disabled' }, { status: 503 });
  }

  const { data: job, error: jobErr } = await supabase
    .from('jobs')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      job_type: 'extract_deal_brief',
      payload: { uploadSessionId },
    })
    .select('id, status')
    .single();
  if (jobErr || !job) {
    console.error('[extract-deal-brief] insert job failed:', jobErr?.message);
    return NextResponse.json({ error: safeError(jobErr) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'extract_deal_brief.requested',
    actorScope: 'user',
    resourceType: 'job',
    resourceId: job.id,
    metadata: { upload_session_id: uploadSessionId },
    request,
  });

  const payload: ExtractDealBriefResponse = { runId: job.id, status: job.status };
  return NextResponse.json(payload);
}
