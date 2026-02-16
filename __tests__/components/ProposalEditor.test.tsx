/**
 * Component Tests: ProposalEditor (Phase 7 Go-Live Fixes)
 *
 * Tests for:
 * - 7A-1: Pricing total auto-calculates from row amounts
 * - 7A-2: Auto-save disabled after publish (isPublished state)
 * - 7A-3: Post-publish redirects to /proposals
 */

import { describe, test, expect, vi, beforeEach, type Mock } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

// ── Mocks ─────────────────────────────────────────────────────────────
const mockPush = vi.fn();
const mockBack = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@supabase/ssr', () => ({
  createBrowserClient: () => ({
    storage: { from: () => ({ upload: vi.fn(), getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  }),
}));

vi.mock('@/config/brand', () => ({
  BRAND: { company: 'Test Co', tagline: '', accent: '#000', accentDark: '#000', logoIcon: 'Briefcase' },
}));

vi.mock('@/lib/jobs', () => ({
  pollJobUntilDone: vi.fn(),
}));

vi.mock('@/lib/hooks/useAutoSave', () => ({
  useAutoSave: vi.fn().mockReturnValue({ status: 'idle', lastSavedAt: null, saveNow: vi.fn() }),
}));

import ProposalEditor from '@/components/ProposalEditor';
import { useAutoSave } from '@/lib/hooks/useAutoSave';

const mockFetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  mockFetch.mockReset();
  // Default fetch responses for /api/clients and /api/templates
  mockFetch.mockImplementation((url: string) => {
    if (typeof url === 'string' && url.includes('/api/clients')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
    if (typeof url === 'string' && url.includes('/api/templates')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
    // Default for other endpoints
    return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  });
  global.fetch = mockFetch;
});

// Helper: Create an initial ProposalRecord to skip the hero/wizard
function makeInitialProposal(overrides = {}) {
  return {
    id: 'prop-1',
    org_id: 'org-1',
    status: 'draft' as const,
    project_name: 'Test Project',
    client_name: 'Test Client',
    subtitle: 'Test Subtitle',
    prepared_for: 'Test Client',
    cover_footer_text: '',
    date: '2026-01-01',
    version: '1.0',
    images: {},
    executive_summary: { overview_paragraphs: ['Test summary'], cards: [] },
    problem_section: { title: 'Problem', paragraphs: ['Test problem'] },
    features: { intro: '', items: [] },
    architecture: { intro: '', rows: [], note: '' },
    tech_stack: [],
    timeline: [],
    pricing: {
      intro: '',
      rows: [
        { phase: 'Phase 1', includes: 'Setup', amount: '$5,000', note: '' },
        { phase: 'Phase 2', includes: 'Build', amount: '$3,000', note: '' },
      ],
      total_label: 'Total',
      total_amount: '$0',
      notes: [],
    },
    about_section: { paragraphs: [], stats: [] },
    next_steps: { steps: [], footer: '' },
    slug: null,
    document_url: null,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────
describe('ProposalEditor — Phase 7 Go-Live Fixes', () => {
  describe('7A-1: Pricing total auto-calculate', () => {
    test('total updates when row amount changes', async () => {
      const initial = makeInitialProposal();
      render(<ProposalEditor initial={initial as any} />);

      // Navigate to Pricing tab
      const pricingTab = screen.getByText('Pricing');
      fireEvent.click(pricingTab);

      // Find amount inputs — they have placeholder "$X,XXX"
      const amountInputs = screen.getAllByPlaceholderText('$X,XXX');
      expect(amountInputs.length).toBe(2);

      // Change first amount
      fireEvent.change(amountInputs[0], { target: { value: '$10,000' } });

      // The total should auto-calculate
      await waitFor(() => {
        const totalInput = screen.getByDisplayValue('$13,000');
        expect(totalInput).toBeInTheDocument();
      });
    });
  });

  describe('7A-2: Auto-save disabled after publish', () => {
    test('useAutoSave receives null id after publish', async () => {
      const initial = makeInitialProposal();

      // Mock publish endpoint
      mockFetch.mockImplementation((url: string, opts?: RequestInit) => {
        if (typeof url === 'string' && url.includes('/publish')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ slug: 'test-slug' }) });
        }
        if (typeof url === 'string' && url.includes('/versions')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        }
        if (typeof url === 'string' && url.includes('/api/clients')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
        }
        if (typeof url === 'string' && url.includes('/api/templates')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      // Mock window.open
      const originalOpen = window.open;
      window.open = vi.fn();

      render(<ProposalEditor initial={initial as any} />);

      // Verify useAutoSave called with id initially
      expect(useAutoSave).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'prop-1' }),
      );

      // Click Publish
      const publishBtn = screen.getByText('Publish');
      await act(async () => {
        fireEvent.click(publishBtn);
      });

      // After publish, useAutoSave should be called with null id
      await waitFor(() => {
        const lastCall = (useAutoSave as Mock).mock.calls.at(-1)?.[0];
        expect(lastCall?.id).toBeNull();
      });

      window.open = originalOpen;
    });
  });

  describe('7A-3: Post-publish redirect', () => {
    test('redirects to /proposals after successful publish', async () => {
      const initial = makeInitialProposal();

      mockFetch.mockImplementation((url: string) => {
        if (typeof url === 'string' && url.includes('/publish')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ slug: 'test-slug' }) });
        }
        if (typeof url === 'string' && url.includes('/versions')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        }
        if (typeof url === 'string' && url.includes('/api/clients')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
        }
        if (typeof url === 'string' && url.includes('/api/templates')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      const originalOpen = window.open;
      window.open = vi.fn();

      render(<ProposalEditor initial={initial as any} />);

      const publishBtn = screen.getByText('Publish');
      await act(async () => {
        fireEvent.click(publishBtn);
      });

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/proposals');
      });

      window.open = originalOpen;
    });
  });
});
