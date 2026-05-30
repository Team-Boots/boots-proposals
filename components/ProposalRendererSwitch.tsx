'use client';

// Renders either the legacy ProposalRenderer (reads from 9 hardcoded section
// columns via ProposalData) or ProposalRendererV2 (reads from the sections
// jsonb array), gated on NEXT_PUBLIC_PROPOSAL_EDITOR_V2.
//
// Three pages render proposals: /preview/[id], /proposals/[id], /p/[slug].
// Putting the flag check in one wrapper means a single source of truth for the
// V2 read-path flip (until PR 4c removes the flag entirely).
//
// V2 fallback for legacy rows: if proposal.sections is empty (a row last
// touched before Phase 3 dual-write that hasn't been backfilled yet), derive
// it on the fly via recordToSections so the renderer always has a value.

import ProposalRenderer from './ProposalRenderer';
import ProposalRendererV2 from './ProposalRendererV2';
import {
  recordToProposal,
  type OrgBranding,
  type ProposalRecord,
} from '@/lib/types';
import { recordToSections } from '@/lib/sections/registry';

const V2_ENABLED = process.env.NEXT_PUBLIC_PROPOSAL_EDITOR_V2 === 'true';

interface ProposalRendererSwitchProps {
  proposal: ProposalRecord;
  orgBranding?: OrgBranding;
}

export default function ProposalRendererSwitch({
  proposal,
  orgBranding,
}: ProposalRendererSwitchProps) {
  const data = recordToProposal(proposal);
  if (!V2_ENABLED) {
    return <ProposalRenderer data={data} orgBranding={orgBranding} />;
  }
  const sections =
    Array.isArray(proposal.sections) && proposal.sections.length > 0
      ? proposal.sections
      : recordToSections(proposal);
  return <ProposalRendererV2 data={data} sections={sections} orgBranding={orgBranding} />;
}
