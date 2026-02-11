import { getTierLimits } from '@/lib/tier-limits';
import { getOrgUsage } from '@/lib/usage';
import { createSupabaseServer } from '@/lib/supabase';

export interface LimitCheck {
  allowed: boolean;
  current: number;
  max: number;
}

const RESOURCE_TO_LIMIT_KEY: Record<string, string> = {
  ai_proposals: 'ai_proposals_per_month',
  proposals: 'max_proposals',
  contracts: 'max_contracts',
  reports: 'max_reports',
  clients: 'max_clients',
  members: 'max_members',
  templates: 'max_templates',
};

const RESOURCE_TO_USAGE_KEY: Record<string, string> = {
  ai_proposals: 'ai_proposals_this_month',
  proposals: 'total_proposals',
  contracts: 'total_contracts',
  reports: 'total_reports',
  clients: 'total_clients',
  members: 'total_members',
  templates: 'total_templates',
};

export async function checkLimit(
  orgId: string,
  resourceType: string,
): Promise<LimitCheck> {
  const supabase = await createSupabaseServer();

  // Get org plan
  const { data: org } = await supabase
    .from('organizations')
    .select('plan')
    .eq('id', orgId)
    .single();

  const plan = org?.plan || 'free';
  const limits = getTierLimits(plan);
  const usage = await getOrgUsage(orgId);

  const limitKey = RESOURCE_TO_LIMIT_KEY[resourceType];
  const usageKey = RESOURCE_TO_USAGE_KEY[resourceType];

  if (!limitKey || !usageKey) {
    return { allowed: true, current: 0, max: Infinity };
  }

  const max = limits[limitKey as keyof typeof limits];
  const current = usage[usageKey as keyof typeof usage];

  if (max === Infinity) {
    return { allowed: true, current, max };
  }

  return {
    allowed: current < max,
    current,
    max,
  };
}
