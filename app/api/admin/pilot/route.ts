import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { supabaseAdmin } from '@/lib/supabase';
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

export async function GET(_request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  if (ctx.orgId !== PLATFORM_ADMIN_ORG_ID || !['owner', 'admin'].includes(ctx.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const admin = supabaseAdmin();

  // Fetch orgs with owner profile info
  const { data: orgs, error: orgsError } = await admin
    .from('organizations')
    .select('id, name, is_test, plan, created_at, owner_profile:profiles!org_members(full_name, email), proposal_count:proposals(count)')
    .order('created_at', { ascending: false });

  if (orgsError) {
    return NextResponse.json({ error: safeError(orgsError) }, { status: 500 });
  }

  // Fetch waitlist
  const { data: waitlist, error: waitlistError } = await admin
    .from('waitlist')
    .select('id, email, source, created_at')
    .order('created_at', { ascending: false });

  if (waitlistError) {
    return NextResponse.json({ error: safeError(waitlistError) }, { status: 500 });
  }

  // Fetch launch_limit from system_settings
  const { data: settingsData } = await admin
    .from('system_settings')
    .select('key, value')
    .eq('key', 'launch_limit')
    .single();

  const launchLimit = settingsData?.value?.limit ?? 50;

  // Compute stats
  const orgList = orgs || [];
  const totalOrgs = orgList.length;
  const testOrgs = orgList.filter((o: Record<string, unknown>) => o.is_test).length;
  const realOrgs = totalOrgs - testOrgs;

  return NextResponse.json({
    orgs: orgList,
    waitlist: waitlist || [],
    launch_limit: launchLimit,
    stats: {
      total_orgs: totalOrgs,
      real_orgs: realOrgs,
      test_orgs: testOrgs,
      waitlist_count: (waitlist || []).length,
    },
  });
}

export async function PATCH(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  if (ctx.orgId !== PLATFORM_ADMIN_ORG_ID || !['owner', 'admin'].includes(ctx.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const { action } = body;

  if (!action) {
    return NextResponse.json({ error: 'Missing action' }, { status: 400 });
  }

  const admin = supabaseAdmin();

  if (action === 'set_test') {
    const { org_id, is_test } = body;

    if (!org_id || typeof org_id !== 'string') {
      return NextResponse.json({ error: 'Invalid or missing org_id' }, { status: 400 });
    }

    await admin
      .from('organizations')
      .update({ is_test: Boolean(is_test) })
      .eq('id', org_id);

    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'admin.org_set_test',
      actorScope: 'user', resourceType: 'organization', resourceId: org_id,
      metadata: { is_test: !is_test }, request,
    });

    return NextResponse.json({ success: true });
  }

  if (action === 'set_limit') {
    const { limit } = body;

    if (typeof limit !== 'number' || limit <= 0) {
      return NextResponse.json({ error: 'Limit must be a positive number' }, { status: 400 });
    }

    await admin
      .from('system_settings')
      .upsert({ key: 'launch_limit', value: { limit } });

    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'admin.limit_changed',
      actorScope: 'user', resourceType: 'system_settings',
      metadata: { new_limit: limit }, request,
    });

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}
