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

import SignupPage from '@/app/dashboard/(public)/signup/page';

describe('Signup Page', () => {
  test('renders invite code field', () => {
    render(<SignupPage />);
    expect(screen.getByLabelText(/invite code/i)).toBeInTheDocument();
  });

  test('renders Request Access mailto link', () => {
    render(<SignupPage />);
    const link = screen.getByRole('link', { name: /request access/i });
    expect(link).toBeInTheDocument();
    expect(link.getAttribute('href')).toContain('mailto:damara@bootsagentai.com');
  });

  test('invite code field is required', () => {
    render(<SignupPage />);
    const input = screen.getByLabelText(/invite code/i);
    expect(input).toBeRequired();
  });
});
