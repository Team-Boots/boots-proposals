/**
 * Landing Page Tests
 *
 * Tests that the landing page renders hero section with correct CTA links.
 * Mocks Supabase auth (getSession returns no session) so the page renders.
 */

import { describe, test, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

// Mock Supabase browser client — no session so the page renders
vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
  }),
}));

import LandingPage from '@/app/(public)/page';

describe('Landing Page', () => {
  test('renders hero section with CTA buttons', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      expect(screen.getByText(/Start Building with Boots/)).toBeInTheDocument();
      expect(screen.getByText('See Pricing')).toBeInTheDocument();
    });
  });

  test('"Start Building" link points to /signup', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      const link = screen.getByText(/Start Building with Boots/).closest('a');
      expect(link).toHaveAttribute('href', '/signup');
    });
  });

  test('"See Pricing" link points to /pricing', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      const link = screen.getByText('See Pricing').closest('a');
      expect(link).toHaveAttribute('href', '/pricing');
    });
  });
});
