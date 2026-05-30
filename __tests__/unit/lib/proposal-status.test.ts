import { describe, test, expect } from 'vitest';
import { computeProposalStatus } from '@/lib/proposal-status';

describe('computeProposalStatus', () => {
  test('won outcome wins regardless of status', () => {
    expect(
      computeProposalStatus({ status: 'draft', deal_outcome: 'won', view_count: 0 }).label,
    ).toBe('Signed ✓');
    expect(
      computeProposalStatus({ status: 'archived', deal_outcome: 'won', view_count: 5 }).label,
    ).toBe('Signed ✓');
  });

  test('lost outcome wins regardless of status', () => {
    expect(
      computeProposalStatus({ status: 'published', deal_outcome: 'lost', view_count: 3 }).label,
    ).toBe('Lost ✗');
  });

  test('archived without outcome', () => {
    expect(
      computeProposalStatus({ status: 'archived', deal_outcome: null, view_count: 0 }).label,
    ).toBe('Archived');
  });

  test('draft without outcome', () => {
    expect(
      computeProposalStatus({ status: 'draft', deal_outcome: null, view_count: 0 }).label,
    ).toBe('Draft');
    // pending outcome on a draft still reads as Draft (no buyer signal yet)
    expect(
      computeProposalStatus({ status: 'draft', deal_outcome: 'pending', view_count: 0 }).label,
    ).toBe('Draft');
  });

  test('published with zero views = sent awaiting view', () => {
    const result = computeProposalStatus({
      status: 'published',
      deal_outcome: null,
      view_count: 0,
    });
    expect(result.label).toBe('Sent — awaiting view');
    expect(result.className).toContain('amber');
  });

  test('published with views = awaiting approval', () => {
    const result = computeProposalStatus({
      status: 'published',
      deal_outcome: null,
      view_count: 4,
    });
    expect(result.label).toBe('Awaiting approval');
    expect(result.className).toContain('amber');
  });

  test('pending outcome on published treated like null (no decision yet)', () => {
    expect(
      computeProposalStatus({ status: 'published', deal_outcome: 'pending', view_count: 1 })
        .label,
    ).toBe('Awaiting approval');
  });

  test('returns className with border + bg + text classes for every branch', () => {
    const inputs = [
      { status: 'draft' as const, deal_outcome: null, view_count: 0 },
      { status: 'published' as const, deal_outcome: null, view_count: 0 },
      { status: 'published' as const, deal_outcome: null, view_count: 1 },
      { status: 'archived' as const, deal_outcome: null, view_count: 0 },
      { status: 'draft' as const, deal_outcome: 'won' as const, view_count: 0 },
      { status: 'draft' as const, deal_outcome: 'lost' as const, view_count: 0 },
    ];
    for (const i of inputs) {
      const { className } = computeProposalStatus(i);
      expect(className).toMatch(/bg-/);
      expect(className).toMatch(/text-/);
      expect(className).toMatch(/border-/);
    }
  });
});
