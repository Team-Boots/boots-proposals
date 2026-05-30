import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { skillUpdateSchema } from '@/lib/skills/types';

interface RouteContext {
  params: Promise<{ id: string }>;
}

// PATCH /api/skills/[id] — edit fields, pin/unpin, or bump usage on launch
export async function PATCH(request: NextRequest, context: RouteContext) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await context.params;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = skillUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_input', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServer();

  // bump_usage is the launch-tracking path: increment usage_count and stamp
  // last_used_at without touching other fields. RPC-free for simplicity —
  // a small read-then-write race is fine for a counter.
  if (parsed.data.bump_usage) {
    const { data: current } = await supabase
      .from('user_skills')
      .select('usage_count')
      .eq('id', id)
      .eq('org_id', ctx.orgId)
      .maybeSingle();
    if (!current) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    const { data, error } = await supabase
      .from('user_skills')
      .update({
        usage_count: (current.usage_count ?? 0) + 1,
        last_used_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('org_id', ctx.orgId)
      .select()
      .single();
    if (error) {
      return NextResponse.json({ error: safeError(error) }, { status: 500 });
    }
    return NextResponse.json(data);
  }

  // Build updates from validated input — only set keys the caller explicitly sent.
  const updates: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.emoji !== undefined) updates.emoji = parsed.data.emoji;
  if (parsed.data.target !== undefined) updates.target = parsed.data.target;
  if (parsed.data.seed_prompt !== undefined) updates.seed_prompt = parsed.data.seed_prompt;
  if (parsed.data.project_type !== undefined) updates.project_type = parsed.data.project_type;
  if (parsed.data.context_hints !== undefined) updates.context_hints = parsed.data.context_hints;
  if (parsed.data.industry !== undefined) updates.industry = parsed.data.industry;
  if (parsed.data.is_pinned !== undefined) updates.is_pinned = parsed.data.is_pinned;
  if (parsed.data.instructions !== undefined) updates.instructions = parsed.data.instructions;
  if (parsed.data.template_skeleton !== undefined) updates.template_skeleton = parsed.data.template_skeleton;
  if (parsed.data.voice_notes !== undefined) updates.voice_notes = parsed.data.voice_notes;
  if (parsed.data.scope_industry !== undefined) updates.scope_industry = parsed.data.scope_industry;
  if (parsed.data.scope_service_id !== undefined) updates.scope_service_id = parsed.data.scope_service_id;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'no_fields_to_update' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('user_skills')
    .update(updates)
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'skill.updated',
    actorScope: 'user',
    resourceType: 'user_skill',
    resourceId: id,
    metadata: { fields: Object.keys(updates) },
    request,
  });

  return NextResponse.json(data);
}

// DELETE /api/skills/[id]
export async function DELETE(request: NextRequest, context: RouteContext) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await context.params;

  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from('user_skills')
    .delete()
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'skill.deleted',
    actorScope: 'user',
    resourceType: 'user_skill',
    resourceId: id,
    metadata: {},
    request,
  });

  return NextResponse.json({ ok: true });
}
