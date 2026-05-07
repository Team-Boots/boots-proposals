// Display status helper for proposals — computes the user-facing label and
// pill className from raw schema fields. Single source of truth so the list
// row, the detail panel header, and any future surfaces stay aligned.
//
// Mapping (only labels backed by real data ship today; design-mock labels like
// "Needs reply" / "Draft — missing pricing" are intentionally absent until
// Spine-5 risk flags introduces those signals).

export type ProposalRawStatus = 'draft' | 'published' | 'archived';
export type ProposalDealOutcome = 'won' | 'lost' | 'pending' | null;

export interface ProposalStatusInput {
  status: ProposalRawStatus;
  deal_outcome: ProposalDealOutcome;
  view_count: number;
  signed_at?: string | null;
}

export interface ProposalStatusDisplay {
  label: string;
  className: string;
}

export function computeProposalStatus(input: ProposalStatusInput): ProposalStatusDisplay {
  const { status, deal_outcome, view_count, signed_at } = input;

  if (deal_outcome === 'won' || signed_at) {
    return { label: 'Signed ✓', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  if (deal_outcome === 'lost') {
    return { label: 'Lost ✗', className: 'bg-red-50 text-red-700 border-red-200' };
  }
  if (status === 'archived') {
    return { label: 'Archived', className: 'bg-gray-100 text-gray-500 border-gray-200' };
  }
  if (status === 'draft') {
    return { label: 'Draft', className: 'bg-gray-100 text-gray-600 border-gray-200' };
  }
  // status === 'published'
  if (view_count === 0) {
    return { label: 'Sent — awaiting view', className: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  return { label: 'Awaiting approval', className: 'bg-amber-50 text-amber-700 border-amber-200' };
}
