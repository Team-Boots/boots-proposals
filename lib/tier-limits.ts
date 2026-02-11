/**
 * Single source of truth for all plan tier limits.
 */

export interface TierLimits {
  ai_proposals_per_month: number;
  max_proposals: number;
  max_contracts: number;
  max_reports: number;
  max_clients: number;
  max_members: number;
  max_templates: number;
}

const TIER_LIMITS: Record<string, TierLimits> = {
  free: {
    ai_proposals_per_month: 3,
    max_proposals: 10,
    max_contracts: 5,
    max_reports: 5,
    max_clients: 5,
    max_members: 1,
    max_templates: 2,
  },
  starter: {
    ai_proposals_per_month: 25,
    max_proposals: 100,
    max_contracts: 50,
    max_reports: 50,
    max_clients: 25,
    max_members: 3,
    max_templates: Infinity,
  },
  professional: {
    ai_proposals_per_month: Infinity,
    max_proposals: Infinity,
    max_contracts: Infinity,
    max_reports: Infinity,
    max_clients: Infinity,
    max_members: 10,
    max_templates: Infinity,
  },
  enterprise: {
    ai_proposals_per_month: Infinity,
    max_proposals: Infinity,
    max_contracts: Infinity,
    max_reports: Infinity,
    max_clients: Infinity,
    max_members: Infinity,
    max_templates: Infinity,
  },
};

export function getTierLimits(plan: string): TierLimits {
  const limits = TIER_LIMITS[plan];
  if (!limits) {
    throw new Error(`Unknown plan: ${plan}`);
  }
  return limits;
}
