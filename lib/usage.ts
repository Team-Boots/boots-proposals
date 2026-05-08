import { createSupabaseServer } from '@/lib/supabase';

export interface OrgUsage {
  ai_proposals_this_month: number;
  total_proposals: number;
  total_contracts: number;
  total_reports: number;
  total_clients: number;
  total_members: number;
  total_skills: number;
}

interface CountResult {
  count: number | null;
  error: { message: string; code: string } | null;
}

// Extract count from a settled promise result, logging errors instead of throwing
function extractCount(
  result: PromiseSettledResult<CountResult>,
  label: string,
): number {
  if (result.status === 'rejected') {
    console.error(`[usage] ${label} query rejected:`, result.reason);
    return 0;
  }
  if (result.value.error) {
    console.error(`[usage] ${label} query error:`, result.value.error.message, `(code: ${result.value.error.code})`);
    return 0;
  }
  return result.value.count ?? 0;
}

export async function getOrgUsage(orgId: string): Promise<OrgUsage> {
  const supabase = await createSupabaseServer();

  // Start of current month in UTC
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  // Use Promise.allSettled so one failed query doesn't kill all usage data
  const results = await Promise.allSettled([
    supabase.from('proposals').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
    supabase.from('contracts').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
    supabase.from('reports').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
    supabase.from('clients').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
    supabase.from('org_members').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
    supabase
      .from('jobs')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('job_type', 'generate_proposal')
      .eq('status', 'completed')
      .gte('created_at', monthStart),
    supabase.from('user_skills').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
  ]);

  const [proposals, contracts, reports, clients, members, aiJobs, skills] = results;

  return {
    ai_proposals_this_month: extractCount(aiJobs, 'ai_jobs'),
    total_proposals: extractCount(proposals, 'proposals'),
    total_contracts: extractCount(contracts, 'contracts'),
    total_reports: extractCount(reports, 'reports'),
    total_clients: extractCount(clients, 'clients'),
    total_members: extractCount(members, 'members'),
    total_skills: extractCount(skills, 'skills'),
  };
}
