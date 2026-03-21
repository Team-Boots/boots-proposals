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

  // Fetch orgs, owner members, proposals counts, waitlist, and settings in parallel
  const [orgsResult, ownersResult, proposalCountsResult, waitlistResult, settingsResult] =
    await Promise.allSettled([
      admin
        .from('organizations')
        .select('id, name, is_test, plan, created_at')
        .order('created_at', { ascending: false }),
      admin
        .from('org_members')
        .select('org_id, profile_id, profiles(full_name)')
        .eq('role', 'owner'),
      admin
        .from('proposals')
        .select('org_id'),
      admin
        .from('waitlist')
        .select('id, email, source, created_at')
        .order('created_at', { ascending: false }),
      admin
        .from('system_settings')
        .select('key, value')
        .eq('key', 'launch_limit')
        .single(),
    ]);

  // Extract orgs
  const orgsData = orgsResult.status === 'fulfilled' ? orgsResult.value : null;
  if (orgsData?.error) {
    return NextResponse.json({ error: safeError(orgsData.error) }, { status: 500 });
  }
  const orgList = orgsData?.data || [];

  // Build owner map (org_id → { full_name, profile_id })
  const ownerMap = new Map<string, { full_name: string; profile_id: string }>();
  if (ownersResult.status === 'fulfilled' && ownersResult.value.data) {
    for (const m of ownersResult.value.data) {
      const profile = m.profiles as unknown as { full_name: string } | null;
      ownerMap.set(m.org_id, {
        full_name: profile?.full_name || '',
        profile_id: m.profile_id,
      });
    }
  }

  // Get owner emails from auth.users
  const ownerProfileIds = [...ownerMap.values()].map((o) => o.profile_id);
  const emailMap = new Map<string, string>();
  if (ownerProfileIds.length > 0) {
    const { data: authData } = await admin.auth.admin.listUsers({ perPage: 1000 });
    if (authData?.users) {
      for (const u of authData.users) {
        if (ownerProfileIds.includes(u.id) && u.email) {
          emailMap.set(u.id, u.email);
        }
      }
    }
  }

  // Count proposals per org
  const proposalCounts = new Map<string, number>();
  if (proposalCountsResult.status === 'fulfilled' && proposalCountsResult.value.data) {
    for (const p of proposalCountsResult.value.data) {
      proposalCounts.set(p.org_id, (proposalCounts.get(p.org_id) || 0) + 1);
    }
  }

  // Merge org data with owner info and proposal counts
  const enrichedOrgs = orgList.map((org) => {
    const owner = ownerMap.get(org.id);
    return {
      id: org.id,
      name: org.name,
      is_test: org.is_test,
      plan: org.plan,
      created_at: org.created_at,
      owner_name: owner?.full_name || null,
      owner_email: owner ? emailMap.get(owner.profile_id) || null : null,
      proposal_count: proposalCounts.get(org.id) || 0,
    };
  });

  // Extract waitlist
  const waitlistData = waitlistResult.status === 'fulfilled' ? waitlistResult.value : null;
  if (waitlistData?.error) {
    return NextResponse.json({ error: safeError(waitlistData.error) }, { status: 500 });
  }
  const waitlist = waitlistData?.data || [];

  // Extract launch limit
  const settingsData = settingsResult.status === 'fulfilled' ? settingsResult.value.data : null;
  const launchLimit = settingsData?.value?.limit ?? 50;

  // Compute stats
  const totalOrgs = enrichedOrgs.length;
  const testOrgs = enrichedOrgs.filter((o) => o.is_test).length;
  const realOrgs = totalOrgs - testOrgs;

  return NextResponse.json({
    orgs: enrichedOrgs,
    waitlist,
    launch_limit: launchLimit,
    stats: {
      total_orgs: totalOrgs,
      real_orgs: realOrgs,
      test_orgs: testOrgs,
      waitlist_count: waitlist.length,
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
