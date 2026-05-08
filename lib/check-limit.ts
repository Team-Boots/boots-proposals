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
  skills: 'max_skills',
};

const RESOURCE_TO_USAGE_KEY: Record<string, string> = {
  ai_proposals: 'ai_proposals_this_month',
  proposals: 'total_proposals',
  contracts: 'total_contracts',
  reports: 'total_reports',
  clients: 'total_clients',
  members: 'total_members',
  skills: 'total_skills',
};

export async function checkLimit(
  orgId: string,
  resourceType: string,
): Promise<LimitCheck> {
  try {
    const supabase = await createSupabaseServer();

    // Get org plan
    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .select('plan')
      .eq('id', orgId)
      .single();

    if (orgError) {
      console.error('[check-limit] Failed to fetch org plan:', orgError.message, `(code: ${orgError.code})`);
    }

    const plan = org?.plan || 'free';
    const limits = getTierLimits(plan);
    const usage = await getOrgUsage(orgId);

    const limitKey = RESOURCE_TO_LIMIT_KEY[resourceType];
    const usageKey = RESOURCE_TO_USAGE_KEY[resourceType];

    if (!limitKey || !usageKey) {
      return { allowed: true, current: 0, max: Infinity };
    }

    const max = limits[limitKey as keyof typeof limits] as number;
    const current = usage[usageKey as keyof typeof usage];

    if (max === Infinity) {
      return { allowed: true, current, max };
    }

    return {
      allowed: current < max,
      current,
      max,
    };
  } catch (err) {
    // If usage/limit check fails, allow the operation but log the error.
    // Blocking a paying customer because of a transient DB error is worse
    // than temporarily allowing an over-limit operation.
    console.error('[check-limit] Failed to check limit, allowing operation:', err);
    return { allowed: true, current: 0, max: Infinity };
  }
}
