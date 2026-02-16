import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Sign out the server-set session so the user does a clean client-side login.
      // exchangeCodeForSession marks the email as verified (which is all we need).
      // Without this, the browser has a server-set session that causes 401s on API calls.
      await supabase.auth.signOut();
      return NextResponse.redirect(`${origin}/login?verified=true`);
    }
  }

  // No code or exchange failed — send to plain login
  return NextResponse.redirect(`${origin}/login`);
}
