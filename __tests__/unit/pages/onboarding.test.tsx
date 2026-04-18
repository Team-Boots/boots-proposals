/**
 * Unit Tests: Onboarding Page (app/onboarding/page.tsx)
 *
 * Tests the state management flow for the onboarding page, specifically:
 * - New user sees form (ready=true reached)
 * - Existing users redirect to dashboard
 * - Pre-signup profile hydration from localStorage
 * - Skip and complete flows
 *
 * Bug ref: CRS-4 — Onboarding hangs for new signups (setReady(true) never reached)
 */

import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';

// Trust Ladder Phase 1 added a "Welcome — let's get started" intro screen that
// gates the chat panel. Tests that assert the chat panel must dismiss it first.
async function dismissIntro() {
  const cta = await screen.findByRole('button', { name: /let.s get started/i });
  await act(async () => { fireEvent.click(cta); });
}

// Track router calls
const mockPush = vi.fn();
const mockReplace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: vi.fn(() => '/onboarding'),
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));

// Mock Supabase browser client
const mockGetUser = vi.fn();
const mockOrgSelect = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn((table: string) => {
      if (table === 'organizations') {
        return {
          select: vi.fn().mockReturnValue({
            single: mockOrgSelect,
          }),
        };
      }
      return {
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      };
    }),
  }),
}));

// Mock BootsChatPanel to avoid rendering the full chat component
const mockOnOnboardingComplete = vi.fn();
vi.mock('@/components/BootsChatPanel', () => ({
  __esModule: true,
  default: ({ onOnboardingComplete, preSignupProfile }: {
    onOnboardingComplete?: (profile: unknown) => void;
    preSignupProfile?: unknown;
    mode?: string;
    userName?: string;
  }) => {
    // Store the callback so tests can invoke it
    if (onOnboardingComplete) {
      mockOnOnboardingComplete.mockImplementation(onOnboardingComplete);
    }
    return (
      <div data-testid="boots-chat-panel" data-pre-signup={JSON.stringify(preSignupProfile)}>
        Boots Chat Panel
      </div>
    );
  },
}));

// Mock BootsLogo
vi.mock('@/components/BootsLogo', () => ({
  __esModule: true,
  default: () => <div data-testid="boots-logo">Logo</div>,
  BootsAvatarMark: () => <div data-testid="boots-avatar-mark">Avatar</div>,
}));

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

import OnboardingPage from '@/app/onboarding/page';

describe('Onboarding Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) });

    // Default: authenticated user, new org (no onboarding completed)
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: 'user-123',
          email: 'test@example.com',
          user_metadata: { full_name: 'Test User' },
        },
      },
    });

    mockOrgSelect.mockResolvedValue({
      data: { completed_onboarding: false, branding: null },
      error: null,
    });

    // Clear localStorage
    localStorage.clear();
    // Clear cookies
    Object.defineProperty(document, 'cookie', {
      writable: true,
      value: '',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // TC-ONB-01: New user sees onboarding form (ready=true reached)
  test('new user sees onboarding chat panel (not infinite spinner)', async () => {
    render(<OnboardingPage />);

    // Initially shows loader
    expect(screen.queryByTestId('boots-chat-panel')).not.toBeInTheDocument();

    // After auth check resolves we land on the intro; dismiss it.
    await dismissIntro();

    // Now the chat panel should render
    await waitFor(() => {
      expect(screen.getByTestId('boots-chat-panel')).toBeInTheDocument();
    });

    // Should NOT have redirected
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  // TC-ONB-02: Existing user with completed_onboarding=true redirects to dashboard
  test('user with completed_onboarding=true is redirected to dashboard', async () => {
    mockOrgSelect.mockResolvedValue({
      data: { completed_onboarding: true, branding: null },
      error: null,
    });

    render(<OnboardingPage />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/dashboard');
    });
  });

  // TC-ONB-03: User with branding but no flag gets redirected + flag set
  test('user with branding data redirects and sets completed_onboarding flag', async () => {
    mockOrgSelect.mockResolvedValue({
      data: {
        completed_onboarding: false,
        branding: { companyName: 'Acme Corp', location: 'Chicago, IL' },
      },
      error: null,
    });

    render(<OnboardingPage />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/dashboard');
    });

    // Should have called PATCH /api/org to set completed_onboarding
    expect(mockFetch).toHaveBeenCalledWith('/api/org', expect.objectContaining({
      method: 'PATCH',
      body: expect.stringContaining('completed_onboarding'),
    }));
  });

  // TC-ONB-04: handleOnboardingComplete sets saving=true, completes, then navigates
  test('completing onboarding saves profile and navigates to dashboard', async () => {
    render(<OnboardingPage />);

    await dismissIntro();
    await waitFor(() => {
      expect(screen.getByTestId('boots-chat-panel')).toBeInTheDocument();
    });

    // Simulate onboarding completion
    const testProfile = {
      companyName: 'Test Corp',
      industry: 'Technology',
      services: ['Web Development'],
      tone: 'Professional',
      differentiator: 'Best in class',
      location: 'Chicago, IL',
    };

    await act(async () => {
      await mockOnOnboardingComplete(testProfile);
    });

    // Should have called PATCH /api/org with branding data
    expect(mockFetch).toHaveBeenCalledWith('/api/org', expect.objectContaining({
      method: 'PATCH',
      body: expect.stringContaining('Test Corp'),
    }));

    // Should have called POST /api/brain/enrich with profile
    expect(mockFetch).toHaveBeenCalledWith('/api/brain/enrich', expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining('Test Corp'),
    }));

    // Should navigate to the welcome page (Trust Ladder PRD Phase 2)
    expect(mockPush).toHaveBeenCalledWith('/welcome');
  });

  // TC-ONB-05: handleOnboardingComplete failure resets saving=false
  test('failed onboarding completion resets saving state', async () => {
    render(<OnboardingPage />);

    await dismissIntro();
    await waitFor(() => {
      expect(screen.getByTestId('boots-chat-panel')).toBeInTheDocument();
    });

    // Make the first PATCH fail
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const testProfile = {
      companyName: 'Test Corp',
      industry: 'Technology',
      services: [],
      tone: 'Professional',
      differentiator: 'Best in class',
      location: 'Chicago, IL',
    };

    await act(async () => {
      await mockOnOnboardingComplete(testProfile);
    });

    // Should NOT have navigated
    expect(mockPush).not.toHaveBeenCalled();

    // Chat panel should be visible again (saving reset to false)
    await waitFor(() => {
      expect(screen.getByTestId('boots-chat-panel')).toBeInTheDocument();
    });
  });

  // TC-ONB-06: Skip is GONE — onboarding is now a hard gate.
  // PRD: 2026-04-08-transparency-trust-ladder.md §4 Phase 1
  test('skip button is removed — onboarding is a hard gate', async () => {
    render(<OnboardingPage />);

    await dismissIntro();
    await waitFor(() => {
      expect(screen.getByTestId('boots-chat-panel')).toBeInTheDocument();
    });

    // The "Skip for now" affordance must NOT exist anywhere in the DOM.
    expect(screen.queryByText('Skip for now')).not.toBeInTheDocument();
    expect(screen.queryByText(/skip/i)).not.toBeInTheDocument();
  });

  // TC-ONB-07: Pre-signup profile hydrates from localStorage
  test('pre-signup profile is hydrated from localStorage', async () => {
    const preSignupProfile = {
      companyName: 'Pre-signup Corp',
      industry: 'Finance',
      services: ['Consulting', 'Advisory'],
    };
    localStorage.setItem('boots_presignup_profile', JSON.stringify(preSignupProfile));

    render(<OnboardingPage />);

    await dismissIntro();
    await waitFor(() => {
      const panel = screen.getByTestId('boots-chat-panel');
      const preSignupData = panel.getAttribute('data-pre-signup');
      expect(preSignupData).toBeTruthy();
      const parsed = JSON.parse(preSignupData!);
      expect(parsed.companyName).toBe('Pre-signup Corp');
    });

    // localStorage should be cleared after hydration
    expect(localStorage.getItem('boots_presignup_profile')).toBeNull();
  });

  // Additional: unauthenticated user still reaches ready state
  test('unauthenticated user sees onboarding form', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });

    render(<OnboardingPage />);

    await dismissIntro();
    await waitFor(() => {
      expect(screen.getByTestId('boots-chat-panel')).toBeInTheDocument();
    });
  });
});
