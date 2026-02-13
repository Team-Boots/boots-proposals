import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const password = typeof body.password === 'string' ? body.password : '';

  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
