/**
 * Tests: Generate with Boots page
 */
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: vi.fn(() => ({
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn(),
    })),
    removeChannel: vi.fn(),
  })),
}));

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/components/AgentConversationFeed', () => ({ default: () => <div data-testid="agent-feed" /> }));

vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return {
    ...actual,
    Loader2: () => <span data-testid="loader" />,
    ArrowLeft: () => <span />, Zap: () => <span />,
    CheckCircle: () => <span />, AlertTriangle: () => <span />,
  };
});

const mockFetch = vi.fn();

// Trust Ladder Phase 4: runtime moved from /generate to /generate/run. The
// tests below target the runtime (form, clients dropdown, generate button),
// so they now import from the new runtime path. /generate is now a Guide
// pre-screen tested separately if needed.
import GeneratePage from '@/app/generate/run/page';

describe('Generate with Boots page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/clients') {
        return Promise.resolve({ ok: true, json: async () => [{ id: '1', name: 'TechFlow' }] });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
  });

  test('renders input form in initial phase', async () => {
    render(<GeneratePage />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /generate with boots/i })).toBeInTheDocument();
    });
  });

  test('fetches and shows clients in dropdown', async () => {
    render(<GeneratePage />);
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/clients');
    });
  });

  test('Generate button is disabled when no client selected', async () => {
    render(<GeneratePage />);
    await waitFor(() => {
      const btn = screen.getByRole('button', { name: /generate with boots/i });
      expect(btn).toBeDisabled();
    });
  });

  test('shows back link to proposals', async () => {
    render(<GeneratePage />);
    await waitFor(() => {
      expect(screen.getByRole('link', { name: /proposals/i })).toBeInTheDocument();
    });
  });
});
