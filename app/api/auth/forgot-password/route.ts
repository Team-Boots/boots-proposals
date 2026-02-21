import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { checkRateLimit } from '@/lib/rate-limit';

// Tight limit: 3 resets per 5 minutes per IP (prevents email flooding)
const FORGOT_PW_LIMIT = { max: 3, windowSeconds: 300 };

// POST /api/auth/forgot-password — Send password reset email
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'forgot-password', FORGOT_PW_LIMIT);
  if (!rl.allowed) {
    // Still return 200 to prevent user enumeration — but don't actually send
    return NextResponse.json({ success: true });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email) {
    return NextResponse.json({ error: 'Email is required' }, { status: 422 });
  }

  const supabase = await createSupabaseServer();

  // Always return 200 to prevent user enumeration
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${request.nextUrl.origin}/auth/callback`,
  });

  return NextResponse.json({ success: true });
}
