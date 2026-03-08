import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { readme } = await request.json();

  if (!readme || typeof readme !== 'string') {
    return NextResponse.json({ error: 'README content is required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Check org kill switch
  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled')
    .eq('id', ctx.orgId)
    .single();

  if (org && org.ai_enabled === false) {
    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'parse_readme.blocked_by_kill_switch',
      actorScope: 'system', resourceType: 'job',
      metadata: { reason: 'org_ai_disabled', job_type: 'parse_readme' }, request,
    });
    return NextResponse.json({ error: 'AI generation is disabled for your organization' }, { status: 403 });
  }

  // Check global kill switch
  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'ai_kill_switch')
    .single();

  if (setting?.value && (setting.value as { enabled?: boolean }).enabled === true) {
    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'parse_readme.blocked_by_kill_switch',
      actorScope: 'system', resourceType: 'job',
      metadata: { reason: 'global_kill_switch', job_type: 'parse_readme' }, request,
    });
    return NextResponse.json({ error: 'AI generation is temporarily disabled' }, { status: 503 });
  }

  // Create job for worker to process
  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      job_type: 'parse_readme',
      payload: { readme },
    })
    .select('id, status')
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'parse_readme.requested',
    actorScope: 'user', resourceType: 'job', resourceId: job.id,
    metadata: { job_type: 'parse_readme', input_source: 'readme' }, request,
  });

  return NextResponse.json({ id: job.id, status: job.status });
}
