/**
 * Integration Tests: Proposals page — Generate with Brain path
 *
 * Verifies the "Generate with Brain" button exists and opens the modal.
 * Full Realtime integration is verified via smoke test (Task 12).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// Mock all next/* dependencies
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

// Mock Supabase browser client (Realtime)
vi.mock('@/lib/supabase', () => ({
  createBrowserClient: vi.fn(() => ({
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn(),
    })),
    removeChannel: vi.fn(),
  })),
}));

// Mock react-hot-toast
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

// Mock fetch — proposals list empty, org check passes
const mockFetch = vi.fn();

// Mock lucide-react to avoid SVG issues in test
vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return {
    ...actual,
    Brain: () => <span data-testid="brain-icon" />,
    FileText: () => <span />, Eye: () => <span />, ExternalLink: () => <span />,
    Trash2: () => <span />, ArrowRightLeft: () => <span />, BarChart3: () => <span />,
    Copy: () => <span />, Share2: () => <span />, Search: () => <span />,
    X: () => <span />, Loader2: () => <span />, CheckCircle: () => <span />,
    AlertTriangle: () => <span />,
  };
});

// Mock child components that hit network
vi.mock('@/components/PortalHeader', () => ({ default: () => <div data-testid="portal-header" /> }));
vi.mock('@/components/Onboarding', () => ({ default: () => <div /> }));

import DashboardPage from '@/app/proposals/page';

describe('Proposals page — brain generation path', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
    // org returns completed onboarding, proposals list is empty
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/org') {
        return Promise.resolve({ ok: true, json: async () => ({ name: 'Boots AI', completed_onboarding: true }) });
      }
      if (url === '/api/proposals') {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      if (url === '/api/clients') {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      return Promise.resolve({ ok: true, json: async () => ({ views: [] }) });
    });
  });

  test('shows Generate with Brain button', async () => {
    render(<DashboardPage />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /generate with brain/i })).toBeInTheDocument();
    });
  });

  test('opens BrainGenerateModal when button is clicked', async () => {
    render(<DashboardPage />);
    await waitFor(() => {
      const btn = screen.getByRole('button', { name: /generate with brain/i });
      fireEvent.click(btn);
    });
    await waitFor(() => {
      expect(screen.getByLabelText(/client name/i)).toBeInTheDocument();
    });
  });
});
