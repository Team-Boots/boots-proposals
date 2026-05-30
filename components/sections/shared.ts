// Shared form props + tailwind class constants for V2 section sub-forms.
//
// Each section form takes a typed `data` payload (one of the SectionData
// variants from lib/sections/types.ts), plus the proposalId + proposalContext
// needed by SectionAIToolbar. They never receive the section's `id` — the
// V2 editor host handles ID stability and passes only the data slice down.

import type { ProposalContextAnswers } from '@/lib/types';
import type { Section, SectionType } from '@/lib/sections/types';
import { BRAND } from '@/config/brand';

export interface SectionFormProps<T> {
  data: T;
  proposalId: string | null;
  proposalContext: ProposalContextAnswers;
  onChange: (next: T) => void;
}

// Default `data` payloads for each SectionType. Used by the V2 editor's
// "Add Section" flow when the user adds a section type that isn't already
// present on the proposal. Mirrors the per-section defaults in
// `lib/types.ts`'s `emptyProposal()` — keep them in sync if those defaults
// drift.
export function defaultSectionData(type: SectionType): Section['data'] {
  switch (type) {
    case 'summary':
      return { overview_paragraphs: [''], cards: [] };
    case 'problem':
      return { title: 'Why This Matters', paragraphs: [''] };
    case 'features':
      return { intro: '', items: [] };
    case 'architecture':
      return { intro: '', rows: [], note: 'Full interactive architecture diagram available in supplementary materials' };
    case 'tech_stack':
      return [];
    case 'timeline':
      return [];
    case 'pricing':
      return { intro: '', rows: [], total_label: 'Total Project Investment', total_amount: '', notes: [] };
    case 'about':
      return {
        paragraphs: [...BRAND.proposal.aboutParagraphs],
        stats: [...BRAND.proposal.aboutStats],
      };
    case 'next_steps':
      return {
        steps: [...BRAND.proposal.nextSteps],
        footer: BRAND.proposal.nextStepsFooter,
      };
    case 'comparison':
      return { intro: '', rows: [] };
  }
}

export const inputClass =
  'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30';

export const textareaClass = `${inputClass} min-h-[100px] resize-y`;

export const labelClass = 'block text-sm font-medium text-gray-900 mb-1';
