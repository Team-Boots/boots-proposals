/**
 * Canonical proposal section tabs and template-section mapping.
 *
 * Source of truth for the proposal wizard's tab list. `ProposalEditor` imports
 * `TABS`/`Tab` from here, and the template-selection handoff uses
 * `mapTemplateSections` to turn a template's `sections_config` into the
 * canonical tab labels that `ProposalEditor`'s `activeTabs` filter understands.
 *
 * Each tab is bound to a specific typed field on `ProposalData`, so templates
 * whose sections don't map to a canonical tab are dropped (and the caller
 * toasts the user about it).
 */

export const TABS = [
  'Cover',
  'Summary',
  'Problem',
  'Features',
  'Architecture',
  'Tech Stack',
  'Timeline',
  'Pricing',
  'About',
  'Next Steps',
] as const;

export type Tab = (typeof TABS)[number];

/**
 * Canonical section keys that the Boots AI template builder is instructed to
 * emit on each `sections_config` entry. Preferred over label matching because
 * it's stable across phrasing changes in the AI prompt.
 */
const KEY_TO_TAB: Record<string, Tab> = {
  cover: 'Cover',
  summary: 'Summary',
  executive_summary: 'Summary',
  problem: 'Problem',
  problem_statement: 'Problem',
  features: 'Features',
  solution: 'Features',
  solution_overview: 'Features',
  architecture: 'Architecture',
  tech_stack: 'Tech Stack',
  technology: 'Tech Stack',
  timeline: 'Timeline',
  deliverables: 'Timeline',
  milestones: 'Timeline',
  schedule: 'Timeline',
  pricing: 'Pricing',
  investment: 'Pricing',
  cost: 'Pricing',
  budget: 'Pricing',
  payment_terms: 'Pricing',
  about: 'About',
  team: 'About',
  qualifications: 'About',
  company: 'About',
  responsibilities: 'About',
  client_vendor_responsibilities: 'About',
  next_steps: 'Next Steps',
  cta: 'Next Steps',
  acceptance_criteria: 'Features',
  change_order: 'Next Steps',
  change_order_process: 'Next Steps',
};

/**
 * Fallback label aliases — used when a template's section `key` is missing or
 * unknown. Keys are pre-normalized (lowercased, whitespace-collapsed).
 *
 * Matched in two passes: exact full-label match, then token/substring match
 * (e.g. "Cover Page" matches the "cover" alias, "Team & Qualifications"
 * matches "team").
 */
const LABEL_TO_TAB: Record<string, Tab> = {
  // Cover
  'cover': 'Cover',
  'cover page': 'Cover',
  'title page': 'Cover',
  'title': 'Cover',
  // Summary
  'summary': 'Summary',
  'executive summary': 'Summary',
  'exec summary': 'Summary',
  'overview': 'Summary',
  // Problem
  'problem': 'Problem',
  'problem statement': 'Problem',
  'challenges': 'Problem',
  'current challenge': 'Problem',
  'why this matters': 'Problem',
  'project understanding': 'Problem',
  'understanding': 'Problem',
  'background': 'Problem',
  // Features / Solution
  'features': 'Features',
  'solution': 'Features',
  'our solution': 'Features',
  'solution overview': 'Features',
  'our approach': 'Features',
  'approach': 'Features',
  'scope': 'Features',
  'scope of work': 'Features',
  "what's included": 'Features',
  'whats included': 'Features',
  'case studies': 'Features',
  'case study': 'Features',
  // Architecture
  'architecture': 'Architecture',
  'system design': 'Architecture',
  'technical approach': 'Architecture',
  // Tech Stack
  'tech stack': 'Tech Stack',
  'technology': 'Tech Stack',
  'technologies': 'Tech Stack',
  // Timeline / Deliverables
  'timeline': 'Timeline',
  'deliverables': 'Timeline',
  'deliverables & timeline': 'Timeline',
  'timeline & milestones': 'Timeline',
  'milestones': 'Timeline',
  'schedule': 'Timeline',
  'timeline & process': 'Timeline',
  // Pricing / Payment
  'pricing': 'Pricing',
  'pricing & investment': 'Pricing',
  'investment': 'Pricing',
  'cost': 'Pricing',
  'budget': 'Pricing',
  'payment terms': 'Pricing',
  'payment': 'Pricing',
  // About / Team / Responsibilities
  'about': 'About',
  'about us': 'About',
  'team': 'About',
  'team & qualifications': 'About',
  'qualifications': 'About',
  'who we are': 'About',
  'company': 'About',
  'responsibilities': 'About',
  'client & vendor responsibilities': 'About',
  'client vendor responsibilities': 'About',
  'roles & responsibilities': 'About',
  // Next Steps / Process
  'next steps': 'Next Steps',
  'call to action': 'Next Steps',
  'cta': 'Next Steps',
  'close': 'Next Steps',
  'change order process': 'Next Steps',
  'change orders': 'Next Steps',
  // Features / Scope (SOW-specific)
  'acceptance criteria': 'Features',
  'success criteria': 'Features',
  'requirements': 'Features',
};

function normalizeLabel(raw: string): string {
  // Lowercase, strip parenthetical qualifiers like "(3 bullet summaries)",
  // then collapse whitespace.
  return raw
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Sorted aliases for token/substring matching — longer keys first so that
 * e.g. "tech stack" wins over "tech" when both could match.
 */
const SORTED_ALIAS_KEYS = Object.keys(LABEL_TO_TAB).sort((a, b) => b.length - a.length);

function fuzzyLabelMatch(normalized: string): Tab | undefined {
  for (const key of SORTED_ALIAS_KEYS) {
    // Word-boundary substring match so "team" matches "team & qualifications"
    // but "cover" does NOT accidentally match "discover".
    const pattern = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    if (pattern.test(normalized)) return LABEL_TO_TAB[key];
  }
  return undefined;
}

export interface TemplateSectionEntry {
  key?: string;
  label: string;
  required?: boolean;
}

export interface MapTemplateSectionsResult {
  /** Canonical tabs, de-duplicated, in the order they appeared in the template. */
  mapped: Tab[];
  /** Section labels that could not be mapped and were dropped. */
  dropped: string[];
  /** Maps canonical tab name to original template label (only when they differ). */
  labels: Partial<Record<Tab, string>>;
}

/**
 * Map a template's `sections_config` entries to canonical proposal tabs.
 *
 * Prefers the `key` field (stable, canonical) over the `label` field
 * (human-readable, may vary). De-duplicates while preserving template order.
 */
export function mapTemplateSections(
  sections: TemplateSectionEntry[],
): MapTemplateSectionsResult {
  const mapped: Tab[] = [];
  const dropped: string[] = [];
  const labels: Partial<Record<Tab, string>> = {};
  const seen = new Set<Tab>();

  for (const section of sections) {
    const keyNorm = section.key?.toLowerCase().trim();
    const byKey = keyNorm ? KEY_TO_TAB[keyNorm] : undefined;
    const normalized = normalizeLabel(section.label ?? '');
    const byLabelExact = byKey ? undefined : LABEL_TO_TAB[normalized];
    const byLabelFuzzy = byKey || byLabelExact ? undefined : fuzzyLabelMatch(normalized);
    const tab = byKey ?? byLabelExact ?? byLabelFuzzy;

    if (tab) {
      if (!seen.has(tab)) {
        seen.add(tab);
        mapped.push(tab);
        // Preserve original label when it differs from the canonical tab name
        if (section.label && section.label !== tab) {
          labels[tab] = section.label;
        }
      }
    } else {
      dropped.push(section.label ?? section.key ?? 'Unknown section');
    }
  }

  return { mapped, dropped, labels };
}
