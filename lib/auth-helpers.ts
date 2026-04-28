import { createSupabaseServer } from './supabase';

export interface SessionContext {
  userId: string;
  orgId: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
}

// Get the current user's session and org context
// Returns null if not authenticated — logs specific failure reason for debugging
export async function getSessionContext(): Promise<SessionContext | null> {
  try {
    const supabase = await createSupabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError) {
      console.error('[auth] getUser() failed:', authError.message, `(status: ${authError.status})`);
      return null;
    }

    if (!user) {
      // No error but no user — not authenticated (expected for unauthenticated requests)
      return null;
    }

    // Get profile with active org
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('active_org_id')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('[auth] Failed to fetch profile for user', user.id, ':', profileError.message, `(code: ${profileError.code})`);
      return null;
    }

    if (!profile?.active_org_id) {
      console.warn('[auth] User', user.id, 'has no active_org_id — may need onboarding');
      return null;
    }

    // Get role in active org
    const { data: membership, error: memberError } = await supabase
      .from('org_members')
      .select('role')
      .eq('profile_id', user.id)
      .eq('org_id', profile.active_org_id)
      .single();

    if (memberError) {
      console.error('[auth] Failed to fetch org_members for user', user.id, 'org', profile.active_org_id, ':', memberError.message, `(code: ${memberError.code})`);
      return null;
    }

    if (!membership) {
      console.warn('[auth] User', user.id, 'has no membership in org', profile.active_org_id);
      return null;
    }

    return {
      userId: user.id,
      orgId: profile.active_org_id,
      role: membership.role as SessionContext['role'],
    };
  } catch (err) {
    console.error('[auth] getSessionContext() threw unexpectedly:', err);
    return null;
  }
}

// Require authentication — returns Response(401) if not authenticated.
// Usage in routes: const ctx = await requireSession(); if (ctx instanceof Response) return ctx;
export async function requireSession(): Promise<SessionContext | Response> {
  const ctx = await getSessionContext();
  if (!ctx) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return ctx;
}

// Require specific role — returns Response(403) if insufficient.
// Usage in routes: const ctx = await requireRole('admin'); if (ctx instanceof Response) return ctx;
export async function requireRole(
  ...allowedRoles: SessionContext['role'][]
): Promise<SessionContext | Response> {
  const result = await requireSession();
  if (result instanceof Response) return result;
  if (!allowedRoles.includes(result.role)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }
  return result;
}
