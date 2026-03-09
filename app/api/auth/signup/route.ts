import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';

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

  // Atomically claim the invite code (UPDATE ... WHERE used_at IS NULL)
  // Only one concurrent request can succeed — prevents double-spend.
  const admin = supabaseAdmin();
  const { data: claimed, error: claimError } = await admin
    .from('invite_codes')
    .update({ used_at: new Date().toISOString() })
    .eq('code', normalizedCode)
    .is('used_at', null)
    .select('id, expires_at')
    .single();

  if (claimError || !claimed) {
    return NextResponse.json(
      { error: 'Invalid or expired invite code. Contact us for access.' },
      { status: 403 },
    );
  }

  // Check expiration (after claiming to keep the atomic window small)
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

  // Invite code is claimed — proceed with signup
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
    console.error('[signup] Supabase signUp failed:', error.message, error.status, error.code);

    // Signup failed — release the invite code so it can be reused
    await admin
      .from('invite_codes')
      .update({ used_at: null, used_by: null })
      .eq('id', claimed.id);

    const msg = error.message.toLowerCase();
    const isAlreadyRegistered =
      msg.includes('already registered') ||
      msg.includes('already been registered') ||
      msg.includes('user already exists') ||
      error.code === 'user_already_exists';

    if (isAlreadyRegistered) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Try logging in.' },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: 'Signup failed. Please try again.' }, { status: 400 });
  }

  // Backfill the user ID on the invite code now that signup succeeded
  await admin
    .from('invite_codes')
    .update({ used_by: data.user?.id })
    .eq('id', claimed.id);

  // Audit: signup success (org_id null here — org is created by DB trigger, not yet known)
  await writeAuditLog({
    orgId: null, userId: data.user?.id ?? null, action: 'auth.signup.success',
    actorScope: 'user', resourceType: 'user', resourceId: data.user?.id,
    metadata: { email: data.user?.email, invite_code: normalizedCode, plan: plan || 'free' },
    request,
  });

  // Audit: invite code redemption
  await writeAuditLog({
    orgId: null, userId: data.user?.id ?? null, action: 'auth.invite_code.redeemed',
    actorScope: 'system', resourceType: 'invite_code',
    metadata: { code: normalizedCode, code_id: claimed.id },
    request,
  });

  // Profile + org creation happens in database trigger
  return NextResponse.json({
    success: true,
    user: { id: data.user?.id, email: data.user?.email },
  });
}
