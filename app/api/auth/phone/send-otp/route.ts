import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';

const E164_PATTERN = /^\+[1-9]\d{6,14}$/;

// POST /api/auth/phone/send-otp — Send SMS OTP for phone login/signup
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'phone-otp', RATE_LIMITS.otpSend);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many OTP requests. Please wait a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const { phone, fullName, orgName } = await request.json();

  if (!phone || typeof phone !== 'string' || !E164_PATTERN.test(phone)) {
    return NextResponse.json(
      { error: 'Valid phone number in E.164 format is required (e.g. +15551234567)' },
      { status: 422 },
    );
  }

  const supabase = await createSupabaseServer();

  // signInWithOtp creates the user on first send if they don't exist
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: {
      data: {
        ...(fullName && { full_name: fullName }),
        ...(orgName && { org_name: orgName }),
      },
    },
  });

  // Always return success to prevent phone enumeration
  if (error) {
    console.error('[phone-otp] Failed to send OTP:', error.message);
  }

  await writeAuditLog({
    orgId: null,
    userId: null,
    action: 'auth.phone.otp_sent',
    actorScope: 'system',
    resourceType: 'phone',
    metadata: { phone_last4: phone.slice(-4) },
    request,
  });

  return NextResponse.json({ success: true });
}
