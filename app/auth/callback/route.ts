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
      // identities reliably reflects which provider was used for this OAuth exchange —
      // app_metadata.provider is the primary provider (set at account creation) and stays
      // 'email' even when a Google-linked user signs in via Google.
      const isGoogleSignIn = data.user.identities?.some(i => i.provider === 'google') ?? false;

      if (isGoogleSignIn) {
        const admin = supabaseAdmin();

        // Check if this Google user already has an org membership (returning user).
        // This catches users who existed before the invite code system AND users
        // who claimed an invite code previously.
        const { data: membership } = await admin
          .from('org_members')
          .select('id')
          .eq('profile_id', data.user.id)
          .limit(1)
          .maybeSingle();

        if (membership) {
          // Returning Google user — redirect via login page so the browser
          // client initializes the session properly (server-side redirects
          // set cookies but the browser Supabase client needs a full page load)
          return NextResponse.redirect(`${origin}/login?google=returning`);
        }

        // No org membership — first-time Google user, send straight to onboarding
        return NextResponse.redirect(`${origin}/onboarding`);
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
