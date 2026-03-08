import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { checkLimit } from '@/lib/check-limit';
import { safeError } from '@/lib/api-error';
import { parseJsonBody } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await parseJsonBody<{ job_type?: string; payload?: Record<string, unknown> }>(request);
  if (body instanceof Response) return body;
  const { job_type, payload } = body;

  // Validate job type
  if (!job_type || !['generate_proposal', 'parse_readme', 'extract_text'].includes(job_type)) {
    return NextResponse.json({ error: 'Invalid job_type' }, { status: 400 });
  }

  // Validate payload
  if (job_type === 'generate_proposal' && !payload?.notes) {
    return NextResponse.json({ error: 'Missing notes in payload' }, { status: 400 });
  }
  if (job_type === 'parse_readme' && !payload?.readme) {
    return NextResponse.json({ error: 'Missing readme in payload' }, { status: 400 });
  }
  if (job_type === 'extract_text' && (!payload?.storage_path || !payload?.filename)) {
    return NextResponse.json({ error: 'Missing storage_path or filename in payload' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Check org kill switch
  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled')
    .eq('id', ctx.orgId)
    .single();

  if (org && org.ai_enabled === false) {
    return NextResponse.json({ error: 'AI generation is disabled for your organization' }, { status: 403 });
  }

  // Check global kill switch
  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'ai_kill_switch')
    .single();

  if (setting?.value && (setting.value as { enabled?: boolean }).enabled === true) {
    return NextResponse.json({ error: 'AI generation is temporarily disabled' }, { status: 503 });
  }

  // Enforce tier limits per job type
  const JOB_TYPE_TO_LIMIT: Record<string, string> = {
    generate_proposal: 'ai_proposals',
    extract_text: 'ai_proposals',
    parse_readme: 'ai_proposals',
  };
  const limitKey = JOB_TYPE_TO_LIMIT[job_type];
  if (limitKey) {
    const limit = await checkLimit(ctx.orgId, limitKey);
    if (!limit.allowed) {
      return NextResponse.json({
        error: 'limit_reached',
        limit: limitKey,
        current: limit.current,
        max: limit.max,
        upgrade_url: '/pricing',
      }, { status: 403 });
    }
  }

  // Insert job
  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      job_type,
      max_retries: 2,
      payload,
    })
    .select('id, status')
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json({ id: job.id, status: job.status });
}
