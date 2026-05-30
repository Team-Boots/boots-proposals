/**
 * Check Limit Tests
 *
 * Tests checkLimit() logic with mocked tier limits and usage data.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// Mock dependencies
vi.mock('@/lib/tier-limits', () => ({
  getTierLimits: vi.fn(),
}));
vi.mock('@/lib/usage', () => ({
  getOrgUsage: vi.fn(),
}));

const mockOrgSelect = vi.fn();
vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue(mockOrgSelect()),
        }),
      }),
    })),
  })),
}));

import { checkLimit } from '@/lib/check-limit';
import { getTierLimits } from '@/lib/tier-limits';
import { getOrgUsage } from '@/lib/usage';

const mockGetTierLimits = vi.mocked(getTierLimits);
const mockGetOrgUsage = vi.mocked(getOrgUsage);

describe('checkLimit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOrgSelect.mockReturnValue({ data: { plan: 'free' }, error: null });
  });

  test('free org with 2/3 AI proposals -> allowed: true', async () => {
    mockGetTierLimits.mockReturnValue({
      ai_proposals_per_month: 3, max_proposals: 10, max_contracts: 5,
      max_reports: 5, max_clients: 5, max_members: 1, max_skills: 3,
      custom_branding: false, watermark_removable: false,
    });
    mockGetOrgUsage.mockResolvedValue({
      ai_proposals_this_month: 2, total_proposals: 5, total_contracts: 2,
      total_reports: 1, total_clients: 3, total_members: 1, total_skills: 0,
    });

    const result = await checkLimit('org-1', 'ai_proposals');
    expect(result).toEqual({ allowed: true, current: 2, max: 3 });
  });

  test('free org with 3/3 AI proposals -> allowed: false', async () => {
    mockGetTierLimits.mockReturnValue({
      ai_proposals_per_month: 3, max_proposals: 10, max_contracts: 5,
      max_reports: 5, max_clients: 5, max_members: 1, max_skills: 3,
      custom_branding: false, watermark_removable: false,
    });
    mockGetOrgUsage.mockResolvedValue({
      ai_proposals_this_month: 3, total_proposals: 5, total_contracts: 2,
      total_reports: 1, total_clients: 3, total_members: 1, total_skills: 0,
    });

    const result = await checkLimit('org-1', 'ai_proposals');
    expect(result).toEqual({ allowed: false, current: 3, max: 3 });
  });

  test('starter org with 24/25 AI proposals -> allowed: true', async () => {
    mockOrgSelect.mockReturnValue({ data: { plan: 'starter' }, error: null });
    mockGetTierLimits.mockReturnValue({
      ai_proposals_per_month: 25, max_proposals: 100, max_contracts: 50,
      max_reports: 50, max_clients: 25, max_members: 3, max_skills: 10,
      custom_branding: true, watermark_removable: false,
    });
    mockGetOrgUsage.mockResolvedValue({
      ai_proposals_this_month: 24, total_proposals: 50, total_contracts: 10,
      total_reports: 5, total_clients: 15, total_members: 2, total_skills: 4,
    });

    const result = await checkLimit('org-2', 'ai_proposals');
    expect(result).toEqual({ allowed: true, current: 24, max: 25 });
  });

  test('professional org with 999 proposals -> allowed: true (unlimited)', async () => {
    mockOrgSelect.mockReturnValue({ data: { plan: 'professional' }, error: null });
    mockGetTierLimits.mockReturnValue({
      ai_proposals_per_month: Infinity, max_proposals: Infinity, max_contracts: Infinity,
      max_reports: Infinity, max_clients: Infinity, max_members: 10, max_skills: Infinity,
      custom_branding: true, watermark_removable: true,
    });
    mockGetOrgUsage.mockResolvedValue({
      ai_proposals_this_month: 50, total_proposals: 999, total_contracts: 100,
      total_reports: 50, total_clients: 200, total_members: 5, total_skills: 20,
    });

    const result = await checkLimit('org-3', 'proposals');
    expect(result).toEqual({ allowed: true, current: 999, max: Infinity });
  });

  test('unknown resource type returns allowed: true', async () => {
    mockGetTierLimits.mockReturnValue({
      ai_proposals_per_month: 3, max_proposals: 10, max_contracts: 5,
      max_reports: 5, max_clients: 5, max_members: 1, max_skills: 3,
      custom_branding: false, watermark_removable: false,
    });
    mockGetOrgUsage.mockResolvedValue({
      ai_proposals_this_month: 0, total_proposals: 0, total_contracts: 0,
      total_reports: 0, total_clients: 0, total_members: 0, total_skills: 0,
    });

    const result = await checkLimit('org-1', 'nonexistent_resource');
    expect(result.allowed).toBe(true);
  });
});
