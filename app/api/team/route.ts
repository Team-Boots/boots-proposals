import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { supabaseAdmin } from '@/lib/supabase';
import { checkLimit } from '@/lib/check-limit';
import { writeAuditLog } from '@/lib/audit-log';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function GET() {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  const { data: members, error } = await supabase
    .from('org_members')
    .select('id, profile_id, role, accepted_at, profiles!profile_id(full_name)')
    .eq('org_id', ctx.orgId)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Fetch emails from auth.users via admin client
  const admin = supabaseAdmin();
  const profileIds = (members || []).map((m) => m.profile_id);
  const emailMap: Record<string, string> = {};

  if (profileIds.length > 0) {
    const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
    for (const u of users || []) {
      if (profileIds.includes(u.id) && u.email) {
        emailMap[u.id] = u.email;
      }
    }
  }

  const result = (members || []).map((m) => ({
    id: m.id,
    profile_id: m.profile_id,
    full_name: (m.profiles as unknown as { full_name: string } | null)?.full_name || '',
    email: emailMap[m.profile_id] || '',
    role: m.role,
    accepted_at: m.accepted_at,
  }));

  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const { email, role } = body;

  if (!email || !role) {
    return NextResponse.json({ error: 'Email and role are required' }, { status: 400 });
  }

  if (!['admin', 'member', 'viewer'].includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  // Look up user by email via admin client
  const admin = supabaseAdmin();
  const { data: { users }, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });

  if (listError) {
    return NextResponse.json({ error: 'Failed to look up user' }, { status: 500 });
  }

  const targetUser = (users || []).find((u) => u.email?.toLowerCase() === email.toLowerCase());

  // Check team member limit before any insert or invite
  const limit = await checkLimit(ctx.orgId, 'members');
  if (!limit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'members',
      current: limit.current,
      max: limit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  if (!targetUser) {
    // User does not exist yet — send a Supabase magic-link invite.
    // After the user clicks the link the auth callback will create their
    // org_members row using the metadata we attach here.
    const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${APP_URL}/auth/callback`,
      data: {
        invited_to_org_id: ctx.orgId,
        invited_with_role: role,
        invited_by_user_id: ctx.userId,
      },
    });

    if (inviteError) {
      return NextResponse.json({ error: inviteError.message }, { status: 500 });
    }

    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'team.member_invited',
      actorScope: 'user', resourceType: 'team',
      metadata: { email, role }, request,
    });

    return NextResponse.json({ ok: true, invited: true });
  }

  // User already exists — check if they're already a member
  const supabase = await createSupabaseServer();
  const { data: existing } = await supabase
    .from('org_members')
    .select('id')
    .eq('org_id', ctx.orgId)
    .eq('profile_id', targetUser.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ error: 'User is already a member of this organization' }, { status: 409 });
  }

  // Insert new member directly (existing user — no invite email needed)
  const { error: insertError } = await supabase
    .from('org_members')
    .insert({
      org_id: ctx.orgId,
      profile_id: targetUser.id,
      role,
      invited_by: ctx.userId,
      invited_at: new Date().toISOString(),
      accepted_at: new Date().toISOString(),
    });

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'team.member_added',
    actorScope: 'user', resourceType: 'team',
    metadata: { email, role }, request,
  });

  return NextResponse.json({ ok: true, invited: false });
}
