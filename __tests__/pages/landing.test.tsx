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
  usePathname: () => '/',
}));

// Mock Supabase browser client — no session so the page renders
vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
  }),
}));

import LandingPage from '@/app/dashboard/(public)/page';

describe('Landing Page', () => {
  test('renders hero section with CTA buttons', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      expect(screen.getByText('Start Free')).toBeInTheDocument();
      expect(screen.getByText('Watch it work')).toBeInTheDocument();
    });
  });

  test('"Start Free" link points to /signup', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      const link = screen.getByText('Start Free').closest('a');
      expect(link).toHaveAttribute('href', '/signup');
    });
  });

  test('"Watch it work" link scrolls to orchestration', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      const link = screen.getByText('Watch it work').closest('a');
      expect(link).toHaveAttribute('href', '#orchestration');
    });
  });
});
