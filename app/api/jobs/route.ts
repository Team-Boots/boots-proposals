import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const { job_type, payload } = body;

  // Validate job type
  if (!['generate_proposal', 'parse_readme', 'extract_text'].includes(job_type)) {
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
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ id: job.id, status: job.status });
}
