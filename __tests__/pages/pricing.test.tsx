/**
 * Pricing Page Tests
 *
 * Tests that pricing page renders all tiers with correct prices and CTA links.
 */

import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import PricingPage from '@/app/(public)/pricing/page';

describe('Pricing Page', () => {
  test('renders all 4 tier columns with correct prices', () => {
    render(<PricingPage />);
    expect(screen.getByText('$0')).toBeInTheDocument();
    expect(screen.getByText('$29')).toBeInTheDocument();
    expect(screen.getByText('$79')).toBeInTheDocument();
    expect(screen.getByText('Custom')).toBeInTheDocument();
  });

  test('Free tier CTA links to /signup', () => {
    render(<PricingPage />);
    const freeLink = screen.getByText('Get Started').closest('a');
    expect(freeLink).toHaveAttribute('href', '/signup?plan=free');
  });

  test('paid tier CTAs include ?plan= query params', () => {
    render(<PricingPage />);
    // Starter and Professional both have "Start Free Trial" CTAs
    const trialLinks = screen.getAllByText('Start Free Trial');
    const hrefs = trialLinks.map((el) => el.closest('a')?.getAttribute('href'));
    expect(hrefs).toContain('/signup?plan=starter');
    expect(hrefs).toContain('/signup?plan=professional');
  });
});
