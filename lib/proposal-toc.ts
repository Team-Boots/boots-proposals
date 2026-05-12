// Canonical proposal section list + a pure helper that produces the table of
// contents for the detail / preview pages.
//
// The detail page TOC used to be a hardcoded array inline, which meant it
// ignored `proposal.sections_included` (the editor's hide/show array) and
// `proposal.template_labels` (the per-section rename map from templates).
// Sellers who templated a proposal with "Approach" instead of "Features" still
// saw "Features" in the sidebar. Removed sections still appeared. Both were
// data we already had — the renderer just wasn't reading it.
//
// buildTocSections() is pure so the page can stay simple and the logic gets
// unit coverage. Canonical order wins; `sections_included` is treated as a
// filter, not a re-ordering, matching how ProposalEditor's tab strip behaves.

export interface TocSection {
  key: string;
  label: string;
}

export const CANONICAL_TOC_SECTIONS: ReadonlyArray<TocSection> = [
  { key: 'Cover', label: 'Cover' },
  { key: 'Summary', label: 'Executive Summary' },
  { key: 'Problem', label: 'Problem' },
  { key: 'Features', label: 'Features' },
  { key: 'Architecture', label: 'Architecture' },
  { key: 'Tech Stack', label: 'Tech Stack' },
  { key: 'Timeline', label: 'Timeline' },
  { key: 'Pricing', label: 'Pricing' },
  { key: 'About', label: 'About' },
  { key: 'Next Steps', label: 'Next Steps' },
];

export function buildTocSections(
  included: string[] | null | undefined,
  labels: Partial<Record<string, string>> | null | undefined,
  canonical: ReadonlyArray<TocSection> = CANONICAL_TOC_SECTIONS,
): TocSection[] {
  const labelMap = labels ?? {};
  const applyLabel = (s: TocSection): TocSection => ({
    key: s.key,
    label: labelMap[s.key] ?? s.label,
  });

  if (!included || included.length === 0) {
    return canonical.map(applyLabel);
  }

  const includedSet = new Set(included);
  return canonical.filter((s) => includedSet.has(s.key)).map(applyLabel);
}
