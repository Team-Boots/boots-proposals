/**
 * Component Tests: PricingPage
 *
 * Tests auth-aware CTA rendering on the pricing page.
 * Mocks global.fetch for /api/billing to simulate auth states.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

// Mock next/link
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

// Mock lucide-react icons
vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return {
    ...actual,
    Check: ({ ...props }: Record<string, unknown>) => <span data-testid="check-icon" {...props} />,
    X: ({ ...props }: Record<string, unknown>) => <span data-testid="x-icon" {...props} />,
  };
});

const mockFetch = vi.fn();

import PricingPage from '@/app/dashboard/(public)/pricing/page';

describe('Pricing Page CTAs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  test('unauthenticated user sees signup links', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 401 });
    render(<PricingPage />);
    await waitFor(() => {
      const starterCta = screen.getByTestId('cta-starter');
      expect(starterCta.closest('a')).toHaveAttribute('href', '/signup?plan=starter');
    });
  });

  test('free tier shows Get Started signup link for unauthenticated', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 401 });
    render(<PricingPage />);
    await waitFor(() => {
      const freeCta = screen.getByTestId('cta-free');
      expect(freeCta.closest('a')).toHaveAttribute('href', '/signup?plan=free');
    });
  });

  test('authenticated free user sees upgrade button for starter', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ org: { plan: 'free', stripe_subscription_id: null } }),
    });
    render(<PricingPage />);
    await waitFor(() => {
      const starterCta = screen.getByTestId('cta-starter');
      expect(starterCta.tagName).toBe('BUTTON');
    });
  });

  test('authenticated free user sees current plan for free tier', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ org: { plan: 'free', stripe_subscription_id: null } }),
    });
    render(<PricingPage />);
    await waitFor(() => {
      const freeCta = screen.getByTestId('cta-free');
      expect(freeCta).toHaveTextContent(/current plan/i);
    });
  });

  test('authenticated paid user sees current plan indicator', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ org: { plan: 'starter', stripe_subscription_id: 'sub_123' } }),
    });
    render(<PricingPage />);
    await waitFor(() => {
      const starterCta = screen.getByTestId('cta-starter');
      expect(starterCta).toHaveTextContent(/current plan/i);
    });
  });

  test('authenticated starter user sees disabled professional tier (launching soon)', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ org: { plan: 'starter', stripe_subscription_id: 'sub_123' } }),
    });
    render(<PricingPage />);
    await waitFor(() => {
      const proCta = screen.getByTestId('cta-professional');
      expect(proCta.tagName).toBe('BUTTON');
      expect(proCta).toBeDisabled();
      expect(proCta).toHaveTextContent(/launching march 1st/i);
    });
  });

  test('enterprise tier always shows mailto link', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 401 });
    render(<PricingPage />);
    await waitFor(() => {
      const enterpriseCta = screen.getByTestId('cta-enterprise');
      expect(enterpriseCta.closest('a')).toHaveAttribute(
        'href',
        expect.stringContaining('mailto:'),
      );
    });
  });

  test('checkout button calls /api/billing/checkout', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ org: { plan: 'free', stripe_subscription_id: null } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ url: 'https://checkout.stripe.com/test' }),
      });

    // Mock window.location
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      writable: true,
      value: { ...originalLocation, href: '' },
    });

    render(<PricingPage />);
    await waitFor(() => {
      expect(screen.getByTestId('cta-starter').tagName).toBe('BUTTON');
    });

    fireEvent.click(screen.getByTestId('cta-starter'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'starter' }),
      });
    });

    // Restore
    Object.defineProperty(window, 'location', {
      writable: true,
      value: originalLocation,
    });
  });
});
