/**
 * Tier Limits Config Tests
 *
 * Tests getTierLimits() returns correct limits for each plan.
 */

import { describe, test, expect } from 'vitest';
import { getTierLimits } from '@/lib/tier-limits';

describe('getTierLimits', () => {
  test('free tier returns correct limits', () => {
    const limits = getTierLimits('free');
    expect(limits.ai_proposals_per_month).toBe(3);
    expect(limits.max_proposals).toBe(10);
    expect(limits.max_contracts).toBe(5);
    expect(limits.max_reports).toBe(5);
    expect(limits.max_clients).toBe(5);
    expect(limits.max_members).toBe(1);
    expect(limits.max_templates).toBe(2);
  });

  test('starter tier returns correct limits', () => {
    const limits = getTierLimits('starter');
    expect(limits.ai_proposals_per_month).toBe(25);
    expect(limits.max_proposals).toBe(100);
    expect(limits.max_contracts).toBe(50);
    expect(limits.max_reports).toBe(50);
    expect(limits.max_clients).toBe(25);
    expect(limits.max_members).toBe(3);
    expect(limits.max_templates).toBe(Infinity);
  });

  test('professional tier returns Infinity for all numeric limits', () => {
    const limits = getTierLimits('professional');
    expect(limits.ai_proposals_per_month).toBe(Infinity);
    expect(limits.max_proposals).toBe(Infinity);
    expect(limits.max_contracts).toBe(Infinity);
    expect(limits.max_reports).toBe(Infinity);
    expect(limits.max_clients).toBe(Infinity);
    expect(limits.max_templates).toBe(Infinity);
  });

  test('enterprise tier returns Infinity for all numeric limits', () => {
    const limits = getTierLimits('enterprise');
    expect(limits.ai_proposals_per_month).toBe(Infinity);
    expect(limits.max_proposals).toBe(Infinity);
    expect(limits.max_contracts).toBe(Infinity);
    expect(limits.max_reports).toBe(Infinity);
    expect(limits.max_clients).toBe(Infinity);
    expect(limits.max_members).toBe(Infinity);
    expect(limits.max_templates).toBe(Infinity);
  });

  test('unknown plan name throws error', () => {
    expect(() => getTierLimits('platinum')).toThrow(/[Uu]nknown plan/);
  });
});
