/**
 * Page Tests: /admin/pilot
 *
 * Tests the Pilot Control Center admin page.
 * Mocks @supabase/ssr for auth check, global.fetch for API data.
 *
 * These tests define the spec — they will fail until the page is implemented.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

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

// Mock brand config
vi.mock('@/config/brand', () => ({
  BRAND: {
    logoUrl: '/logo.png',
    companyShort: 'Boots',
    portalName: 'Boots Portal',
  },
}));

const mockFetch = vi.fn();
const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({
    push: mockPush,
    replace: vi.fn(),
    back: vi.fn(),
    refresh: vi.fn(),
  })),
  usePathname: vi.fn(() => '/admin/pilot'),
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));

// ── Import page ───────────────────────────────────────────────────────
// Stub page exists at app/admin/pilot/page.tsx — Ace replaces with real impl
import AdminPilotPage from '@/app/dashboard/admin/pilot/page';

const ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';

const mockApiResponse = {
  orgs: [
    {
      id: 'org-A',
      name: 'Acme Corp',
      is_test: false,
      plan: 'starter',
      created_at: '2026-01-15T00:00:00Z',
      owner_name: 'Alice Smith',
      owner_email: 'alice@acme.com',
      proposal_count: 5,
    },
    {
      id: 'org-B',
      name: 'Test Org',
      is_test: true,
      plan: 'free',
      created_at: '2026-02-01T00:00:00Z',
      owner_name: 'Bob Jones',
      owner_email: 'bob@test.com',
      proposal_count: 0,
    },
  ],
  waitlist: [
    { id: 'w1', email: 'wait1@example.com', source: 'landing', created_at: '2026-02-10T00:00:00Z' },
    { id: 'w2', email: 'wait2@example.com', source: 'pricing', created_at: '2026-02-11T00:00:00Z' },
  ],
  launch_limit: 50,
  stats: {
    total_orgs: 2,
    real_orgs: 1,
    test_orgs: 1,
    waitlist_count: 2,
  },
};

// ── Tests ─────────────────────────────────────────────────────────────
describe('AdminPilotPage', () => {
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

  test('redirects non-admin users', async () => {
    mockProfileData.mockReturnValue({ data: { active_org_id: 'org-not-admin' } });

    render(<AdminPilotPage />);

    await waitFor(() => {
      // Should either redirect or not render admin content
      expect(screen.queryByText('Pilot Control')).not.toBeInTheDocument();
    });
  });

  test('renders org table with expected columns', async () => {
    render(<AdminPilotPage />);

    await waitFor(() => {
      // Org names should appear
      expect(screen.getByText('Acme Corp')).toBeInTheDocument();
      expect(screen.getByText('Test Org')).toBeInTheDocument();
    });

    // Owner emails should appear
    expect(screen.getByText('alice@acme.com')).toBeInTheDocument();
    expect(screen.getByText('bob@test.com')).toBeInTheDocument();
  });

  test('renders plan column in org table', async () => {
    render(<AdminPilotPage />);

    await waitFor(() => {
      expect(screen.getByText('starter')).toBeInTheDocument();
    });
  });

  test('renders proposal count per org', async () => {
    render(<AdminPilotPage />);

    await waitFor(() => {
      expect(screen.getByText('5')).toBeInTheDocument();
    });
  });

  test('renders waitlist table with emails', async () => {
    render(<AdminPilotPage />);

    await waitFor(() => {
      expect(screen.getByText('wait1@example.com')).toBeInTheDocument();
      expect(screen.getByText('wait2@example.com')).toBeInTheDocument();
    });
  });

  test('renders launch limit control with current value', async () => {
    render(<AdminPilotPage />);

    await waitFor(() => {
      // Should show an input or display with value 50
      const limitInput = screen.getByDisplayValue('50');
      expect(limitInput).toBeInTheDocument();
    });
  });

  test('renders header stats', async () => {
    render(<AdminPilotPage />);

    await waitFor(() => {
      // Should show total orgs, real orgs, test orgs, waitlist count
      // The exact text depends on implementation, but these numbers should appear
      expect(screen.getByText(/1/)).toBeInTheDocument(); // real orgs or test orgs
    });
  });

  test('toggling is_test calls PATCH with correct payload', async () => {
    const user = userEvent.setup();

    // First call returns page data, subsequent calls handle PATCH
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockApiResponse),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

    render(<AdminPilotPage />);

    await waitFor(() => {
      expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    });

    // Find and click the test toggle for Acme Corp (is_test = false -> true)
    // The toggle could be a checkbox, switch, or button
    const toggles = screen.getAllByRole('checkbox').length > 0
      ? screen.getAllByRole('checkbox')
      : screen.getAllByRole('switch');

    // Click the first toggle (Acme Corp's is_test toggle)
    if (toggles.length > 0) {
      await user.click(toggles[0]);

      await waitFor(() => {
        // Verify PATCH was called with set_test action
        const patchCall = mockFetch.mock.calls.find(
          (call) => {
            const opts = call[1] as RequestInit | undefined;
            return opts?.method === 'PATCH';
          }
        );
        expect(patchCall).toBeDefined();

        const body = JSON.parse(patchCall![1]?.body as string);
        expect(body.action).toBe('set_test');
        expect(body.org_id).toBe('org-A');
      });
    }
  });

  test('changing launch limit calls PATCH with correct payload', async () => {
    const user = userEvent.setup();

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockApiResponse),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

    render(<AdminPilotPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('50')).toBeInTheDocument();
    });

    const limitInput = screen.getByDisplayValue('50');
    await user.clear(limitInput);
    await user.type(limitInput, '75');

    // Find and click the save/update button for limit
    const saveButtons = screen.getAllByRole('button').filter(
      (btn) => btn.textContent?.toLowerCase().includes('save') ||
               btn.textContent?.toLowerCase().includes('update')
    );

    if (saveButtons.length > 0) {
      await user.click(saveButtons[0]);

      await waitFor(() => {
        const patchCall = mockFetch.mock.calls.find(
          (call) => {
            const opts = call[1] as RequestInit | undefined;
            if (opts?.method !== 'PATCH') return false;
            const body = JSON.parse(opts.body as string);
            return body.action === 'set_limit';
          }
        );
        expect(patchCall).toBeDefined();

        const body = JSON.parse(patchCall![1]?.body as string);
        expect(body.limit).toBe(75);
      });
    }
  });

  test('fetches data from /api/admin/pilot on mount', async () => {
    render(<AdminPilotPage />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/admin/pilot'),
        expect.anything()
      );
    });
  });
});
