import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { safeError } from '@/lib/api-error';

export async function PATCH(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : undefined;
  const completedWelcomeTour =
    typeof body.completed_welcome_tour === 'boolean' ? body.completed_welcome_tour : undefined;

  if (fullName === undefined && completedWelcomeTour === undefined) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  if (fullName !== undefined && fullName.length === 0) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Update Supabase Auth user_metadata only when full_name is being changed
  if (fullName !== undefined) {
    const { error: authError } = await supabase.auth.updateUser({
      data: { full_name: fullName },
    });
    if (authError) {
      return NextResponse.json({ error: safeError(authError) }, { status: 500 });
    }
  }

  // Build profile updates — only include fields that were actually provided
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (fullName !== undefined) updates.full_name = fullName;
  if (completedWelcomeTour !== undefined) updates.completed_welcome_tour = completedWelcomeTour;

  const { error: profileError } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', ctx.userId);

  if (profileError) {
    return NextResponse.json({ error: safeError(profileError) }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
