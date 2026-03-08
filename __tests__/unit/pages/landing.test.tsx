/**
 * Landing Page Tests
 *
 * Tests that the conversational landing page renders the split-screen layout
 * with chat panel and demo orchestrator.
 * Mocks Supabase auth (getSession returns no session) so the page renders.
 */

import { describe, test, expect, vi, beforeAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// jsdom doesn't have scrollIntoView
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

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

import LandingPage from '@/app/(public)/page';

describe('Landing Page', () => {
  test('renders the sales chat with Boots greeting', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      expect(screen.getByText(/I'm Boots/)).toBeInTheDocument();
    });
  });

  test('renders the mobile toggle buttons', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      expect(screen.getByText('Chat with Boots')).toBeInTheDocument();
      expect(screen.getByText('Watch the magic')).toBeInTheDocument();
    });
  });

  test('renders below-fold pricing section', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      expect(screen.getByText(/See all plans/)).toBeInTheDocument();
    });
  });

  test('renders below-fold stats', async () => {
    render(<LandingPage />);
    await waitFor(() => {
      expect(screen.getByText('Per proposal')).toBeInTheDocument();
    });
  });
});
