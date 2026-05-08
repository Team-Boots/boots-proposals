import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { checkLimit } from '@/lib/check-limit';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { skillCreateSchema } from '@/lib/skills/types';

// GET /api/skills — list user_skills for the active org
export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('user_skills')
    .select('*')
    .eq('org_id', ctx.orgId)
    .order('is_pinned', { ascending: false })
    .order('last_used_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }
  return NextResponse.json(data ?? []);
}

// POST /api/skills — create a skill (tier-gated)
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const limit = await checkLimit(ctx.orgId, 'skills');
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: 'limit_reached',
        limit: 'skills',
        current: limit.current,
        max: limit.max,
        upgrade_url: '/pricing',
      },
      { status: 403 },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = skillCreateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_input', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from('user_skills')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      name: parsed.data.name,
      emoji: parsed.data.emoji ?? null,
      target: parsed.data.target,
      seed_prompt: parsed.data.seed_prompt ?? null,
      project_type: parsed.data.project_type ?? null,
      context_hints: parsed.data.context_hints ?? null,
      industry: parsed.data.industry ?? null,
      is_pinned: parsed.data.is_pinned ?? false,
      // v2 intelligence layer — these are what the AI actually consumes
      // when the skill is active. Dropping them here was a silent bug.
      instructions: parsed.data.instructions ?? null,
      template_skeleton: parsed.data.template_skeleton ?? null,
      voice_notes: parsed.data.voice_notes ?? null,
      scope_industry: parsed.data.scope_industry ?? null,
      scope_service_id: parsed.data.scope_service_id ?? null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'skill.created',
    actorScope: 'user',
    resourceType: 'user_skill',
    resourceId: data.id,
    metadata: { name: data.name, target: data.target },
    request,
  });

  return NextResponse.json(data, { status: 201 });
}
