import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireRole('owner');
  if (ctx instanceof Response) return ctx;

  const { id } = await params;
  const body = await request.json();
  const { role } = body;

  if (!role || !['admin', 'member', 'viewer'].includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Cannot change own role
  const { data: target } = await supabase
    .from('org_members')
    .select('profile_id')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (!target) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  }

  if (target.profile_id === ctx.userId) {
    return NextResponse.json({ error: 'Cannot change your own role' }, { status: 400 });
  }

  const { error } = await supabase
    .from('org_members')
    .update({ role })
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'team.role_changed',
    actorScope: 'user', resourceType: 'team', resourceId: id,
    metadata: { new_role: role, target_profile_id: target.profile_id }, request,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireRole('owner');
  if (ctx instanceof Response) return ctx;

  const { id } = await params;
  const supabase = await createSupabaseServer();

  // Cannot remove self
  const { data: target } = await supabase
    .from('org_members')
    .select('profile_id')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (!target) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  }

  if (target.profile_id === ctx.userId) {
    return NextResponse.json({ error: 'Cannot remove yourself' }, { status: 400 });
  }

  const { error } = await supabase
    .from('org_members')
    .delete()
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'team.member_removed',
    actorScope: 'user', resourceType: 'team', resourceId: id,
    metadata: { target_profile_id: target.profile_id }, request,
  });

  return NextResponse.json({ ok: true });
}
