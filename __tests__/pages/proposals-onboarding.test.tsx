/**
 * Proposals Page Tests (post-onboarding refactor)
 *
 * Onboarding is now handled by middleware redirect to /onboarding page.
 * The proposals page no longer has onboarding logic — it always shows
 * the proposals dashboard (middleware ensures user has completed onboarding).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// Mock Supabase browser client (used by PortalHeader)
vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: null }),
        }),
      }),
    }),
  }),
}));

// Track fetch calls
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock = vi.fn();
  global.fetch = fetchMock as typeof fetch;
});

// Lazy import after mocks
import DashboardPage from '@/app/dashboard/proposals/page';

describe('Proposals page (post-onboarding refactor)', () => {
  test('shows proposals dashboard with empty state', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/proposals') {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      if (url.includes('views')) {
        return Promise.resolve({ ok: true, json: async () => ({ views: [] }) });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('No proposals yet')).toBeInTheDocument();
    });
  });

  test('no MagicOnboarding component is rendered', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/proposals') {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      if (url.includes('views')) {
        return Promise.resolve({ ok: true, json: async () => ({ views: [] }) });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('No proposals yet')).toBeInTheDocument();
    });

    // MagicOnboarding is no longer rendered — verify its UI is absent
    expect(screen.queryByText("Let's build your Business Brain")).not.toBeInTheDocument();
  });
});
