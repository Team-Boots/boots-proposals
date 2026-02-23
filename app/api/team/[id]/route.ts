import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';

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
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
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
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
