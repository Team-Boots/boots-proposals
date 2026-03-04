import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: vi.fn(() => ({
    auth: {
      signInWithPassword: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  })),
}));

vi.mock('@/config/brand', () => ({
  BRAND: { companyShort: 'Boots' },
}));

import LoginPage from '@/app/dashboard/(public)/login/page';

describe('Login Page', () => {
  test('does NOT have an invite code field', () => {
    render(<LoginPage />);
    expect(screen.queryByLabelText(/invite code/i)).not.toBeInTheDocument();
  });
});
