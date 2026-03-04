/**
 * Integration Tests: Proposals page — New Proposal navigation
 *
 * Verifies the "New Proposal" button navigates to /proposals/new.
 */
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

const mockFetch = vi.fn();

vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return {
    ...actual,
    FileText: () => <span />, Eye: () => <span />, ExternalLink: () => <span />,
    Trash2: () => <span />, ArrowRightLeft: () => <span />, BarChart3: () => <span />,
    Copy: () => <span />, Share2: () => <span />, Search: () => <span />,
    X: () => <span />, Loader2: () => <span />, CheckCircle: () => <span />,
    AlertTriangle: () => <span />, Brain: () => <span />,
  };
});

vi.mock('@/components/PortalHeader', () => ({ default: () => <div data-testid="portal-header" /> }));
vi.mock('@/components/MagicOnboarding', () => ({ default: () => <div /> }));

import DashboardPage from '@/app/dashboard/proposals/page';

describe('Proposals page — New Proposal button', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/org') {
        return Promise.resolve({ ok: true, json: async () => ({ name: 'Boots AI', completed_onboarding: true }) });
      }
      if (url === '/api/proposals') {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      return Promise.resolve({ ok: true, json: async () => ({ views: [] }) });
    });
  });

  test('shows New Proposal button', async () => {
    render(<DashboardPage />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /new proposal/i })).toBeInTheDocument();
    });
  });

  test('navigates to /proposals/new when New Proposal clicked', async () => {
    render(<DashboardPage />);
    await waitFor(() => {
      const btn = screen.getByRole('button', { name: /new proposal/i });
      fireEvent.click(btn);
    });
    expect(mockPush).toHaveBeenCalledWith('/proposals/new');
  });

  test('does not render BrainGenerateModal', async () => {
    render(<DashboardPage />);
    await waitFor(() => {
      expect(screen.queryByLabelText(/client name/i)).not.toBeInTheDocument();
    });
  });
});
