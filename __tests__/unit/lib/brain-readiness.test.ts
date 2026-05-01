/**
 * Unit tests for lib/brain-readiness.ts
 *
 * Pure logic — no Supabase mocking required for the calculator. The async
 * helper is also exercised against a small mock client to confirm it surfaces
 * Supabase errors via throw.
 */

import { describe, test, expect, vi } from 'vitest';
import {
  BRAIN_CONTENT_TYPES,
  emptyBreakdown,
  readinessFromRows,
  getBrainReadiness,
  statusForCount,
} from '@/lib/brain-readiness';
import type { SupabaseClient } from '@supabase/supabase-js';

describe('emptyBreakdown', () => {
  test('returns all six types as false', () => {
    const b = emptyBreakdown();
    expect(b).toEqual({
      service: false,
      pricing: false,
      voice: false,
      case_study: false,
      proposal_pattern: false,
      company_profile: false,
    });
    expect(BRAIN_CONTENT_TYPES.length).toBe(6);
  });
});

describe('readinessFromRows', () => {
  test('0% with empty rows', () => {
    expect(readinessFromRows([])).toEqual({ pct: 0, breakdown: emptyBreakdown() });
  });

  test('17% with one type (1/6)', () => {
    const r = readinessFromRows([{ content_type: 'service' }]);
    expect(r.pct).toBe(17);
    expect(r.breakdown.service).toBe(true);
  });

  test('50% with three types', () => {
    const r = readinessFromRows([
      { content_type: 'service' },
      { content_type: 'pricing' },
      { content_type: 'voice' },
    ]);
    expect(r.pct).toBe(50);
    expect(r.breakdown.service).toBe(true);
    expect(r.breakdown.pricing).toBe(true);
    expect(r.breakdown.voice).toBe(true);
    expect(r.breakdown.case_study).toBe(false);
  });

  test('duplicates count as one (no inflated pct)', () => {
    const r = readinessFromRows([
      { content_type: 'service' },
      { content_type: 'service' },
      { content_type: 'service' },
    ]);
    expect(r.pct).toBe(17);
  });

  test('100% with all six types', () => {
    const r = readinessFromRows(BRAIN_CONTENT_TYPES.map((t) => ({ content_type: t })));
    expect(r.pct).toBe(100);
    expect(Object.values(r.breakdown).every(Boolean)).toBe(true);
  });

  test('ignores unknown content_type values', () => {
    const r = readinessFromRows([
      { content_type: 'service' },
      { content_type: 'not_a_real_type' },
    ]);
    expect(r.pct).toBe(17);
    expect(r.breakdown.service).toBe(true);
  });
});

describe('statusForCount', () => {
  test('0 items → missing', () => {
    expect(statusForCount(0)).toBe('missing');
  });
  test('1-2 items → review', () => {
    expect(statusForCount(1)).toBe('review');
    expect(statusForCount(2)).toBe('review');
  });
  test('3+ items → ready', () => {
    expect(statusForCount(3)).toBe('ready');
    expect(statusForCount(10)).toBe('ready');
  });
  test('negative defensively → missing', () => {
    expect(statusForCount(-1)).toBe('missing');
  });
});

describe('getBrainReadiness', () => {
  function makeClient(result: { data: unknown; error: unknown }): SupabaseClient {
    const eq = vi.fn().mockResolvedValue(result);
    const select = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ select }));
    return { from } as unknown as SupabaseClient;
  }

  test('queries org_brain filtered by org_id and returns shape', async () => {
    const client = makeClient({
      data: [{ content_type: 'service' }, { content_type: 'voice' }],
      error: null,
    });
    const r = await getBrainReadiness(client, 'org-1');
    expect(r.pct).toBe(33);
    expect(r.breakdown.service).toBe(true);
    expect(r.breakdown.voice).toBe(true);
  });

  test('treats null data as empty', async () => {
    const client = makeClient({ data: null, error: null });
    const r = await getBrainReadiness(client, 'org-1');
    expect(r.pct).toBe(0);
  });

  test('throws on Supabase error', async () => {
    const client = makeClient({ data: null, error: { message: 'boom' } });
    await expect(getBrainReadiness(client, 'org-1')).rejects.toEqual({ message: 'boom' });
  });
});
