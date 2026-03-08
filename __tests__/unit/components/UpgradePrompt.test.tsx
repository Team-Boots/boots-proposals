import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import UpgradePrompt from '@/components/UpgradePrompt';

// Mock next/link
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
}));

describe('UpgradePrompt', () => {
  test('renders with resource name and usage counts', () => {
    render(<UpgradePrompt resource="AI proposals" current={3} max={3} onDismiss={() => {}} />);
    expect(screen.getByText(/3\/3 AI proposals/i)).toBeInTheDocument();
  });

  test('links to /pricing', () => {
    render(<UpgradePrompt resource="AI proposals" current={3} max={3} onDismiss={() => {}} />);
    const link = screen.getByRole('link', { name: /view plans/i });
    expect(link).toHaveAttribute('href', '/pricing');
  });

  test('can be dismissed', () => {
    const onDismiss = vi.fn();
    render(<UpgradePrompt resource="AI proposals" current={3} max={3} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByLabelText(/dismiss/i));
    expect(onDismiss).toHaveBeenCalled();
  });

  test('shows "this month" qualifier for monthly resources', () => {
    render(<UpgradePrompt resource="AI proposals" current={3} max={3} monthly onDismiss={() => {}} />);
    expect(screen.getByText(/this month/i)).toBeInTheDocument();
  });
});
