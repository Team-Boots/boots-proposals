import { createSupabaseServer } from '@/lib/supabase';

export interface OrgUsage {
  ai_proposals_this_month: number;
  total_proposals: number;
  total_contracts: number;
  total_reports: number;
  total_clients: number;
  total_members: number;
  total_templates: number;
}

export async function getOrgUsage(orgId: string): Promise<OrgUsage> {
  const supabase = await createSupabaseServer();

  // Start of current month in UTC
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const [proposals, contracts, reports, clients, members, templates, aiJobs] =
    await Promise.all([
      supabase.from('proposals').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
      supabase.from('contracts').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
      supabase.from('reports').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
      supabase.from('clients').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
      supabase.from('org_members').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
      supabase.from('templates').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
      supabase
        .from('jobs')
        .select('id', { count: 'exact', head: true })
        .eq('org_id', orgId)
        .eq('job_type', 'generate_proposal')
        .eq('status', 'completed')
        .gte('created_at', monthStart),
    ]);

  return {
    ai_proposals_this_month: aiJobs.count ?? 0,
    total_proposals: proposals.count ?? 0,
    total_contracts: contracts.count ?? 0,
    total_reports: reports.count ?? 0,
    total_clients: clients.count ?? 0,
    total_members: members.count ?? 0,
    total_templates: templates.count ?? 0,
  };
}
