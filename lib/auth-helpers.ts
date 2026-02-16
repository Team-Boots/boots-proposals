import { createSupabaseServer } from './supabase';

export interface SessionContext {
  userId: string;
  orgId: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
}

// Get the current user's session and org context
// Returns null if not authenticated
export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createSupabaseServer();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    console.warn('[auth] getUser failed:', error?.message || 'no user');
    return null;
  }

  // Get profile with active org
  const { data: profile } = await supabase
    .from('profiles')
    .select('active_org_id')
    .eq('id', user.id)
    .single();

  if (!profile?.active_org_id) {
    console.warn('[auth] No active_org_id for user:', user.id);
    return null;
  }

  // Get role in active org
  const { data: membership } = await supabase
    .from('org_members')
    .select('role')
    .eq('profile_id', user.id)
    .eq('org_id', profile.active_org_id)
    .single();

  if (!membership) {
    console.warn('[auth] No membership for user:', user.id, 'org:', profile.active_org_id);
    return null;
  }

  return {
    userId: user.id,
    orgId: profile.active_org_id,
    role: membership.role,
  };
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
