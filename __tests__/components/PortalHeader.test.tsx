/**
 * PortalHeader Component Tests
 */

import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PortalHeader from '@/components/PortalHeader';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}));

// Mock brand config
vi.mock('@/config/brand', () => ({
  BRAND: {
    logoUrl: '/logo.png',
    companyShort: 'Boots',
    portalName: 'Boots Portal',
  },
}));

// Mock Supabase browser client (PortalHeader fetches user data when props missing)
vi.mock('@supabase/ssr', () => ({
  createBrowserClient: vi.fn(() => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    from: vi.fn(),
  })),
}));

describe('PortalHeader', () => {
  test('renders user avatar and name', () => {
    render(<PortalHeader userName="John Doe" userEmail="john@test.com" plan="free" />);
    expect(screen.getByTestId('user-avatar')).toHaveTextContent('JD');
    expect(screen.getByTestId('user-name')).toHaveTextContent('John Doe');
  });

  test('dropdown contains Settings, Billing, and Logout links', () => {
    render(<PortalHeader userName="John Doe" plan="free" />);

    // Open dropdown
    fireEvent.click(screen.getByTestId('user-menu-btn'));

    expect(screen.getByTestId('settings-link')).toHaveTextContent('Settings');
    expect(screen.getByTestId('billing-link')).toHaveTextContent('Billing');
    expect(screen.getByTestId('logout-link')).toHaveTextContent('Log out');
  });

  test('plan badge shows current plan name', () => {
    render(<PortalHeader plan="free" />);
    expect(screen.getByTestId('plan-badge')).toHaveTextContent('Free');
  });
});
