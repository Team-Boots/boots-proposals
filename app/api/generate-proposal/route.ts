import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { checkLimit } from '@/lib/check-limit';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { loadSkillForRequest } from '@/lib/skills/prompt-injection';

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
  const skillId: string | null = body.skill_id ?? null;

  if (!notes) {
    return NextResponse.json({ error: 'Notes are required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Active skill (optional) — its instructions/voice/skeleton flow into
  // the brain payload so the worker's prompt assembly can render into
  // the skill's structure with the skill's voice.
  const activeSkill = await loadSkillForRequest(supabase, ctx.orgId, skillId);

  // Fetch org settings (kill switch + branding + name for prompt personalization)
  const [{ data: org }, { data: brainEntries }] = await Promise.all([
    supabase
      .from('organizations')
      .select('ai_enabled, branding, name')
      .eq('id', ctx.orgId)
      .single(),
    supabase
      .from('org_brain')
      .select('content_type, content_text')
      .eq('org_id', ctx.orgId)
      .order('created_at', { ascending: true })
      .limit(15),
  ]);

  if (org && org.ai_enabled === false) {
    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'proposal.blocked_by_kill_switch',
      actorScope: 'system', resourceType: 'job',
      metadata: { reason: 'org_ai_disabled', job_type: 'generate_proposal' }, request,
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
      orgId: ctx.orgId, userId: ctx.userId, action: 'proposal.blocked_by_kill_switch',
      actorScope: 'system', resourceType: 'job',
      metadata: { reason: 'global_kill_switch', job_type: 'generate_proposal' }, request,
    });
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
        org_name: org?.name || null,
        org_brain: brainEntries?.map(e => `[${e.content_type}] ${e.content_text}`).join('\n\n') || null,
        // Skill payload — surfaces only when a skill is active. The
        // worker / brain reads these and folds them into the prompt;
        // unknown keys are ignored safely on the worker side.
        skill_id: activeSkill?.id ?? null,
        skill_name: activeSkill?.name ?? null,
        skill_instructions: activeSkill?.instructions ?? null,
        skill_voice_notes: activeSkill?.voice_notes ?? null,
        skill_template_skeleton: activeSkill?.template_skeleton ?? null,
      },
    })
    .select('id, status')
    .single();

  if (error) {
    // Capture so worker/queue handoff failures are observable — the chat→wizard
    // flow has no other surface for these.
    Sentry.captureException(error, {
      tags: { route: 'generate-proposal', stage: 'job_insert' },
      extra: { orgId: ctx.orgId, userId: ctx.userId },
    });
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'generate_proposal.requested',
    actorScope: 'user', resourceType: 'job', resourceId: job.id,
    metadata: {
      job_type: 'generate_proposal',
      input_source: 'notes',
      skill_id: activeSkill?.id ?? null,
      skill_name: activeSkill?.name ?? null,
    },
    request,
  });

  return NextResponse.json({ id: job.id, status: job.status });
}
