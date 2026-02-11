import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/** Admin client that bypasses RLS. Use for test setup/teardown only.
 *  persistSession is disabled to prevent localStorage contamination from
 *  authenticated test clients overriding the service role Authorization header. */
export function getAdminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Anon client for testing public access (no auth session). */
export function getAnonClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface TestOrgContext {
  client: SupabaseClient;
  userId: string;
  orgId: string;
  email: string;
  cleanup: () => Promise<void>;
}

/**
 * Creates a test user via Supabase Auth admin API.
 * The handle_new_user trigger auto-provisions: profile, org, and membership.
 * Returns an authenticated client scoped to that user's org.
 */
export async function createTestOrgWithClient(orgName: string): Promise<TestOrgContext> {
  const admin = getAdminClient();
  const email = `test-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
  const password = 'test-password-123!';

  // Create user via admin API (bypasses email confirmation)
  const { data: userData, error: userError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `${orgName} User`, org_name: orgName },
  });

  if (userError) throw new Error(`Failed to create test user: ${userError.message}`);

  // Poll for the profile created by the handle_new_user trigger.
  // The trigger fires on INSERT into auth.users and creates org + profile + membership.
  // We retry because there can be a small delay between the auth API response and
  // the trigger transaction committing.
  let profile: { active_org_id: string } | null = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 500));
    const { data } = await admin
      .from('profiles')
      .select('active_org_id')
      .eq('id', userData.user.id)
      .single();
    if (data?.active_org_id) {
      profile = data;
      break;
    }
  }

  if (!profile?.active_org_id) {
    throw new Error('Profile or org not created by trigger after 5s. Check handle_new_user function.');
  }

  // Sign in as this user to get an authenticated client.
  // Each client gets a unique storage key to prevent localStorage collisions
  // when multiple test files run in parallel (avoids "Multiple GoTrueClient" issues).
  const storageKey = `test-${userData.user.id}`;
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { storageKey },
  });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });

  if (signInError) throw new Error(`Failed to sign in test user: ${signInError.message}`);

  return {
    client,
    userId: userData.user.id,
    orgId: profile.active_org_id,
    email,
    cleanup: async () => {
      // Delete in reverse dependency order
      // The admin client bypasses RLS so it can clean everything
      await admin.from('page_views').delete().eq('org_id', profile.active_org_id);
      await admin.from('reports').delete().eq('org_id', profile.active_org_id);
      await admin.from('contracts').delete().eq('org_id', profile.active_org_id);
      await admin.from('proposals').delete().eq('org_id', profile.active_org_id);
      await admin.from('templates').delete().eq('org_id', profile.active_org_id);
      await admin.from('clients').delete().eq('org_id', profile.active_org_id);
      await admin.from('services').delete().eq('org_id', profile.active_org_id);
      await admin.from('jobs').delete().eq('org_id', profile.active_org_id);
      await admin.from('audit_log').delete().eq('org_id', profile.active_org_id);
      await admin.from('invoices').delete().eq('org_id', profile.active_org_id);
      await admin.from('subscriptions').delete().eq('org_id', profile.active_org_id);
      await admin.from('org_members').delete().eq('org_id', profile.active_org_id);
      await admin.from('profiles').delete().eq('id', userData.user.id);
      await admin.from('organizations').delete().eq('id', profile.active_org_id);
      await admin.auth.admin.deleteUser(userData.user.id);
    },
  };
}
