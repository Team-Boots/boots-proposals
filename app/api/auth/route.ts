import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';

// POST /api/auth — Sign in with email + password
export async function POST(request: NextRequest) {
  // Rate limit: protect against brute-force / credential stuffing
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'login', RATE_LIMITS.auth);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required' }, { status: 422 });
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    await writeAuditLog({
      orgId: null, userId: null, action: 'auth.login.failed',
      actorScope: 'system', resourceType: 'user',
      metadata: { email, reason: 'invalid_credentials' }, request,
    });
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  }

  // Look up the user's active org for audit context
  const { data: profile } = await supabase
    .from('profiles')
    .select('active_org_id')
    .eq('id', data.user.id)
    .single();

  await writeAuditLog({
    orgId: profile?.active_org_id ?? null, userId: data.user.id, action: 'auth.login.success',
    actorScope: 'user', resourceType: 'user', resourceId: data.user.id,
    metadata: { email: data.user.email, method: 'password' }, request,
  });

  return NextResponse.json({
    success: true,
    user: { id: data.user.id, email: data.user.email },
  });
}

// DELETE /api/auth — Sign out
export async function DELETE() {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  const response = NextResponse.json({ success: true });
  // Clear the onboarding cookie so it's re-evaluated on next login
  response.cookies.set('x-onboarding-complete', '', { path: '/', maxAge: 0 });
  return response;
}
