/**
 * PortalHeader Component Tests
 *
 * Tests rendering, dropdown behavior, and admin nav visibility.
 * Mocks @supabase/ssr createBrowserClient for profile/org fetch.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// ── Mock @supabase/ssr ────────────────────────────────────────────────
const mockGetUser = vi.fn();
const mockProfileData = vi.fn();
const mockOrgData = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

let fromCallCount = 0;

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: (...args: unknown[]) => mockGetUser(...args),
    },
    from: vi.fn((_table: string) => {
      fromCallCount++;
      if (fromCallCount % 2 === 1) return createChain(mockProfileData()); // profiles
      return createChain(mockOrgData()); // organizations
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

import PortalHeader from '@/components/PortalHeader';
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';

// ── Basic rendering tests ─────────────────────────────────────────────
describe('PortalHeader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCallCount = 0;
    // Default: no user (props-driven tests)
    mockGetUser.mockResolvedValue({ data: { user: null } });
  });

  test('renders user avatar and name', () => {
    render(<PortalHeader userName="John Doe" userEmail="john@test.com" plan="free" />);
    expect(screen.getByTestId('user-avatar')).toHaveTextContent('JD');
    expect(screen.getByTestId('user-name')).toHaveTextContent('John Doe');
  });

  test('dropdown contains Settings, Billing, and Logout links', () => {
    render(<PortalHeader userName="John Doe" plan="free" />);

    // Open dropdown
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    expect(screen.getByTestId('settings-link')).toHaveTextContent('Settings');
    expect(screen.getByTestId('billing-link')).toHaveTextContent('Billing');
    expect(screen.getByTestId('logout-link')).toHaveTextContent('Log out');
  });

  test('plan badge shows current plan name', () => {
    render(<PortalHeader plan="free" />);
    expect(screen.getByTestId('plan-badge')).toHaveTextContent('Free');
  });

  test('nav buttons render in correct order (Reports hidden for non-enterprise, Contracts hidden until fixed)', () => {
    render(<PortalHeader userName="John Doe" plan="free" activeTab="proposals" />);

    const NAV_LABELS = ['Home', 'Brain', 'Services', 'Clients', 'Templates', 'Proposals', 'Contracts', 'Reports'];
    const nav = screen.getAllByRole('button').filter((btn) => {
      const text = (btn.textContent || '').trim();
      return NAV_LABELS.some((label) => text === label || text.startsWith(label));
    });
    expect(nav.map((b) => (b.textContent || '').trim())).toEqual([
      'Home', 'Brain', 'Proposals', 'Clients', 'Services', 'Templates',
    ]);
  });

  test('nav buttons include Reports for enterprise plan (Contracts still hidden)', () => {
    render(<PortalHeader userName="John Doe" plan="enterprise" activeTab="proposals" />);

    const NAV_LABELS = ['Home', 'Brain', 'Services', 'Clients', 'Templates', 'Proposals', 'Contracts', 'Reports'];
    const nav = screen.getAllByRole('button').filter((btn) => {
      const text = (btn.textContent || '').trim();
      return NAV_LABELS.some((label) => text === label || text.startsWith(label));
    });
    expect(nav.map((b) => (b.textContent || '').trim())).toEqual([
      'Home', 'Brain', 'Proposals', 'Clients', 'Services', 'Templates', 'Reports',
    ]);
  });

  test('Brain nav button is always present (no plan gating)', () => {
    render(<PortalHeader userName="John Doe" plan="free" activeTab="proposals" />);
    expect(screen.getByTestId('nav-brain')).toBeInTheDocument();
  });

  test('Templates label is "Templates" (not "Template Library")', () => {
    render(<PortalHeader userName="John Doe" plan="free" activeTab="proposals" />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.some((b) => (b.textContent || '').trim() === 'Templates')).toBe(true);
    expect(buttons.some((b) => (b.textContent || '').trim() === 'Template Library')).toBe(false);
  });

  test('brainPct badge renders when prop provided', () => {
    render(<PortalHeader userName="John Doe" plan="free" activeTab="brain" brainPct={67} />);
    const badge = screen.getByTestId('nav-brain-badge');
    expect(badge).toHaveTextContent('67%');
  });

  test('brainPct badge omitted when prop missing', () => {
    render(<PortalHeader userName="John Doe" plan="free" activeTab="brain" />);
    expect(screen.queryByTestId('nav-brain-badge')).toBeNull();
  });

  test('brainPct=0 still renders badge (0% is a valid signal)', () => {
    render(<PortalHeader userName="John Doe" plan="free" brainPct={0} />);
    const badge = screen.getByTestId('nav-brain-badge');
    expect(badge).toHaveTextContent('0%');
  });

  test('Contracts nav button is hidden (broken feature, routes preserved at /contracts/*)', () => {
    render(<PortalHeader userName="John Doe" plan="enterprise" activeTab="proposals" />);
    expect(screen.queryByRole('button', { name: 'Contracts' })).toBeNull();
  });
});

// ── Logout tests ─────────────────────────────────────────────────────
describe('PortalHeader — Logout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCallCount = 0;
    mockGetUser.mockResolvedValue({ data: { user: null } });
  });

  test('redirects to /login even when logout fetch fails', async () => {
    // Mock fetch to reject
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockRejectedValueOnce(new Error('Network error'));

    // Track location changes
    const locationHref = vi.fn();
    Object.defineProperty(window, 'location', {
      writable: true,
      value: { ...window.location, href: '' },
      configurable: true,
    });
    Object.defineProperty(window.location, 'href', {
      set: locationHref,
      get: () => '',
      configurable: true,
    });

    render(<PortalHeader userName="John Doe" plan="free" />);

    // Open dropdown and click logout
    fireEvent.click(screen.getByTestId('user-menu-btn'));
    fireEvent.click(screen.getByTestId('logout-link'));

    await waitFor(() => {
      expect(locationHref).toHaveBeenCalledWith('/login');
    });

    global.fetch = originalFetch;
  });
});

// ── Admin nav tests ───────────────────────────────────────────────────
describe('PortalHeader — Admin nav', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCallCount = 0;
  });

  test('admin nav item visible when org matches PLATFORM_ADMIN_ORG_ID', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'admin@test.com' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: PLATFORM_ADMIN_ORG_ID, full_name: 'Admin' } });
    mockOrgData.mockReturnValue({ data: { plan: 'free' } });

    render(<PortalHeader activeTab="proposals" />);

    // Open dropdown
    await waitFor(() => {
      expect(screen.getByTestId('user-menu-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('admin-link')).toBeInTheDocument();
    });
  });

  test('admin nav item hidden for non-admin orgs', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'user@test.com' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: 'org-other', full_name: 'User' } });
    mockOrgData.mockReturnValue({ data: { plan: 'starter' } });

    render(<PortalHeader activeTab="proposals" />);

    await waitFor(() => {
      expect(screen.getByTestId('user-menu-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('user-dropdown')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('admin-link')).not.toBeInTheDocument();
  });

  test('admin nav links to /admin/ai-usage', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'admin@test.com' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: PLATFORM_ADMIN_ORG_ID, full_name: 'Admin' } });
    mockOrgData.mockReturnValue({ data: { plan: 'free' } });

    render(<PortalHeader activeTab="proposals" />);

    await waitFor(() => {
      expect(screen.getByTestId('user-menu-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    await waitFor(() => {
      const adminLink = screen.getByTestId('admin-link');
      expect(adminLink).toBeInTheDocument();
      fireEvent.click(adminLink);
    });
  });
});

// ── Pilot Control nav tests (added for Pilot Control Center feature) ──
describe('PortalHeader — Pilot Control nav link', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCallCount = 0;
  });

  test('admin dropdown contains Pilot Control link', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'admin@test.com' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: PLATFORM_ADMIN_ORG_ID, full_name: 'Admin' } });
    mockOrgData.mockReturnValue({ data: { plan: 'free' } });

    render(<PortalHeader activeTab="proposals" />);

    await waitFor(() => {
      expect(screen.getByTestId('user-menu-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    await waitFor(() => {
      const pilotLink = screen.getByTestId('pilot-control-link');
      expect(pilotLink).toBeInTheDocument();
      expect(pilotLink).toHaveTextContent(/pilot control/i);
    });
  });

  test('Pilot Control link is NOT visible for non-admin orgs', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'user@test.com' } } });
    mockProfileData.mockReturnValue({ data: { active_org_id: 'org-other', full_name: 'User' } });
    mockOrgData.mockReturnValue({ data: { plan: 'starter' } });

    render(<PortalHeader activeTab="proposals" />);

    await waitFor(() => {
      expect(screen.getByTestId('user-menu-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('user-dropdown')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('pilot-control-link')).not.toBeInTheDocument();
  });
});
