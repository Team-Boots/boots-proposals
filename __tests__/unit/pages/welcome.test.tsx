/**
 * Page Tests: /welcome
 *
 * Trust Ladder PRD Phase 2 — brain reveal + portal tour.
 * Verifies the page renders real brain data, gracefully degrades when
 * fields are missing, flips the completed_welcome_tour flag on finish,
 * and routes correctly.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// ── next/navigation mock ─────────────────────────────────────────────
const mockPush = vi.fn();
const mockReplace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

// ── react-hot-toast mock ─────────────────────────────────────────────
vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

// ── PortalHeader mock — isolates welcome page from nav/auth ──────────
vi.mock('@/components/PortalHeader', () => ({
  default: () => <div data-testid="portal-header" />,
}));

// ── BootsAvatarMark mock ─────────────────────────────────────────────
vi.mock('@/components/BootsLogo', () => ({
  BootsAvatarMark: () => <div data-testid="boots-avatar" />,
}));

// ── Supabase browser client mock ─────────────────────────────────────
interface OrgRow {
  name: string | null;
  branding: unknown;
  website_url: string | null;
  intelligence_source: string | null;
}

interface BrainRow {
  content_type: string;
  content_text: string;
}

interface ProfileRow {
  full_name: string | null;
  active_org_id: string | null;
}

let mockUser: { id: string; email: string; user_metadata: { full_name?: string } } | null = null;
let mockProfile: ProfileRow | null = null;
let mockOrg: OrgRow | null = null;
let mockBrain: BrainRow[] = [];

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: vi.fn().mockImplementation(() =>
        Promise.resolve({ data: { user: mockUser }, error: null }),
      ),
    },
    from: (table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              single: () => Promise.resolve({ data: mockProfile, error: null }),
            }),
          }),
        };
      }
      if (table === 'organizations') {
        return {
          select: () => ({
            eq: () => ({
              single: () => Promise.resolve({ data: mockOrg, error: null }),
            }),
          }),
        };
      }
      if (table === 'org_brain') {
        return {
          select: () => ({
            eq: () => Promise.resolve({ data: mockBrain, error: null }),
          }),
        };
      }
      return {};
    },
  }),
}));

// ── global fetch mock (for PATCH /api/profile) ──────────────────────
const mockFetch = vi.fn();

import WelcomePage from '@/app/welcome/page';

describe('WelcomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    global.fetch = mockFetch;

    mockUser = {
      id: 'user-1',
      email: 'damara@test.com',
      user_metadata: { full_name: 'Damara Jones' },
    };
    mockProfile = { full_name: 'Damara Jones', active_org_id: 'org-1' };
    mockOrg = {
      name: 'Acme Consulting',
      branding: { companyName: 'Acme Consulting', tagline: 'Strategic AI for SMBs' },
      website_url: 'https://acme.com',
      intelligence_source: 'website',
    };
    mockBrain = [
      { content_type: 'service', content_text: 'AI workflow automation for small teams.' },
      { content_type: 'service', content_text: 'Custom GPT integrations for ops.' },
      { content_type: 'voice', content_text: 'Direct and warm. No buzzwords.' },
      { content_type: 'pricing', content_text: '$5,000 flat-rate starter package.' },
    ];
  });

  test('renders hero with the user first name', async () => {
    render(<WelcomePage />);
    await waitFor(() => {
      expect(screen.getByText(/Boots is ready, Damara/)).toBeInTheDocument();
    });
  });

  test('renders company name, industry, services, tone, pricing from real brain data', async () => {
    render(<WelcomePage />);
    await waitFor(() => {
      expect(screen.getByText('Acme Consulting')).toBeInTheDocument();
    });
    expect(screen.getByText('Strategic AI for SMBs')).toBeInTheDocument();
    expect(screen.getByText('2 services')).toBeInTheDocument();
    expect(screen.getByText(/Direct and warm/)).toBeInTheDocument();
    expect(screen.getByText(/\$5,000 flat-rate starter package/)).toBeInTheDocument();
  });

  test('intelligence source line shows the website domain', async () => {
    render(<WelcomePage />);
    await waitFor(() => {
      expect(screen.getByText(/Inferred from your website — acme\.com/)).toBeInTheDocument();
    });
  });

  test('gracefully degrades when brain is thin — placeholders, not nulls', async () => {
    mockOrg = {
      name: null,
      branding: {},
      website_url: null,
      intelligence_source: null,
    };
    mockBrain = [];

    render(<WelcomePage />);
    await waitFor(() => {
      expect(screen.getByText(/Your company/)).toBeInTheDocument();
    });
    expect(screen.getByText(/I'll learn your industry/)).toBeInTheDocument();
    expect(screen.getByText(/I'll learn your services/)).toBeInTheDocument();
    expect(screen.getByText(/I'll learn your pricing/)).toBeInTheDocument();
    // No "null" or "undefined" should appear
    expect(screen.queryByText(/null/i)).not.toBeInTheDocument();
  });

  test('portal tour shows all 7 cards', async () => {
    render(<WelcomePage />);
    // Wait until tour has rendered (Clients is unique to the tour, "Business Brain"
    // collides with the reveal card header so we anchor on a tour-only label).
    await waitFor(() => {
      expect(screen.getByText('Clients')).toBeInTheDocument();
    });
    // "Business Brain" appears twice (reveal header + tour card) — both are fine
    expect(screen.getAllByText('Business Brain').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Branding')).toBeInTheDocument();
    expect(screen.getByText('Services')).toBeInTheDocument();
    expect(screen.getByText('Chat Widget FAQ')).toBeInTheDocument();
    expect(screen.getByText('Template Library')).toBeInTheDocument();
    expect(screen.getByText('Team')).toBeInTheDocument();
  });

  test('footer CTA flips completed_welcome_tour and navigates to /proposals/new', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ ok: true }) });

    render(<WelcomePage />);
    await waitFor(() => {
      expect(screen.getByText(/Got it — let's build my first proposal/)).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.click(screen.getByText(/Got it — let's build my first proposal/));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/profile',
        expect.objectContaining({
          method: 'PATCH',
          body: expect.stringContaining('completed_welcome_tour'),
        }),
      );
    });
    expect(mockPush).toHaveBeenCalledWith('/proposals/new');
  });

  test('navigates even if PATCH fails — flag save is best-effort', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 500, json: () => Promise.resolve({}) });

    render(<WelcomePage />);
    await waitFor(() => {
      expect(screen.getByText(/Got it — let's build my first proposal/)).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.click(screen.getByText(/Got it — let's build my first proposal/));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/proposals/new');
    });
  });

  test('unauthenticated user is redirected to /login', async () => {
    mockUser = null;
    render(<WelcomePage />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login');
    });
  });
});
