import { describe, test, expect } from 'vitest';
import {
  resolveAttentionBucket,
  resolveLifecycleStage,
} from '@/lib/proposal-lifecycle';

describe('resolveLifecycleStage', () => {
  test('draft maps to generated', () => {
    expect(
      resolveLifecycleStage({ status: 'draft', deal_outcome: null, view_count: 0 }),
    ).toEqual({ kind: 'active', stage: 'generated' });
  });

  test('published with zero views maps to sent', () => {
    expect(
      resolveLifecycleStage({ status: 'published', deal_outcome: null, view_count: 0 }),
    ).toEqual({ kind: 'active', stage: 'sent' });
  });

  test('published with views maps to viewed', () => {
    expect(
      resolveLifecycleStage({ status: 'published', deal_outcome: null, view_count: 5 }),
    ).toEqual({ kind: 'active', stage: 'viewed' });
  });

  test('won outcome maps to active/signed regardless of underlying status', () => {
    expect(
      resolveLifecycleStage({ status: 'published', deal_outcome: 'won', view_count: 5 }),
    ).toEqual({ kind: 'active', stage: 'signed' });
    expect(
      resolveLifecycleStage({ status: 'draft', deal_outcome: 'won', view_count: 0 }),
    ).toEqual({ kind: 'active', stage: 'signed' });
  });

  test('won outcome wins over archived (archive-after-close should not undo the win)', () => {
    expect(
      resolveLifecycleStage({ status: 'archived', deal_outcome: 'won', view_count: 5 }),
    ).toEqual({ kind: 'active', stage: 'signed' });
  });

  test('lost outcome carries the furthest-reached stage', () => {
    expect(
      resolveLifecycleStage({ status: 'published', deal_outcome: 'lost', view_count: 5 }),
    ).toEqual({ kind: 'lost', lastStage: 'viewed' });
    expect(
      resolveLifecycleStage({ status: 'published', deal_outcome: 'lost', view_count: 0 }),
    ).toEqual({ kind: 'lost', lastStage: 'sent' });
    expect(
      resolveLifecycleStage({ status: 'draft', deal_outcome: 'lost', view_count: 0 }),
    ).toEqual({ kind: 'lost', lastStage: 'generated' });
  });

  test('archived without outcome maps to archived', () => {
    expect(
      resolveLifecycleStage({ status: 'archived', deal_outcome: null, view_count: 0 }),
    ).toEqual({ kind: 'archived' });
  });

  test('pending outcome treated identically to null (no decision yet)', () => {
    expect(
      resolveLifecycleStage({ status: 'published', deal_outcome: 'pending', view_count: 1 }),
    ).toEqual({ kind: 'active', stage: 'viewed' });
    expect(
      resolveLifecycleStage({ status: 'draft', deal_outcome: 'pending', view_count: 0 }),
    ).toEqual({ kind: 'active', stage: 'generated' });
  });
});

describe('resolveAttentionBucket', () => {
  test('viewed (buyer engaged, no decision) maps to attention', () => {
    expect(resolveAttentionBucket({ kind: 'active', stage: 'viewed' })).toBe(
      'attention',
    );
  });

  test('drafts, sent, and reviewed all map to inflight', () => {
    expect(
      resolveAttentionBucket({ kind: 'active', stage: 'generated' }),
    ).toBe('inflight');
    expect(resolveAttentionBucket({ kind: 'active', stage: 'sent' })).toBe(
      'inflight',
    );
    expect(
      resolveAttentionBucket({ kind: 'active', stage: 'reviewed' }),
    ).toBe('inflight');
  });

  test('signed and beyond (deposit, onboarding) map to won', () => {
    expect(resolveAttentionBucket({ kind: 'active', stage: 'signed' })).toBe(
      'won',
    );
    expect(
      resolveAttentionBucket({ kind: 'active', stage: 'deposit' }),
    ).toBe('won');
    expect(
      resolveAttentionBucket({ kind: 'active', stage: 'onboarding' }),
    ).toBe('won');
  });

  test('lost lifecycle carries through to lost bucket', () => {
    expect(
      resolveAttentionBucket({ kind: 'lost', lastStage: 'viewed' }),
    ).toBe('lost');
  });

  test('archived lifecycle maps to archived bucket', () => {
    expect(resolveAttentionBucket({ kind: 'archived' })).toBe('archived');
  });
});
