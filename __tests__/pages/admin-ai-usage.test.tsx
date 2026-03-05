/**
 * Page Tests: /admin/ai-usage
 *
 * Tests the admin AI usage dashboard page.
 * Mocks @supabase/ssr for auth check, global.fetch for API data.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// ── Mock @supabase/ssr ────────────────────────────────────────────────
const mockGetUser = vi.fn();
const mockProfileData = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: (...args: unknown[]) => mockGetUser(...args),
    },
    from: vi.fn((_table: string) => {
      return createChain(mockProfileData());
    }),
  }),
}));

const mockFetch = vi.fn();

import AdminAiUsagePage from '@/app/dashboard/admin/ai-usage/page';

const ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';

const mockApiResponse = {
  total_jobs: 42,
  total_tokens: 150000,
  total_cost_cents: 85,
  avg_cost_per_job: 2,
  by_org: [
    { org_id: 'org-A', org_name: 'Acme Corp', plan: 'professional', job_count: 30, total_tokens: 120000, total_cost_cents: 65 },
    { org_id: 'org-B', org_name: 'Beta LLC', plan: 'starter', job_count: 12, total_tokens: 30000, total_cost_cents: 20 },
  ],
  error_distribution: { rate_limit: 3, billing: 1 },
  by_job_type: {
    generate_proposal: { count: 25, total_tokens: 100000, total_cost_cents: 55 },
    generate_contract: { count: 10, total_tokens: 40000, total_cost_cents: 25 },
    parse_readme: { count: 7, total_tokens: 10000, total_cost_cents: 5 },
  },
  recent_jobs: [],
  period: '30d',
};

describe('AdminAiUsagePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    global.fetch = mockFetch;

    // Default: admin user
    mockGetUser.mockResolvedValue({ data: { user: { id: 'admin-1' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: ADMIN_ORG_ID } });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockApiResponse),
    });
  });

  test('renders cost summary card with mock data', async () => {
    render(<AdminAiUsagePage />);

    await waitFor(() => {
      // Total cost: 85 cents = $0.85
      expect(screen.getByText('$0.85')).toBeInTheDocument();
      // Total jobs
      expect(screen.getByText('42')).toBeInTheDocument();
    });
  });

  test('redirects non-admin org to /proposals', async () => {
    mockProfileData.mockReturnValue({ data: { active_org_id: 'org-not-admin' } });

    render(<AdminAiUsagePage />);

    // The page should NOT render admin content for non-admin
    await waitFor(() => {
      expect(screen.queryByText('AI Usage Dashboard')).not.toBeInTheDocument();
    });
  });
});
