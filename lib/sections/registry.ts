// Phase 3 of the section-registry redesign: per-type metadata + conversion
// helpers between the legacy 9-JSONB-columns model and the new sections array.
//
// SECTION_REGISTRY is the single source of truth for how each section type
// maps to its legacy column (executive_summary → 'summary', problem_section →
// 'problem', ...) and what `sections_included` string it matches.
//
// recordToSections() reads the legacy columns and emits an ordered array of
// Section objects — that's the data shape the new editor will eventually
// drive. sectionsToColumns() does the reverse, for backfill + tests.
//
// During Phase 3 the write path is dual-write: every save derives `sections`
// from the merged row state and writes it alongside the legacy columns. The
// read path still uses legacy columns; the new array is shadow data. Phase 4
// flips the read path.
//
// ID stability caveat: this phase regenerates a fresh UUID per section on
// every derive call. That's fine while the array is write-only. Phase 4 will
// preserve incoming IDs (the editor writes the array directly, ID-stable).

import type {
  ProposalDealOutcome,
  ProposalRawStatus,
} from '@/lib/proposal-status';
import type {
  AboutStat,
  ArchRow,
  ComparisonRow,
  FeatureCard,
  NextStep,
  PricingRow,
  ProposalData,
  ProposalRecord,
  SummaryCard,
  TechItem,
  TimelinePhase,
} from '@/lib/types';
import type {
  AboutSectionData,
  ArchitectureSectionData,
  ComparisonSectionData,
  FeaturesSectionData,
  NextStepsSectionData,
  PricingSectionData,
  ProblemSectionData,
  Section,
  SectionType,
  SectionsArray,
  SummarySectionData,
  TechStackSectionData,
  TimelineSectionData,
} from './types';

interface SectionMeta<T extends SectionType> {
  type: T;
  defaultLabel: string;
  /** Matches entries in proposals.sections_included */
  legacyName: string;
  /** Column on proposals carrying this section's data */
  legacyColumn: keyof ProposalRecord;
  /** Whether this section is always present (false = comparison) */
  required: boolean;
}

export const SECTION_REGISTRY = {
  summary: {
    type: 'summary',
    defaultLabel: 'Executive Summary',
    legacyName: 'Summary',
    legacyColumn: 'executive_summary',
    required: true,
  },
  problem: {
    type: 'problem',
    defaultLabel: 'Problem',
    legacyName: 'Problem',
    legacyColumn: 'problem_section',
    required: true,
  },
  features: {
    type: 'features',
    defaultLabel: 'Features',
    legacyName: 'Features',
    legacyColumn: 'features',
    required: true,
  },
  architecture: {
    type: 'architecture',
    defaultLabel: 'Architecture',
    legacyName: 'Architecture',
    legacyColumn: 'architecture',
    required: true,
  },
  tech_stack: {
    type: 'tech_stack',
    defaultLabel: 'Tech Stack',
    legacyName: 'Tech Stack',
    legacyColumn: 'tech_stack',
    required: true,
  },
  timeline: {
    type: 'timeline',
    defaultLabel: 'Timeline',
    legacyName: 'Timeline',
    legacyColumn: 'timeline',
    required: true,
  },
  pricing: {
    type: 'pricing',
    defaultLabel: 'Pricing',
    legacyName: 'Pricing',
    legacyColumn: 'pricing',
    required: true,
  },
  about: {
    type: 'about',
    defaultLabel: 'About',
    legacyName: 'About',
    legacyColumn: 'about_section',
    required: true,
  },
  next_steps: {
    type: 'next_steps',
    defaultLabel: 'Next Steps',
    legacyName: 'Next Steps',
    legacyColumn: 'next_steps',
    required: true,
  },
  comparison: {
    type: 'comparison',
    defaultLabel: 'Comparison',
    legacyName: 'Comparison',
    legacyColumn: 'comparison',
    required: false,
  },
} as const satisfies Record<SectionType, SectionMeta<SectionType>>;

export const CANONICAL_SECTION_ORDER: ReadonlyArray<SectionType> = [
  'summary',
  'problem',
  'features',
  'architecture',
  'tech_stack',
  'timeline',
  'pricing',
  'about',
  'next_steps',
  'comparison',
];

// Subset of ProposalRecord this module actually reads. Keeping the input type
// narrow lets the helper accept partial rows (e.g. a fresh INSERT body that
// hasn't been round-tripped through Supabase yet) without sprinkling `any`.
export type SectionSourceRow = Pick<
  ProposalRecord,
  | 'executive_summary'
  | 'problem_section'
  | 'features'
  | 'architecture'
  | 'tech_stack'
  | 'timeline'
  | 'pricing'
  | 'about_section'
  | 'next_steps'
  | 'comparison'
  | 'sections_included'
  | 'template_labels'
>;

type LegacyColumnData = {
  summary: SummarySectionData;
  problem: ProblemSectionData;
  features: FeaturesSectionData;
  architecture: ArchitectureSectionData;
  tech_stack: TechStackSectionData;
  timeline: TimelineSectionData;
  pricing: PricingSectionData;
  about: AboutSectionData;
  next_steps: NextStepsSectionData;
  comparison: ComparisonSectionData;
};

function readLegacyData<T extends SectionType>(
  row: SectionSourceRow,
  type: T,
): LegacyColumnData[T] | undefined {
  switch (type) {
    case 'summary':
      return row.executive_summary as LegacyColumnData[T] | undefined;
    case 'problem':
      return row.problem_section as LegacyColumnData[T] | undefined;
    case 'features':
      return row.features as LegacyColumnData[T] | undefined;
    case 'architecture':
      return row.architecture as LegacyColumnData[T] | undefined;
    case 'tech_stack':
      return row.tech_stack as LegacyColumnData[T] | undefined;
    case 'timeline':
      return row.timeline as LegacyColumnData[T] | undefined;
    case 'pricing':
      return row.pricing as LegacyColumnData[T] | undefined;
    case 'about':
      return row.about_section as LegacyColumnData[T] | undefined;
    case 'next_steps':
      return row.next_steps as LegacyColumnData[T] | undefined;
    case 'comparison':
      return row.comparison as LegacyColumnData[T] | undefined;
  }
}

function newSectionId(): string {
  // Web Crypto API — available in Node 19+ and modern browsers. The dual-write
  // path runs server-side in Next route handlers (Node 22 on Vercel) so this
  // is always defined.
  return crypto.randomUUID();
}

/**
 * Derive the sections array from a proposal row's legacy column state.
 *
 * - Canonical order (summary → next_steps) is preserved regardless of the
 *   input row.
 * - If `sections_included` is set, only sections whose legacyName is in that
 *   list are emitted (template-driven filter).
 * - `template_labels` provides per-section label overrides keyed by legacyName.
 * - `comparison` is only emitted if it has data (it's optional in the schema).
 */
export function recordToSections(row: SectionSourceRow): SectionsArray {
  const included = row.sections_included;
  const labels = row.template_labels ?? {};
  const filter: Set<string> | null =
    Array.isArray(included) && included.length > 0
      ? new Set(included)
      : null;

  const out: Section[] = [];
  for (const type of CANONICAL_SECTION_ORDER) {
    const meta = SECTION_REGISTRY[type];
    if (filter && !filter.has(meta.legacyName)) continue;
    const data = readLegacyData(row, type);
    if (!meta.required && data === undefined) continue;
    if (data === undefined) continue;
    const label = labels[meta.legacyName] ?? meta.defaultLabel;
    out.push({
      id: newSectionId(),
      type,
      label,
      data,
    } as Section);
  }
  return out;
}

/**
 * Reverse mapping: take a sections array and emit the partial proposals row
 * needed to write the legacy columns. Used by tests today and by the Phase 4
 * editor save path tomorrow.
 *
 * Sections not present in the array do NOT clear their legacy columns —
 * callers needing that behavior should explicitly null out the unused
 * columns. This matches the dual-write contract: the array is derivative
 * during Phase 3, never destructive of the legacy data.
 */
export function sectionsToColumns(
  sections: SectionsArray,
): Partial<Pick<ProposalData,
  | 'executive_summary'
  | 'problem_section'
  | 'features'
  | 'architecture'
  | 'tech_stack'
  | 'timeline'
  | 'pricing'
  | 'about_section'
  | 'next_steps'
  | 'comparison'
>> {
  const out: Record<string, unknown> = {};
  for (const section of sections) {
    const meta = SECTION_REGISTRY[section.type];
    out[meta.legacyColumn as string] = section.data;
  }
  return out as ReturnType<typeof sectionsToColumns>;
}

// Silence unused-import warnings for types only re-exported for downstream
// callers (e.g. tests). These aren't used directly in this file but tightening
// the import list would make the file harder to evolve.
export type {
  AboutStat,
  ArchRow,
  ComparisonRow,
  FeatureCard,
  NextStep,
  PricingRow,
  ProposalDealOutcome,
  ProposalRawStatus,
  SummaryCard,
  TechItem,
  TimelinePhase,
};
