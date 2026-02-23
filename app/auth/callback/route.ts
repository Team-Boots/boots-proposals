import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const type = searchParams.get('type');

    // Password recovery — exchange the code to get a recovery session, then let
    // the user set their new password on /reset-password. Do NOT sign out here.
    if (type === 'recovery') {
      const supabase = await createSupabaseServer();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}/reset-password`);
      }
      return NextResponse.redirect(`${origin}/login`);
    }

    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const provider = data.user.app_metadata?.provider;

      if (provider === 'google') {
        // Google OAuth callback — check if this user has already claimed an invite code
        const admin = supabaseAdmin();
        const { data: invite } = await admin
          .from('invite_codes')
          .select('id')
          .eq('used_by', data.user.id)
          .maybeSingle();

        if (!invite) {
          // First-time Google user — must claim an invite code before entering the app
          return NextResponse.redirect(`${origin}/signup/complete`);
        }

        // Returning Google user — redirect via login page so the browser
        // client initializes the session properly (server-side redirects
        // set cookies but the browser Supabase client needs a full page load)
        return NextResponse.redirect(`${origin}/login?google=returning`);
      }

      // Email verification callback — sign out the server-set session so the user
      // does a clean client-side login. exchangeCodeForSession marks the email as
      // verified (which is all we need here). Without this signOut, the browser has
      // a server-set session that causes 401s on subsequent API calls.
      await supabase.auth.signOut();
      return NextResponse.redirect(`${origin}/login?verified=true`);
    }
  }

  // No code or exchange failed — send to plain login
  return NextResponse.redirect(`${origin}/login`);
}
