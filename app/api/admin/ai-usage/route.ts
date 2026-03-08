import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { supabaseAdmin } from '@/lib/supabase';
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';
import { safeError } from '@/lib/api-error';

export async function GET(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  // Admin gating — only platform admin org owners/admins can access
  if (ctx.orgId !== PLATFORM_ADMIN_ORG_ID || !['owner', 'admin'].includes(ctx.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const admin = supabaseAdmin();

  const period = request.nextUrl.searchParams.get('period') || '30d';
  const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;
  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString();

  // Fetch ALL jobs across ALL orgs (service-role bypasses RLS)
  const { data: jobs, error } = await admin
    .from('jobs')
    .select('id, org_id, job_type, status, actual_tokens, actual_cost_cents, error, error_code, created_at, completed_at')
    .gte('created_at', sinceStr)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  const allJobs = jobs || [];

  // Collect unique org IDs for name lookup
  const orgIds = [...new Set(allJobs.map((j) => j.org_id))];

  // Fetch org names
  const { data: orgs } = orgIds.length > 0
    ? await admin
        .from('organizations')
        .select('id, name, plan')
        .in('id', orgIds)
    : { data: [] };

  const orgMap = new Map((orgs || []).map((o) => [o.id, o]));

  // ── Aggregate metrics ──────────────────────────────────────────────
  const totalJobs = allJobs.length;
  const completedJobs = allJobs.filter((j) => j.status === 'completed');
  const totalTokens = completedJobs.reduce((sum, j) => sum + (j.actual_tokens || 0), 0);
  const totalCostCents = completedJobs.reduce((sum, j) => sum + (j.actual_cost_cents || 0), 0);
  const avgCostPerJob = completedJobs.length > 0
    ? Math.round(totalCostCents / completedJobs.length)
    : 0;

  // ── By-org breakdown ───────────────────────────────────────────────
  const orgAgg: Record<string, { job_count: number; total_tokens: number; total_cost_cents: number }> = {};
  for (const j of allJobs) {
    if (!orgAgg[j.org_id]) {
      orgAgg[j.org_id] = { job_count: 0, total_tokens: 0, total_cost_cents: 0 };
    }
    orgAgg[j.org_id].job_count++;
    orgAgg[j.org_id].total_tokens += j.actual_tokens || 0;
    orgAgg[j.org_id].total_cost_cents += j.actual_cost_cents || 0;
  }

  const byOrg = Object.entries(orgAgg).map(([orgId, agg]) => {
    const org = orgMap.get(orgId);
    return {
      org_id: orgId,
      org_name: org?.name || 'Unknown',
      plan: org?.plan || 'free',
      ...agg,
    };
  }).sort((a, b) => b.total_cost_cents - a.total_cost_cents);

  // ── Error distribution ─────────────────────────────────────────────
  const errorDistribution: Record<string, number> = {};
  for (const j of allJobs) {
    if (j.error_code) {
      errorDistribution[j.error_code] = (errorDistribution[j.error_code] || 0) + 1;
    }
  }

  // ── By job type ────────────────────────────────────────────────────
  const byJobType: Record<string, { count: number; total_tokens: number; total_cost_cents: number }> = {};
  for (const j of allJobs) {
    if (!byJobType[j.job_type]) {
      byJobType[j.job_type] = { count: 0, total_tokens: 0, total_cost_cents: 0 };
    }
    byJobType[j.job_type].count++;
    byJobType[j.job_type].total_tokens += j.actual_tokens || 0;
    byJobType[j.job_type].total_cost_cents += j.actual_cost_cents || 0;
  }

  // ── Recent jobs (last 50) ──────────────────────────────────────────
  const recentJobs = allJobs.slice(0, 50).map((j) => ({
    id: j.id,
    org_name: orgMap.get(j.org_id)?.name || 'Unknown',
    job_type: j.job_type,
    status: j.status,
    actual_tokens: j.actual_tokens,
    actual_cost_cents: j.actual_cost_cents,
    error_code: j.error_code,
    created_at: j.created_at,
  }));

  // ── Launch signup + waitlist counts ───────────────────────────────
  // Read launch limit from system_settings (dynamic, not hard-coded)
  const settingsResult = await admin
    .from('system_settings')
    .select('value')
    .eq('key', 'launch_limit');

  const settingsRow = Array.isArray(settingsResult?.data)
    ? settingsResult.data[0]
    : settingsResult?.data;
  const signupLimit = settingsRow?.value?.limit ?? 50;

  // Count only real orgs (exclude test orgs)
  const { count: signupCount } = await admin
    .from('organizations')
    .select('*', { count: 'exact', head: true })
    .eq('is_test', false);

  const { count: waitlistCount } = await admin
    .from('waitlist')
    .select('*', { count: 'exact', head: true });

  return NextResponse.json({
    total_jobs: totalJobs,
    total_tokens: totalTokens,
    total_cost_cents: totalCostCents,
    avg_cost_per_job: avgCostPerJob,
    by_org: byOrg,
    error_distribution: errorDistribution,
    by_job_type: byJobType,
    recent_jobs: recentJobs,
    period,
    launch: {
      signup_count: signupCount ?? 0,
      signup_limit: signupLimit,
      waitlist_count: waitlistCount ?? 0,
    },
  });
}
