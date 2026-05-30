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
  max_skills: number;
  custom_branding: boolean;
  watermark_removable: boolean;
}

const TIER_LIMITS: Record<string, TierLimits> = {
  free: {
    ai_proposals_per_month: 3,
    max_proposals: 10,
    max_contracts: 5,
    max_reports: 0,
    max_clients: 5,
    max_members: 1,
    max_skills: 3,
    custom_branding: true,
    watermark_removable: false,
  },
  starter: {
    ai_proposals_per_month: 25,
    max_proposals: 100,
    max_contracts: 50,
    max_reports: 0,
    max_clients: 25,
    max_members: 3,
    max_skills: 10,
    custom_branding: true,
    watermark_removable: false,
  },
  professional: {
    ai_proposals_per_month: Infinity,
    max_proposals: Infinity,
    max_contracts: Infinity,
    max_reports: 0,
    max_clients: Infinity,
    max_members: 10,
    max_skills: Infinity,
    custom_branding: true,
    watermark_removable: true,
  },
  enterprise: {
    ai_proposals_per_month: Infinity,
    max_proposals: Infinity,
    max_contracts: Infinity,
    max_reports: Infinity,
    max_clients: Infinity,
    max_members: Infinity,
    max_skills: Infinity,
    custom_branding: true,
    watermark_removable: true,
  },
};

export function getTierLimits(plan: string): TierLimits {
  const limits = TIER_LIMITS[plan];
  if (!limits) {
    throw new Error(`Unknown plan: ${plan}`);
  }
  return limits;
}
