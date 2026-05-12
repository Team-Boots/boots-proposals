import { describe, test, expect } from 'vitest';
import {
  buildTocSections,
  CANONICAL_TOC_SECTIONS,
} from '@/lib/proposal-toc';

describe('buildTocSections', () => {
  test('null included list returns the full canonical TOC', () => {
    const result = buildTocSections(null, null);
    expect(result).toEqual([...CANONICAL_TOC_SECTIONS]);
  });

  test('undefined included list returns the full canonical TOC', () => {
    const result = buildTocSections(undefined, undefined);
    expect(result).toEqual([...CANONICAL_TOC_SECTIONS]);
  });

  test('empty included list is treated the same as null (full TOC)', () => {
    const result = buildTocSections([], null);
    expect(result).toEqual([...CANONICAL_TOC_SECTIONS]);
  });

  test('included list filters to listed keys but preserves canonical order', () => {
    // Caller passes in reverse order — the result must still be canonical order.
    const result = buildTocSections(['Pricing', 'Cover', 'Features'], null);
    expect(result.map((s) => s.key)).toEqual(['Cover', 'Features', 'Pricing']);
  });

  test('template_labels override the default label for a given key', () => {
    const result = buildTocSections(null, { Features: 'Approach' });
    const features = result.find((s) => s.key === 'Features');
    expect(features?.label).toBe('Approach');
    // Sibling labels are untouched.
    const summary = result.find((s) => s.key === 'Summary');
    expect(summary?.label).toBe('Executive Summary');
  });

  test('unknown keys in template_labels are silently ignored', () => {
    const result = buildTocSections(null, {
      'Nonexistent Section': 'Should not appear',
    });
    expect(result.map((s) => s.key)).toEqual(
      CANONICAL_TOC_SECTIONS.map((s) => s.key),
    );
    expect(
      result.find((s) => s.label === 'Should not appear'),
    ).toBeUndefined();
  });

  test('filter and labels combine: filtered list with renamed labels', () => {
    const result = buildTocSections(['Cover', 'Features'], {
      Features: 'Approach',
    });
    expect(result).toEqual([
      { key: 'Cover', label: 'Cover' },
      { key: 'Features', label: 'Approach' },
    ]);
  });

  test('included key not present in canonical is silently dropped', () => {
    // If the editor someday writes an unknown section name to sections_included
    // (e.g. a typo from a template), it should not crash or appear in the TOC.
    const result = buildTocSections(['Cover', 'TotallyMadeUp'], null);
    expect(result.map((s) => s.key)).toEqual(['Cover']);
  });
});
