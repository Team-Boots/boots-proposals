import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';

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

  const { phone, token } = await request.json();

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

  // New user — signup complete
  await writeAuditLog({
    orgId: null, userId, action: 'auth.phone.signup_complete',
    actorScope: 'user', resourceType: 'user', resourceId: userId,
    metadata: { phone_last4: phone.slice(-4) },
    request,
  });

  return NextResponse.json({ success: true, isNewUser: true, user: { id: userId } });
}
