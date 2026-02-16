import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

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

  const { email, password, fullName, orgName, plan } = await request.json();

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

  // Sign up user
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        org_name: orgName,
        ...(plan && { plan }),
      },
    },
  });

  if (error) {
    // Supabase returns "User already registered" for duplicate emails
    if (error.message.toLowerCase().includes('already registered')) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Profile + org creation happens in database trigger
  return NextResponse.json({
    success: true,
    user: { id: data.user?.id, email: data.user?.email },
  });
}
