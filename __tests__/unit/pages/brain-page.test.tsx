/**
 * Page Tests: /brain
 *
 * Server component — fetches org_brain rows, computes readiness, hands off to
 * the BrainSurface client component. We mock auth + Supabase + the surface
 * itself so we can assert the page wires the right data into the right slots.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

// ── Mocks ─────────────────────────────────────────────────────────────
const mockGetSessionContext = vi.fn();
const mockEq = vi.fn();
const mockReviewsEq = vi.fn();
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
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'org_brain_section_reviews') {
        return {
          select: vi.fn(() => ({
            eq: (...args: unknown[]) => mockReviewsEq(...args),
          })),
        };
      }
      // org_brain
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            order: vi.fn(() => ({
              order: (...args: unknown[]) => mockEq(...args),
            })),
          })),
        })),
      };
    }),
  })),
}));

vi.mock('@/components/PortalHeader', () => ({
  default: ({ activeTab, brainPct }: { activeTab?: string; brainPct?: number }) => (
    <nav data-testid="portal-header" data-active-tab={activeTab} data-brain-pct={brainPct ?? ''} />
  ),
}));

vi.mock('@/components/brain/BrainSurface', () => ({
  default: ({
    initialEntries,
    pct,
    initialReviewed,
  }: {
    initialEntries: unknown[];
    pct: number;
    initialReviewed?: Record<string, true>;
  }) => (
    <div
      data-testid="brain-surface"
      data-pct={pct}
      data-entry-count={initialEntries.length}
      data-reviewed-keys={Object.keys(initialReviewed ?? {}).sort().join(',')}
    />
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
    // Default: no reviewed sections. Tests can override.
    mockReviewsEq.mockResolvedValue({ data: [], error: null });
  });

  test('redirects to /login when unauthenticated', async () => {
    mockGetSessionContext.mockResolvedValue(null);
    await expect(BrainPage()).rejects.toThrow('REDIRECT:/login');
    expect(mockRedirect).toHaveBeenCalledWith('/login');
  });

  test('passes fetched entries + computed pct to BrainSurface', async () => {
    mockEq.mockResolvedValue({
      data: [
        { id: '1', content_type: 'service',  content_text: 'AI Proposal Automation', created_at: '2026-01-01' },
        { id: '2', content_type: 'pricing',  content_text: 'Starter: $2,500',        created_at: '2026-01-02' },
        { id: '3', content_type: 'voice',    content_text: 'Direct and confident',   created_at: '2026-01-03' },
      ],
      error: null,
    });

    const ui = await BrainPage();
    render(ui);

    const surface = screen.getByTestId('brain-surface');
    expect(surface).toHaveAttribute('data-entry-count', '3');
    // 3 distinct types out of 6 → 50%
    expect(surface).toHaveAttribute('data-pct', '50');
  });

  test('passes activeTab="brain" + brainPct to PortalHeader', async () => {
    mockEq.mockResolvedValue({
      data: [
        { id: '1', content_type: 'service', content_text: 'Service', created_at: '2026-01-01' },
      ],
      error: null,
    });

    const ui = await BrainPage();
    render(ui);

    const header = screen.getByTestId('portal-header');
    expect(header).toHaveAttribute('data-active-tab', 'brain');
    expect(header).toHaveAttribute('data-brain-pct', '17');
  });

  test('passes 0% + empty entries when org has no brain rows', async () => {
    mockEq.mockResolvedValue({ data: [], error: null });

    const ui = await BrainPage();
    render(ui);

    const surface = screen.getByTestId('brain-surface');
    expect(surface).toHaveAttribute('data-entry-count', '0');
    expect(surface).toHaveAttribute('data-pct', '0');
  });

  test('passes initialReviewed map from org_brain_section_reviews query', async () => {
    mockEq.mockResolvedValue({
      data: [
        { id: '1', content_type: 'service', content_text: 'A', created_at: '2026-01-01' },
        { id: '2', content_type: 'pricing', content_text: 'B', created_at: '2026-01-02' },
      ],
      error: null,
    });
    mockReviewsEq.mockResolvedValue({
      data: [{ content_type: 'service' }, { content_type: 'pricing' }],
      error: null,
    });

    const ui = await BrainPage();
    render(ui);

    expect(screen.getByTestId('brain-surface')).toHaveAttribute(
      'data-reviewed-keys',
      'pricing,service',
    );
  });

  test('falls back to empty initialReviewed when reviews query errors', async () => {
    mockEq.mockResolvedValue({
      data: [{ id: '1', content_type: 'service', content_text: 'A', created_at: '2026-01-01' }],
      error: null,
    });
    mockReviewsEq.mockResolvedValue({
      data: null,
      error: { message: 'relation "org_brain_section_reviews" does not exist' },
    });

    const ui = await BrainPage();
    render(ui);

    expect(screen.getByTestId('brain-surface')).toHaveAttribute('data-reviewed-keys', '');
  });
});
