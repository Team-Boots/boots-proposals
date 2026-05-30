export type RfpStatus = 'met' | 'gap' | 'verify' | 'pending' | 'na';

export type RfpCategory = 'Mandatory' | 'Technical' | 'Pricing' | 'Operational';

export interface RfpRequirement {
  id: string;
  code: string;
  category: RfpCategory;
  requirement: string;
  evidence?: string | null;
  mappedSection: string | null;
  status: RfpStatus;
  brainConfidence?: number | null;
}

export interface RfpStatusCounts {
  met: number;
  gap: number;
  verify: number;
  pending: number;
  na: number;
}

export const RFP_STATUS_LABELS: Record<RfpStatus, string> = {
  met: 'Met',
  gap: 'Gap',
  verify: 'Verify',
  pending: 'Pending',
  na: 'N/A',
};

export const RFP_STATUS_PILL_CLASS: Record<RfpStatus, string> = {
  met: 'pill-approved',
  gap: 'pill-changes',
  verify: 'pill-review',
  pending: 'pill-draft',
  na: 'pill-draft',
};

export function countByStatus(reqs: readonly RfpRequirement[]): RfpStatusCounts {
  const counts: RfpStatusCounts = { met: 0, gap: 0, verify: 0, pending: 0, na: 0 };
  for (const r of reqs) counts[r.status] += 1;
  return counts;
}

// Readiness excludes N/A from the denominator — they don't apply to this
// response, so they cannot be "met" or "unmet" and would dilute the score.
export function readinessPercent(counts: RfpStatusCounts): number {
  const applicable = counts.met + counts.gap + counts.verify + counts.pending;
  if (applicable === 0) return 0;
  return Math.round((counts.met / applicable) * 100);
}
