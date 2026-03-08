import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { safeError } from '@/lib/api-error';

export async function PATCH(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : null;

  if (!fullName) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Update Supabase Auth user_metadata
  const { error: authError } = await supabase.auth.updateUser({
    data: { full_name: fullName },
  });
  if (authError) {
    return NextResponse.json({ error: safeError(authError) }, { status: 500 });
  }

  // Update profiles table
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ full_name: fullName, updated_at: new Date().toISOString() })
    .eq('id', ctx.userId);

  if (profileError) {
    return NextResponse.json({ error: safeError(profileError) }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
