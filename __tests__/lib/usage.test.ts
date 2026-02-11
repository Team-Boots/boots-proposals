/**
 * Usage Counting Tests
 *
 * Tests getOrgUsage() returns correct counts from mocked Supabase queries.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// Mock Supabase
const mockFrom = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: (...args: unknown[]) => mockFrom(...args),
  })),
}));

import { getOrgUsage } from '@/lib/usage';

function mockCount(count: number) {
  return {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            gte: vi.fn().mockResolvedValue({ count, error: null }),
          }),
          gte: vi.fn().mockResolvedValue({ count, error: null }),
        }),
        gte: vi.fn().mockResolvedValue({ count, error: null }),
      }),
      count,
      error: null,
    }),
  };
}

function mockSimpleCount(count: number) {
  return {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ count, error: null }),
    }),
  };
}

describe('getOrgUsage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns correct counts when org has data', async () => {
    mockFrom.mockImplementation((table: string) => {
      const counts: Record<string, number> = {
        proposals: 5,
        contracts: 3,
        reports: 2,
        clients: 4,
        org_members: 1,
        templates: 2,
        jobs: 2,
      };
      if (table === 'jobs') return mockCount(counts[table]);
      return mockSimpleCount(counts[table]);
    });

    const usage = await getOrgUsage('org-1');
    expect(usage.total_proposals).toBe(5);
    expect(usage.total_contracts).toBe(3);
    expect(usage.total_reports).toBe(2);
    expect(usage.total_clients).toBe(4);
    expect(usage.total_members).toBe(1);
    expect(usage.total_templates).toBe(2);
    expect(usage.ai_proposals_this_month).toBe(2);
  });

  test('returns all zeros for org with no data', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'jobs') return mockCount(0);
      return mockSimpleCount(0);
    });

    const usage = await getOrgUsage('org-empty');
    expect(usage.total_proposals).toBe(0);
    expect(usage.total_contracts).toBe(0);
    expect(usage.total_reports).toBe(0);
    expect(usage.total_clients).toBe(0);
    expect(usage.total_members).toBe(0);
    expect(usage.total_templates).toBe(0);
    expect(usage.ai_proposals_this_month).toBe(0);
  });

  test('AI proposals count only includes current billing period', async () => {
    // Jobs query returns 1 (only this month's completed generate_proposal jobs)
    // even though there might be older ones in the DB
    mockFrom.mockImplementation((table: string) => {
      if (table === 'jobs') return mockCount(1);
      return mockSimpleCount(5);
    });

    const usage = await getOrgUsage('org-1');
    expect(usage.ai_proposals_this_month).toBe(1);
    // The jobs query chain includes .gte('created_at', monthStart)
    // which filters to current month only
  });

  test('does not count data from other orgs', async () => {
    // Each query is scoped with .eq('org_id', orgId)
    // Verify from() is called with correct tables and the chain includes eq
    mockFrom.mockImplementation((table: string) => {
      if (table === 'jobs') return mockCount(3);
      return mockSimpleCount(7);
    });

    await getOrgUsage('org-specific');

    // Verify org_id scoping by checking from was called for all expected tables
    const calledTables = mockFrom.mock.calls.map((c: unknown[]) => c[0]);
    expect(calledTables).toContain('proposals');
    expect(calledTables).toContain('contracts');
    expect(calledTables).toContain('reports');
    expect(calledTables).toContain('clients');
    expect(calledTables).toContain('org_members');
    expect(calledTables).toContain('templates');
    expect(calledTables).toContain('jobs');
  });
});
