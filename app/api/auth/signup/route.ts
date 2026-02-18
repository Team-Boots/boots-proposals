import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

const INVITE_CODE_PATTERN = /^[A-Z0-9-]{3,30}$/;

// POST /api/auth/signup — Create account + org (invite code required)
export async function POST(request: NextRequest) {
  // Rate limit: protect against signup abuse
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'signup', RATE_LIMITS.auth);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const { email, password, fullName, orgName, plan, inviteCode } = await request.json();

  // Validate required fields
  if (!email || typeof email !== 'string') {
    return NextResponse.json({ error: 'Email is required' }, { status: 422 });
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    return NextResponse.json(
      { error: 'Password must be at least 8 characters' },
      { status: 422 },
    );
  }
  if (!inviteCode || typeof inviteCode !== 'string') {
    return NextResponse.json({ error: 'Invite code is required' }, { status: 422 });
  }

  const normalizedCode = inviteCode.trim().toUpperCase();
  if (!INVITE_CODE_PATTERN.test(normalizedCode)) {
    return NextResponse.json({ error: 'Invalid invite code format' }, { status: 422 });
  }

  // Validate invite code using service-role client (bypasses RLS)
  const admin = supabaseAdmin();
  const { data: codeRow, error: codeError } = await admin
    .from('invite_codes')
    .select('id, code, used_at, expires_at')
    .eq('code', normalizedCode)
    .is('used_at', null)
    .single();

  if (codeError || !codeRow) {
    return NextResponse.json(
      { error: 'Invalid or expired invite code. Contact us for access.' },
      { status: 403 },
    );
  }

  // Check expiration
  if (codeRow.expires_at && new Date(codeRow.expires_at) < new Date()) {
    return NextResponse.json(
      { error: 'Invalid or expired invite code. Contact us for access.' },
      { status: 403 },
    );
  }

  // Invite code is valid — proceed with signup
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
      data: {
        full_name: fullName,
        org_name: orgName,
        ...(plan && { plan }),
      },
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes('already registered')) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Mark invite code as consumed (don't block user if this fails)
  const { error: updateError } = await admin
    .from('invite_codes')
    .update({ used_at: new Date().toISOString(), used_by: data.user?.id })
    .eq('id', codeRow.id);

  if (updateError) {
    console.error('[invite-code] Failed to mark code as used:', updateError);
  }

  // Profile + org creation happens in database trigger
  return NextResponse.json({
    success: true,
    user: { id: data.user?.id, email: data.user?.email },
  });
}
