// Phase 3 of the section-registry redesign: a discriminated-union model for
// proposal sections, replacing the 9-hardcoded-JSONB-columns scheme.
//
// Each Section variant carries a typed `data` payload that matches its legacy
// column's shape exactly. This lets recordToSections() / sectionsToColumns()
// round-trip without information loss, and lets the future editor (Phase 4)
// render a schema-driven form from `data` without per-type JSX.
//
// "Cover" is NOT a section type in this phase. Cover-style data lives at the
// proposal-row level (project_name, client_name, subtitle, ...) and isn't part
// of the JSONB body. Phase 4 can promote Cover into the array if the editor
// needs to reorder/rename it.

import type {
  AboutStat,
  ArchRow,
  ComparisonRow,
  FeatureCard,
  NextStep,
  PricingRow,
  SummaryCard,
  TechItem,
  TimelinePhase,
} from '@/lib/types';

export type SectionType =
  | 'summary'
  | 'problem'
  | 'features'
  | 'architecture'
  | 'tech_stack'
  | 'timeline'
  | 'pricing'
  | 'about'
  | 'next_steps'
  | 'comparison';

export interface SummarySectionData {
  overview_paragraphs: string[];
  cards: SummaryCard[];
}

export interface ProblemSectionData {
  title: string;
  paragraphs: string[];
}

export interface FeaturesSectionData {
  intro: string;
  items: FeatureCard[];
}

export interface ArchitectureSectionData {
  intro: string;
  rows: ArchRow[];
  note: string;
}

export type TechStackSectionData = TechItem[];

export type TimelineSectionData = TimelinePhase[];

export interface PricingSectionData {
  intro: string;
  rows: PricingRow[];
  total_label: string;
  total_amount: string;
  notes: string[];
}

export interface AboutSectionData {
  paragraphs: string[];
  stats: AboutStat[];
}

export interface NextStepsSectionData {
  steps: NextStep[];
  footer: string;
}

export interface ComparisonSectionData {
  intro: string;
  rows: ComparisonRow[];
}

interface BaseSection<T extends SectionType, D> {
  id: string;
  type: T;
  label: string;
  data: D;
}

export type Section =
  | BaseSection<'summary', SummarySectionData>
  | BaseSection<'problem', ProblemSectionData>
  | BaseSection<'features', FeaturesSectionData>
  | BaseSection<'architecture', ArchitectureSectionData>
  | BaseSection<'tech_stack', TechStackSectionData>
  | BaseSection<'timeline', TimelineSectionData>
  | BaseSection<'pricing', PricingSectionData>
  | BaseSection<'about', AboutSectionData>
  | BaseSection<'next_steps', NextStepsSectionData>
  | BaseSection<'comparison', ComparisonSectionData>;

export type SectionsArray = Section[];
