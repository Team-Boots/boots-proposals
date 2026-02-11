import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';

// POST /api/auth/forgot-password — Send password reset email
export async function POST(request: NextRequest) {
  const { email } = await request.json();
  const supabase = await createSupabaseServer();

  // Always return 200 to prevent user enumeration
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${request.nextUrl.origin}/auth/callback`,
  });

  return NextResponse.json({ success: true });
}
