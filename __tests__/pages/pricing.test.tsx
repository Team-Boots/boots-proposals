/**
 * Pricing Page Tests
 *
 * Tests that pricing page renders all tiers with correct prices and CTA links.
 */

import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import PricingPage from '@/app/dashboard/(public)/pricing/page';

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

  test('Starter CTA links to /signup?plan=starter', () => {
    render(<PricingPage />);
    const starterLink = screen.getByText('Upgrade Now').closest('a');
    expect(starterLink).toHaveAttribute('href', '/signup?plan=starter');
  });

  test('Professional tier shows disabled "Launching March 1st" button', () => {
    render(<PricingPage />);
    const proButton = screen.getByText('Launching March 1st');
    expect(proButton).toBeDisabled();
  });
});
