/**
 * Page Tests: /brain
 *
 * Server component — renders 6 content-type cards from readiness data.
 * Mocks getSessionContext, createSupabaseServer, and getBrainReadiness so
 * the test does not depend on a real DB or auth.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

// ── Mocks ─────────────────────────────────────────────────────────────
const mockGetSessionContext = vi.fn();
const mockGetBrainReadiness = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock('@/lib/auth-helpers', () => ({
  getSessionContext: (...args: unknown[]) => mockGetSessionContext(...args),
}));

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({})),
}));

vi.mock('@/lib/brain-readiness', async () => {
  const actual = await vi.importActual<typeof import('@/lib/brain-readiness')>(
    '@/lib/brain-readiness',
  );
  return {
    ...actual,
    getBrainReadiness: (...args: unknown[]) => mockGetBrainReadiness(...args),
  };
});

// PortalHeader does its own profile fetch via createBrowserClient — stub it
// out to a minimal nav so we can assert on the page's content.
vi.mock('@/components/PortalHeader', () => ({
  default: ({ activeTab, brainPct }: { activeTab?: string; brainPct?: number }) => (
    <nav data-testid="portal-header" data-active-tab={activeTab} data-brain-pct={brainPct ?? ''} />
  ),
}));

import BrainPage from '@/app/brain/page';

describe('/brain page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSessionContext.mockResolvedValue({
      userId: 'u1',
      orgId: 'org-1',
      role: 'owner',
    });
  });

  test('redirects to /login when unauthenticated', async () => {
    mockGetSessionContext.mockResolvedValue(null);
    await expect(BrainPage()).rejects.toThrow('REDIRECT:/login');
    expect(mockRedirect).toHaveBeenCalledWith('/login');
  });

  test('renders six content-type cards with present/missing status', async () => {
    mockGetBrainReadiness.mockResolvedValue({
      pct: 50,
      breakdown: {
        service: true,
        pricing: true,
        voice: true,
        case_study: false,
        proposal_pattern: false,
        company_profile: false,
      },
    });

    const ui = await BrainPage();
    render(ui);

    expect(screen.getByTestId('brain-card-service')).toHaveAttribute('data-present', 'true');
    expect(screen.getByTestId('brain-card-pricing')).toHaveAttribute('data-present', 'true');
    expect(screen.getByTestId('brain-card-voice')).toHaveAttribute('data-present', 'true');
    expect(screen.getByTestId('brain-card-case_study')).toHaveAttribute('data-present', 'false');
    expect(screen.getByTestId('brain-card-proposal_pattern')).toHaveAttribute('data-present', 'false');
    expect(screen.getByTestId('brain-card-company_profile')).toHaveAttribute('data-present', 'false');
  });

  test('renders overall readiness percentage', async () => {
    mockGetBrainReadiness.mockResolvedValue({
      pct: 83,
      breakdown: {
        service: true,
        pricing: true,
        voice: true,
        case_study: true,
        proposal_pattern: true,
        company_profile: false,
      },
    });

    const ui = await BrainPage();
    render(ui);

    expect(screen.getByTestId('brain-readiness-pct')).toHaveTextContent('83%');
  });

  test('passes activeTab="brain" and brainPct to PortalHeader', async () => {
    mockGetBrainReadiness.mockResolvedValue({
      pct: 17,
      breakdown: {
        service: true,
        pricing: false,
        voice: false,
        case_study: false,
        proposal_pattern: false,
        company_profile: false,
      },
    });

    const ui = await BrainPage();
    render(ui);

    const header = screen.getByTestId('portal-header');
    expect(header).toHaveAttribute('data-active-tab', 'brain');
    expect(header).toHaveAttribute('data-brain-pct', '17');
  });

  test('company_profile card shows auto-managed (no edit link)', async () => {
    mockGetBrainReadiness.mockResolvedValue({
      pct: 0,
      breakdown: {
        service: false,
        pricing: false,
        voice: false,
        case_study: false,
        proposal_pattern: false,
        company_profile: false,
      },
    });

    const ui = await BrainPage();
    render(ui);

    const card = screen.getByTestId('brain-card-company_profile');
    expect(card).toHaveTextContent(/auto-managed/i);
  });
});
