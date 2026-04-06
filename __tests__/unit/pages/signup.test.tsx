import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));

// Mock next/link
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string; [key: string]: unknown }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

// Mock brand config
vi.mock('@/config/brand', () => ({
  BRAND: { companyShort: 'Boots' },
}));

import SignupPage from '@/app/(public)/signup/page';

describe('Signup Page', () => {
  test('renders email field', () => {
    render(<SignupPage />);
    expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
  });

  test('renders password field', () => {
    render(<SignupPage />);
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  });

  test('renders Continue with Google button', () => {
    render(<SignupPage />);
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  });
});
