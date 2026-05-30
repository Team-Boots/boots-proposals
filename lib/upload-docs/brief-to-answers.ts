// Adapter: DealBrief (the worker's nested {value,status,evidence} extraction
// shape) -> ProposalContextAnswers (the flat shape the editor's per-section
// prepopulate flow expects).
//
// Why this exists: the Upload Docs from-brief route writes the approved Deal
// Brief into proposal_context.answers, then navigates to /edit/[id]. The editor
// (ProposalEditor.tsx) reads that answers row back and feeds it as `context` to
// POST /api/proposals/draft-section. That route's DraftSectionSchema requires a
// FLAT ProposalContextAnswers shape — { projectName?, problemStatement?,
// deliverables?: string, timeline?: string, ... }. The raw DealBrief has
// `deliverables`/`timeline` as objects, so without this adapter every
// draft-section call fails Zod validation (400) and the proposal opens empty.
//
// Contract (load-bearing): every value returned here is `string | undefined`
// — never an empty string, never a nested object/array. The prepopulate prompts
// interpolate `ctx.field ?? fallback`, and `??` only catches null/undefined, so
// emitting '' would suppress the prompt's sensible default. Missing/empty brief
// fields therefore map to `undefined`, not ''.

import type {
  DealBrief,
  ListField,
  StringField,
} from '@/lib/upload-docs/deal-brief-schema';
import type { ProposalContextAnswers } from '@/lib/types';

function fromString(field: StringField): string | undefined {
  const v = field.value.trim();
  return v.length > 0 ? v : undefined;
}

function fromList(field: ListField): string | undefined {
  const items = field.value.map((s) => s.trim()).filter((s) => s.length > 0);
  return items.length > 0 ? items.join(', ') : undefined;
}

/**
 * Flatten a DealBrief into the ProposalContextAnswers shape consumed by the
 * editor's per-section prepopulate prompts (lib/prompts/section-prompts.ts).
 *
 * Field mapping rationale:
 * - projectName    ← projectGoal (prompts render it as "Project: …", so the
 *                    goal is a stronger signal than the client name);
 *                    falls back to clientName.
 * - problemStatement ← painPoints (the current-state prompt asks for the
 *                    client's problems, which is exactly the pain points list).
 * - deliverables   ← deliverables.
 * - timeline       ← timeline.
 * - investmentRange ← budgetSignal (closest signal to investment), falling
 *                    back to pricingModel.
 * - technologies   ← no DealBrief field maps here; left undefined so the
 *                    prompt's own fallback applies.
 *
 * status/evidence and the unmapped brief fields (primaryContact, approvalTerms)
 * are intentionally dropped — the rich brief is still preserved in
 * jobs.result.brief by the worker for provenance.
 */
export function briefToAnswers(brief: DealBrief): ProposalContextAnswers {
  return {
    projectName: fromString(brief.projectGoal) ?? fromString(brief.clientName),
    problemStatement: fromList(brief.painPoints),
    deliverables: fromList(brief.deliverables),
    timeline: fromString(brief.timeline),
    investmentRange: fromString(brief.budgetSignal) ?? fromString(brief.pricingModel),
    technologies: undefined,
  };
}
