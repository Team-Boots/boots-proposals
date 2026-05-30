import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';

// POST /api/auth/signup — Create account + org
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

  let body: { email?: string; password?: string; fullName?: string; orgName?: string; plan?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  const { email, password, fullName, orgName, plan } = body;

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

    switch (error.code) {
      case 'weak_password':
        return NextResponse.json(
          {
            error:
              'Password must include at least one uppercase letter, one lowercase letter, one number, and one special character (e.g. ! @ # $).',
          },
          { status: 422 },
        );
      case 'over_email_send_rate_limit':
      case 'over_request_rate_limit':
        return NextResponse.json(
          { error: 'Too many signup attempts. Please wait a few minutes and try again.' },
          { status: 429 },
        );
      case 'validation_failed':
        return NextResponse.json(
          { error: 'Please check your email and password and try again.' },
          { status: 422 },
        );
      default:
        return NextResponse.json({ error: 'Signup failed. Please try again.' }, { status: 400 });
    }
  }

  // Audit: signup success (org_id null here — org is created by DB trigger, not yet known)
  await writeAuditLog({
    orgId: null, userId: data.user?.id ?? null, action: 'auth.signup.success',
    actorScope: 'user', resourceType: 'user', resourceId: data.user?.id,
    metadata: { email: data.user?.email, plan: plan || 'free' },
    request,
  });

  // Profile + org creation happens in database trigger
  // If Supabase email confirmation is enabled, signUp returns no session —
  // the client must show a "check your email" screen instead of redirecting.
  return NextResponse.json({
    success: true,
    user: { id: data.user?.id, email: data.user?.email },
    needsEmailConfirmation: !data.session,
  });
}
