/**
 * Page Tests: /settings/branding
 *
 * Tests the branding settings page.
 * Mocks global.fetch for GET/PATCH /api/org and tier-limits.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// ── Mock react-hot-toast ──────────────────────────────────────────────
vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// ── Mock next/link ────────────────────────────────────────────────────
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string; [key: string]: unknown }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

// ── Mock tier-limits ──────────────────────────────────────────────────
vi.mock('@/lib/tier-limits', () => ({
  getTierLimits: vi.fn((plan: string) => {
    if (plan === 'free') {
      return {
        ai_proposals_per_month: 3, max_proposals: 10, max_contracts: 5,
        max_reports: 0, max_clients: 5, max_members: 1,
        custom_branding: false, watermark_removable: false,
      };
    }
    return {
      ai_proposals_per_month: 25, max_proposals: 100, max_contracts: 50,
      max_reports: 0, max_clients: 25, max_members: 3,
      custom_branding: true, watermark_removable: false,
    };
  }),
}));

const mockFetch = vi.fn();

import BrandingSettingsPage from '@/app/settings/branding/page';

// ── Tests ─────────────────────────────────────────────────────────────
describe('BrandingSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    // Default: GET /api/org returns org with no branding, free plan
    mockFetch.mockImplementation((url: string, opts?: RequestInit) => {
      if (url === '/api/org' && (!opts || opts.method === undefined || opts.method === 'GET')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ id: 'org-1', name: 'Test Org', plan: 'starter', branding: null }),
        });
      }
      // PATCH /api/org
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });
    global.fetch = mockFetch;
  });

  test('renders all 4 sections', async () => {
    render(<BrandingSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Company Identity')).toBeInTheDocument();
      expect(screen.getByText('Visual Identity')).toBeInTheDocument();
      expect(screen.getByText('Proposal Defaults')).toBeInTheDocument();
      expect(screen.getByText('Contract Defaults')).toBeInTheDocument();
    });
  });

  test('loads branding on mount', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/org') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            id: 'org-1', plan: 'starter',
            branding: { companyName: 'Test Co', location: 'Denver' },
          }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(<BrandingSettingsPage />);

    await waitFor(() => {
      const nameInputs = screen.getAllByPlaceholderText('Boots On The Ground AI');
      expect(nameInputs[0]).toHaveValue('Test Co');
    });
  });

  test('save sends PATCH /api/org', async () => {
    render(<BrandingSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Company Identity')).toBeInTheDocument();
    });

    // Type a company name
    const nameInput = screen.getAllByPlaceholderText('Boots On The Ground AI')[0];
    fireEvent.change(nameInput, { target: { value: 'New Company' } });

    // Click save
    fireEvent.click(screen.getByText('Save Branding'));

    await waitFor(() => {
      const patchCalls = mockFetch.mock.calls.filter(
        (call: unknown[]) => call[1] && (call[1] as RequestInit).method === 'PATCH'
      );
      expect(patchCalls.length).toBeGreaterThan(0);
    });

    // Verify body contains branding
    const patchCall = mockFetch.mock.calls.find(
      (call: unknown[]) => call[1] && (call[1] as RequestInit).method === 'PATCH'
    );
    const callBody = JSON.parse((patchCall![1] as RequestInit).body as string);
    expect(callBody.branding).toBeDefined();
    expect(callBody.branding.companyName).toBe('New Company');
  });

  test('reset clears all fields', async () => {
    render(<BrandingSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Company Identity')).toBeInTheDocument();
    });

    const nameInput = screen.getAllByPlaceholderText('Boots On The Ground AI')[0];
    fireEvent.change(nameInput, { target: { value: 'Some Company' } });
    expect(nameInput).toHaveValue('Some Company');

    fireEvent.click(screen.getByText('Reset to Defaults'));
    expect(nameInput).toHaveValue('');
  });

  test('strips empty strings from payload', async () => {
    render(<BrandingSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Company Identity')).toBeInTheDocument();
    });

    const nameInput = screen.getAllByPlaceholderText('Boots On The Ground AI')[0];
    fireEvent.change(nameInput, { target: { value: 'Only This' } });

    fireEvent.click(screen.getByText('Save Branding'));

    await waitFor(() => {
      const patchCalls = mockFetch.mock.calls.filter(
        (call: unknown[]) => call[1] && (call[1] as RequestInit).method === 'PATCH'
      );
      expect(patchCalls.length).toBeGreaterThan(0);
    });

    const patchCall = mockFetch.mock.calls.find(
      (call: unknown[]) => call[1] && (call[1] as RequestInit).method === 'PATCH'
    );
    const callBody = JSON.parse((patchCall![1] as RequestInit).body as string);
    const branding = callBody.branding;

    expect(branding.companyName).toBe('Only This');
    expect(branding.companyShort).toBeUndefined();
    expect(branding.location).toBeUndefined();
    expect(branding.tagline).toBeUndefined();
    expect(branding.proposal).toBeUndefined();
    expect(branding.contract).toBeUndefined();
  });

  test('shows upgrade banner for free tier', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/org') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ id: 'org-1', plan: 'free', branding: null }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(<BrandingSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText(/Upgrade to Starter to customize your proposal branding/)).toBeInTheDocument();
    });
  });
});
