import type { SupabaseClient } from '@supabase/supabase-js';

export const BRAIN_CONTENT_TYPES = [
  'service',
  'pricing',
  'voice',
  'case_study',
  'proposal_pattern',
  'company_profile',
] as const;

export type BrainContentType = (typeof BRAIN_CONTENT_TYPES)[number];

export type BrainBreakdown = Record<BrainContentType, boolean>;

export interface BrainReadiness {
  pct: number;
  breakdown: BrainBreakdown;
}

export function emptyBreakdown(): BrainBreakdown {
  return {
    service: false,
    pricing: false,
    voice: false,
    case_study: false,
    proposal_pattern: false,
    company_profile: false,
  };
}

export type BrainCardStatus = 'missing' | 'review' | 'ready';

// 0 → missing, 1-2 → needs review, 3+ → ready
export function statusForCount(count: number): BrainCardStatus {
  if (count <= 0) return 'missing';
  if (count < 3) return 'review';
  return 'ready';
}

export function readinessFromRows(
  rows: ReadonlyArray<{ content_type: string }>,
): BrainReadiness {
  const breakdown = emptyBreakdown();
  for (const row of rows) {
    const t = row.content_type as BrainContentType;
    if (t in breakdown) breakdown[t] = true;
  }
  const present = Object.values(breakdown).filter(Boolean).length;
  const pct = Math.round((present / BRAIN_CONTENT_TYPES.length) * 100);
  return { pct, breakdown };
}

// Reads org_brain rows for the given org and returns the readiness shape.
// Throws on Supabase errors so the caller decides how to surface them.
export async function getBrainReadiness(
  supabase: SupabaseClient,
  orgId: string,
): Promise<BrainReadiness> {
  const { data, error } = await supabase
    .from('org_brain')
    .select('content_type')
    .eq('org_id', orgId);

  if (error) throw error;

  return readinessFromRows(data ?? []);
}
