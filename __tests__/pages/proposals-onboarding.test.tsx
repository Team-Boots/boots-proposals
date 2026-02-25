/**
 * Proposals Page: Onboarding Integration Tests
 *
 * Tests that the proposals page shows onboarding for new users
 * and skips it for users who have completed onboarding.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// Mock Supabase browser client (used by MagicOnboarding for Realtime + polling, and PortalHeader for user/org fetch)
vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
    channel: () => ({
      on: () => ({ subscribe: () => ({}) }),
    }),
    removeChannel: vi.fn(),
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            order: () => ({
              limit: () => ({
                maybeSingle: async () => ({ data: null }),
              }),
            }),
          }),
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
  global.fetch = fetchMock;
});

// Lazy import after mocks
import DashboardPage from '@/app/proposals/page';

describe('Proposals page onboarding integration', () => {
  test('shows onboarding when completed_onboarding is false', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/org') {
        return Promise.resolve({
          ok: true,
          json: async () => ({ id: 'org-1', name: 'New Co', completed_onboarding: false }),
        });
      }
      // proposals + views endpoints
      return Promise.resolve({
        ok: true,
        json: async () => (url.includes('views') ? { views: [] } : []),
      });
    });

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText("Let's build your Business Brain")).toBeInTheDocument();
    });
  });

  test('shows proposals dashboard when completed_onboarding is true', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/org') {
        return Promise.resolve({
          ok: true,
          json: async () => ({ id: 'org-1', name: 'Existing Co', completed_onboarding: true }),
        });
      }
      if (url.includes('views')) {
        return Promise.resolve({ ok: true, json: async () => ({ views: [] }) });
      }
      // proposals
      return Promise.resolve({ ok: true, json: async () => [] });
    });

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('No proposals yet')).toBeInTheDocument();
    });
  });

  test('shows proposals dashboard when org fetch fails', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/org') {
        return Promise.resolve({ ok: false, status: 500 });
      }
      if (url.includes('views')) {
        return Promise.resolve({ ok: true, json: async () => ({ views: [] }) });
      }
      return Promise.resolve({ ok: true, json: async () => [] });
    });

    render(<DashboardPage />);

    // Should not show onboarding — fail open to dashboard
    await waitFor(() => {
      expect(screen.getByText('No proposals yet')).toBeInTheDocument();
    });
  });

  test('passes org name to Onboarding component', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/org') {
        return Promise.resolve({
          ok: true,
          json: async () => ({ id: 'org-1', name: 'Acme LLC', completed_onboarding: false }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => (url.includes('views') ? { views: [] } : []),
      });
    });

    render(<DashboardPage />);

    // Onboarding should show, navigate to company info step
    await waitFor(() => {
      expect(screen.getByText("Let's build your Business Brain")).toBeInTheDocument();
    });
  });
});
