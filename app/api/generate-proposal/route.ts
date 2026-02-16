import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { checkLimit } from '@/lib/check-limit';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  // Rate limit: protect against abuse (AI generation costs real money)
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'generate-proposal', RATE_LIMITS.aiGeneration);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  // Enforce AI proposals limit
  const limit = await checkLimit(ctx.orgId, 'ai_proposals');
  if (!limit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'ai_proposals',
      current: limit.current,
      max: limit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  const body = await request.json();
  const notes = body.notes;

  if (!notes) {
    return NextResponse.json({ error: 'Notes are required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Fetch org settings (kill switch + branding for prompt personalization)
  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled, branding')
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

  // Create job for worker to process
  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      job_type: 'generate_proposal',
      max_retries: 2,
      payload: {
        notes,
        project_type: body.project_type || null,
        org_branding: org?.branding || null,
      },
    })
    .select('id, status')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ id: job.id, status: job.status });
}
