import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

const INVITE_CODE_PATTERN = /^[A-Z0-9-]{3,30}$/;

// POST /api/auth/google-complete — Claim an invite code for a new Google OAuth user.
// Called from /signup/complete after the Google OAuth callback creates the session.
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'google-complete', RATE_LIMITS.auth);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  // Must be authenticated — Google OAuth sets the session before this route is called
  const supabase = await createSupabaseServer();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  // Only Google OAuth users should reach this endpoint
  if (user.app_metadata?.provider !== 'google') {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const admin = supabaseAdmin();

  // Idempotent: if user already has an invite code, let them through
  const { data: existing } = await admin
    .from('invite_codes')
    .select('id')
    .eq('used_by', user.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ success: true });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim().toUpperCase() : '';
  if (!inviteCode) {
    return NextResponse.json({ error: 'Invite code is required' }, { status: 422 });
  }
  if (!INVITE_CODE_PATTERN.test(inviteCode)) {
    return NextResponse.json({ error: 'Invalid invite code format' }, { status: 422 });
  }

  // Atomically claim the invite code (UPDATE ... WHERE used_at IS NULL)
  const { data: claimed, error: claimError } = await admin
    .from('invite_codes')
    .update({ used_at: new Date().toISOString(), used_by: user.id })
    .eq('code', inviteCode)
    .is('used_at', null)
    .select('id, expires_at')
    .single();

  if (claimError || !claimed) {
    return NextResponse.json(
      { error: 'Invalid or expired invite code. Contact us for access.' },
      { status: 403 },
    );
  }

  // Check expiration
  if (claimed.expires_at && new Date(claimed.expires_at) < new Date()) {
    // Release the code — it's expired
    await admin
      .from('invite_codes')
      .update({ used_at: null, used_by: null })
      .eq('id', claimed.id);
    return NextResponse.json(
      { error: 'Invalid or expired invite code. Contact us for access.' },
      { status: 403 },
    );
  }

  return NextResponse.json({ success: true });
}
