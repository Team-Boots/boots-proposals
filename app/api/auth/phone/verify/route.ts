import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';

const INVITE_CODE_PATTERN = /^[A-Z0-9-]{3,30}$/;

// POST /api/auth/phone/verify — Verify SMS OTP and complete login/signup
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'phone-verify', RATE_LIMITS.auth);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const { phone, token, inviteCode } = await request.json();

  if (!phone || !token) {
    return NextResponse.json({ error: 'Phone and verification code are required' }, { status: 422 });
  }

  const supabase = await createSupabaseServer();

  const { data, error } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: 'sms',
  });

  if (error || !data.user) {
    await writeAuditLog({
      orgId: null, userId: null, action: 'auth.phone.verify_failed',
      actorScope: 'user', resourceType: 'phone',
      metadata: { phone_last4: phone.slice(-4) },
      request,
    });
    return NextResponse.json({ error: 'Invalid or expired verification code' }, { status: 401 });
  }

  const userId = data.user.id;
  const admin = supabaseAdmin();

  // Check if user already has an org membership (existing vs new user)
  const { data: membership } = await admin
    .from('org_members')
    .select('id')
    .eq('profile_id', userId)
    .limit(1)
    .single();

  if (membership) {
    // Existing user — login complete
    await writeAuditLog({
      orgId: null, userId, action: 'auth.phone.login_success',
      actorScope: 'user', resourceType: 'user', resourceId: userId,
      metadata: { phone_last4: phone.slice(-4) },
      request,
    });
    return NextResponse.json({ success: true, isNewUser: false, user: { id: userId } });
  }

  // New user — invite code required
  if (!inviteCode || typeof inviteCode !== 'string') {
    return NextResponse.json({ error: 'Invite code is required for new accounts' }, { status: 422 });
  }

  const normalizedCode = inviteCode.trim().toUpperCase();
  if (!INVITE_CODE_PATTERN.test(normalizedCode)) {
    return NextResponse.json({ error: 'Invalid invite code format' }, { status: 422 });
  }

  // Atomically claim invite code (same pattern as email signup)
  const { data: claimed, error: claimError } = await admin
    .from('invite_codes')
    .update({ used_at: new Date().toISOString(), used_by: userId })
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

  // Check expiration
  if (claimed.expires_at && new Date(claimed.expires_at) < new Date()) {
    await admin
      .from('invite_codes')
      .update({ used_at: null, used_by: null })
      .eq('id', claimed.id);
    return NextResponse.json(
      { error: 'Invalid or expired invite code. Contact us for access.' },
      { status: 403 },
    );
  }

  await writeAuditLog({
    orgId: null, userId, action: 'auth.phone.signup_complete',
    actorScope: 'user', resourceType: 'user', resourceId: userId,
    metadata: { phone_last4: phone.slice(-4), invite_code: normalizedCode },
    request,
  });

  await writeAuditLog({
    orgId: null, userId, action: 'auth.invite_code.redeemed',
    actorScope: 'system', resourceType: 'invite_code',
    metadata: { code: normalizedCode, code_id: claimed.id },
    request,
  });

  return NextResponse.json({ success: true, isNewUser: true, user: { id: userId } });
}
