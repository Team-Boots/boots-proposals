// Lifecycle stage mapper for proposals — translates the (status, deal_outcome,
// view_count) signals on a proposal row into the seven-stage LifecycleStage
// taxonomy used by the redesign's stepper and pipeline UI.
//
// Parallel to lib/proposal-status.ts (display labels). This module deliberately
// has no opinion on labels or colors — it only computes WHERE a proposal sits
// on the lifecycle, leaving rendering to STAGE_META in components/lifecycle/types.
//
// Three stages (reviewed, deposit, onboarding) have no data signal in the
// current schema, so no proposal advances into them yet. They remain in the
// stepper for future PRs that add the underlying columns.

import type { LifecycleStage } from '@/components/lifecycle/types';
import type { ProposalStatusInput } from '@/lib/proposal-status';

export type ResolvedLifecycle =
  | { kind: 'active'; stage: LifecycleStage }
  | { kind: 'lost'; lastStage: LifecycleStage }
  | { kind: 'archived' };

export function resolveLifecycleStage(input: ProposalStatusInput): ResolvedLifecycle {
  const { status, deal_outcome, view_count, signed_at } = input;

  if (deal_outcome === 'won' || signed_at) {
    return { kind: 'active', stage: 'signed' };
  }

  if (deal_outcome === 'lost') {
    return { kind: 'lost', lastStage: inferLastStage(status, view_count) };
  }

  if (status === 'archived') {
    return { kind: 'archived' };
  }

  if (status === 'draft') {
    return { kind: 'active', stage: 'generated' };
  }

  // status === 'published'
  if (view_count > 0) {
    return { kind: 'active', stage: 'viewed' };
  }
  return { kind: 'active', stage: 'sent' };
}

function inferLastStage(
  status: ProposalStatusInput['status'],
  view_count: number,
): LifecycleStage {
  if (view_count > 0) return 'viewed';
  if (status === 'published') return 'sent';
  return 'generated';
}

// Attention-bucket taxonomy for the pipeline workspace. The pipeline now
// groups proposals by what the seller needs to do (triage queue) rather than
// by raw lifecycle stage. Buckets are derived from ResolvedLifecycle so the
// stage-resolution logic above remains the single source of truth.
//
// - attention : buyer is engaged but the deal isn't decided — the seller's
//               next action is here. Maps to active/viewed today; future
//               signals (changes_requested, risk flags) will widen this.
// - inflight  : in motion but not waiting on the seller — drafts, sent-not-
//               yet-viewed, and reviewed proposals.
// - won       : signed and beyond. Collapsed by default in the UI.
// - lost      : closed-lost. Collapsed by default.
// - archived  : explicit archive without an outcome decision.
export type AttentionBucket =
  | 'attention'
  | 'inflight'
  | 'won'
  | 'lost'
  | 'archived';

export function resolveAttentionBucket(r: ResolvedLifecycle): AttentionBucket {
  if (r.kind === 'archived') return 'archived';
  if (r.kind === 'lost') return 'lost';
  if (r.stage === 'signed' || r.stage === 'deposit' || r.stage === 'onboarding') {
    return 'won';
  }
  if (r.stage === 'viewed') return 'attention';
  return 'inflight';
}
