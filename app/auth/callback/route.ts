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

    // Team invite — the admin used inviteUserByEmail which sends a magic link
    // with type=invite. After exchange we create the org membership using the
    // metadata that was embedded when the invite was sent.
    if (type === 'invite') {
      const supabase = await createSupabaseServer();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);

      if (error || !data.user) {
        return NextResponse.redirect(`${origin}/login?error=invite_failed`);
      }

      const user = data.user;
      const meta = user.user_metadata as Record<string, string> | undefined;
      const pendingOrgId = meta?.invited_to_org_id;
      const pendingRole = meta?.invited_with_role || 'member';
      const invitedBy = meta?.invited_by_user_id || null;

      if (pendingOrgId) {
        const admin = supabaseAdmin();

        // Ensure the profile row exists (DB trigger may or may not have fired yet).
        // Only set active_org_id on a fresh profile — don't overwrite an
        // existing user's active org if they already belong to another org.
        const { data: existingProfile } = await admin
          .from('profiles')
          .select('id, active_org_id')
          .eq('id', user.id)
          .maybeSingle();

        if (!existingProfile) {
          await admin.from('profiles').insert({
            id: user.id,
            full_name: user.email?.split('@')[0] || '',
            active_org_id: pendingOrgId,
          });
        } else if (!existingProfile.active_org_id) {
          await admin
            .from('profiles')
            .update({ active_org_id: pendingOrgId })
            .eq('id', user.id);
        }

        // Create the org membership only if it doesn't already exist.
        const { data: existing } = await admin
          .from('org_members')
          .select('id')
          .eq('org_id', pendingOrgId)
          .eq('profile_id', user.id)
          .maybeSingle();

        if (!existing) {
          await admin.from('org_members').insert({
            org_id: pendingOrgId,
            profile_id: user.id,
            role: pendingRole,
            invited_by: invitedBy,
            invited_at: new Date().toISOString(),
            accepted_at: new Date().toISOString(),
          });
        }
      }

      // Redirect to the app — the session cookie is already set by exchangeCodeForSession.
      return NextResponse.redirect(`${origin}/dashboard`);
    }

    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const provider = data.user.app_metadata?.provider;

      if (provider === 'google') {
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

        // No org membership — first-time Google user, must claim an invite code
        return NextResponse.redirect(`${origin}/signup/complete`);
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
