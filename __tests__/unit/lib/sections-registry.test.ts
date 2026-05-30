import { describe, test, expect } from 'vitest';
import {
  CANONICAL_SECTION_ORDER,
  recordToSections,
  sectionsToColumns,
  SECTION_REGISTRY,
  type SectionSourceRow,
} from '@/lib/sections/registry';

// A row with realistic content for every section type. recordToSections()
// should emit one entry per filled section, in canonical order.
function fullRow(overrides: Partial<SectionSourceRow> = {}): SectionSourceRow {
  return {
    executive_summary: { overview_paragraphs: ['Summary p1'], cards: [] },
    problem_section: { title: 'The problem', paragraphs: ['p1'] },
    features: { intro: 'Features intro', items: [] },
    architecture: { intro: 'Arch intro', rows: [], note: 'note' },
    tech_stack: [{ category: 'Frontend', items: ['React'] }],
    timeline: [{ phase: 'Discovery', duration: '2w', deliverables: [] }],
    pricing: {
      intro: 'Pricing intro',
      rows: [],
      total_label: 'Total',
      total_amount: '$10,000',
      notes: [],
    },
    about_section: { paragraphs: ['About p1'], stats: [] },
    next_steps: { steps: [], footer: 'footer' },
    comparison: undefined,
    sections_included: undefined,
    template_labels: undefined,
    ...overrides,
  } as SectionSourceRow;
}

describe('recordToSections', () => {
  test('emits one section per legacy column in canonical order', () => {
    const sections = recordToSections(fullRow());
    expect(sections.map((s) => s.type)).toEqual([
      'summary',
      'problem',
      'features',
      'architecture',
      'tech_stack',
      'timeline',
      'pricing',
      'about',
      'next_steps',
    ]);
    // comparison is undefined in the row → not emitted.
  });

  test('emits comparison only when data is present', () => {
    const withComparison = recordToSections(
      fullRow({
        comparison: { intro: 'vs others', rows: [] },
      }),
    );
    expect(withComparison.find((s) => s.type === 'comparison')).toBeDefined();
  });

  test('every emitted section has a fresh UUID id', () => {
    const sections = recordToSections(fullRow());
    const ids = sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length); // all unique
    for (const id of ids) {
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    }
  });

  test('default labels match the registry when template_labels is empty', () => {
    const sections = recordToSections(fullRow());
    const summary = sections.find((s) => s.type === 'summary');
    expect(summary?.label).toBe('Executive Summary');
    const features = sections.find((s) => s.type === 'features');
    expect(features?.label).toBe('Features');
  });

  test('template_labels override the default label per legacyName', () => {
    const sections = recordToSections(
      fullRow({
        template_labels: { Features: 'Approach', Summary: 'TL;DR' },
      }),
    );
    expect(sections.find((s) => s.type === 'features')?.label).toBe(
      'Approach',
    );
    expect(sections.find((s) => s.type === 'summary')?.label).toBe('TL;DR');
  });

  test('sections_included filters the array but preserves canonical order', () => {
    const sections = recordToSections(
      fullRow({
        // Deliberately out of canonical order to prove order isn't taken from
        // the filter list.
        sections_included: ['Pricing', 'Summary', 'Features'],
      }),
    );
    expect(sections.map((s) => s.type)).toEqual([
      'summary',
      'features',
      'pricing',
    ]);
  });

  test('empty sections_included is treated as null (no filter)', () => {
    const sections = recordToSections(fullRow({ sections_included: [] }));
    expect(sections.length).toBe(9); // all required sections present
  });

  test('unknown legacyName in sections_included is silently ignored', () => {
    const sections = recordToSections(
      fullRow({
        sections_included: ['Summary', 'TotallyMadeUp'],
      }),
    );
    expect(sections.map((s) => s.type)).toEqual(['summary']);
  });

  test('data payload references the legacy column value directly', () => {
    const row = fullRow();
    const sections = recordToSections(row);
    const summary = sections.find((s) => s.type === 'summary');
    expect(summary?.data).toEqual(row.executive_summary);
  });
});

describe('sectionsToColumns', () => {
  test('reverse of recordToSections for the section data only', () => {
    const row = fullRow({
      comparison: { intro: 'vs others', rows: [] },
    });
    const sections = recordToSections(row);
    const columns = sectionsToColumns(sections);
    expect(columns.executive_summary).toEqual(row.executive_summary);
    expect(columns.problem_section).toEqual(row.problem_section);
    expect(columns.features).toEqual(row.features);
    expect(columns.architecture).toEqual(row.architecture);
    expect(columns.tech_stack).toEqual(row.tech_stack);
    expect(columns.timeline).toEqual(row.timeline);
    expect(columns.pricing).toEqual(row.pricing);
    expect(columns.about_section).toEqual(row.about_section);
    expect(columns.next_steps).toEqual(row.next_steps);
    expect(columns.comparison).toEqual(row.comparison);
  });

  test('filtered sections result in a partial columns object', () => {
    const sections = recordToSections(
      fullRow({ sections_included: ['Summary', 'Pricing'] }),
    );
    const columns = sectionsToColumns(sections);
    expect(Object.keys(columns).sort()).toEqual(['executive_summary', 'pricing']);
  });
});

// The from-brief and brain/generate routes insert a row with empty-stub
// section payloads. The PR 4a dual-write at insert time hands those stubs
// directly to recordToSections. These tests pin the stub shape so a future
// change to either route (or to the registry's required-vs-emit policy)
// surfaces here rather than in a runtime null-data panic.
describe('recordToSections on empty-stub insert payloads', () => {
  function emptyStubRow(): SectionSourceRow {
    return {
      executive_summary: { overview_paragraphs: [], cards: [] },
      problem_section: { title: 'Why This Matters', paragraphs: [] },
      features: { intro: '', items: [] },
      architecture: { intro: '', rows: [], note: '' },
      tech_stack: [],
      timeline: [],
      pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
      about_section: { paragraphs: [], stats: [] },
      next_steps: { steps: [], footer: '' },
      comparison: undefined,
      sections_included: undefined,
      template_labels: undefined,
    } as SectionSourceRow;
  }

  test('emits the canonical 9 required sections (comparison absent)', () => {
    const sections = recordToSections(emptyStubRow());
    expect(sections.map((s) => s.type)).toEqual([
      'summary',
      'problem',
      'features',
      'architecture',
      'tech_stack',
      'timeline',
      'pricing',
      'about',
      'next_steps',
    ]);
  });

  test('every section data payload matches the legacy stub shape', () => {
    const row = emptyStubRow();
    const sections = recordToSections(row);
    expect(sections.find((s) => s.type === 'summary')?.data).toEqual(
      row.executive_summary,
    );
    expect(sections.find((s) => s.type === 'tech_stack')?.data).toEqual(
      row.tech_stack,
    );
    expect(sections.find((s) => s.type === 'next_steps')?.data).toEqual(
      row.next_steps,
    );
  });
});

describe('SECTION_REGISTRY', () => {
  test('every canonical type has a registry entry', () => {
    for (const type of CANONICAL_SECTION_ORDER) {
      expect(SECTION_REGISTRY[type]).toBeDefined();
    }
  });

  test('legacyName values are unique', () => {
    const names = Object.values(SECTION_REGISTRY).map((m) => m.legacyName);
    expect(new Set(names).size).toBe(names.length);
  });

  test('legacyColumn values are unique', () => {
    const cols = Object.values(SECTION_REGISTRY).map((m) => m.legacyColumn);
    expect(new Set(cols).size).toBe(cols.length);
  });

  test('only comparison is optional', () => {
    const optional = Object.values(SECTION_REGISTRY).filter((m) => !m.required);
    expect(optional.map((m) => m.type)).toEqual(['comparison']);
  });
});
