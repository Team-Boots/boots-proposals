/**
 * Page Tests: /settings/branding
 *
 * Tests the branding settings page.
 * Mocks @supabase/ssr createBrowserClient and global.fetch.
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

// ── Mock @supabase/ssr ────────────────────────────────────────────────
const mockGetUser = vi.fn();
const mockProfileSelect = vi.fn();
const mockOrgSelect = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

let fromCallCount = 0;

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn((_table: string) => {
      fromCallCount++;
      if (fromCallCount === 1) return createChain(mockProfileSelect());
      return createChain(mockOrgSelect());
    }),
  }),
}));

// ── Mock fetch for PATCH /api/org ─────────────────────────────────────
const mockFetch = vi.fn();

import BrandingSettingsPage from '@/app/dashboard/settings/branding/page';

// ── Tests ─────────────────────────────────────────────────────────────
describe('BrandingSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromCallCount = 0;
    mockFetch.mockReset();
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
    global.fetch = mockFetch;

    // Default: user is logged in with an org
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: 'org-1' },
    });
    mockOrgSelect.mockReturnValue({
      data: { branding: null },
    });
  });

  test('renders all 3 sections', async () => {
    render(<BrandingSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Company Identity')).toBeInTheDocument();
      expect(screen.getByText('Proposal Defaults')).toBeInTheDocument();
      expect(screen.getByText('Contract Defaults')).toBeInTheDocument();
    });
  });

  test('loads branding on mount', async () => {
    mockOrgSelect.mockReturnValue({
      data: {
        branding: {
          companyName: 'Test Co',
          location: 'Denver',
        },
      },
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

    // Type a company name (first of two inputs with this placeholder)
    const nameInput = screen.getAllByPlaceholderText('Boots On The Ground AI')[0];
    fireEvent.change(nameInput, { target: { value: 'New Company' } });

    // Click save
    fireEvent.click(screen.getByText('Save Branding'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/org', expect.objectContaining({
        method: 'PATCH',
      }));
    });

    // Verify body contains branding
    const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(callBody.branding).toBeDefined();
    expect(callBody.branding.companyName).toBe('New Company');
  });

  test('reset clears all fields', async () => {
    render(<BrandingSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Company Identity')).toBeInTheDocument();
    });

    // Fill in a field (first of two inputs with this placeholder)
    const nameInput = screen.getAllByPlaceholderText('Boots On The Ground AI')[0];
    fireEvent.change(nameInput, { target: { value: 'Some Company' } });
    expect(nameInput).toHaveValue('Some Company');

    // Click reset
    fireEvent.click(screen.getByText('Reset to Defaults'));

    expect(nameInput).toHaveValue('');
  });

  test('strips empty strings from payload', async () => {
    render(<BrandingSettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Company Identity')).toBeInTheDocument();
    });

    // Only fill company name, leave everything else empty (first of two inputs)
    const nameInput = screen.getAllByPlaceholderText('Boots On The Ground AI')[0];
    fireEvent.change(nameInput, { target: { value: 'Only This' } });

    fireEvent.click(screen.getByText('Save Branding'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
    });

    const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
    const branding = callBody.branding;

    // Should have companyName but NOT empty string fields
    expect(branding.companyName).toBe('Only This');
    expect(branding.companyShort).toBeUndefined();
    expect(branding.location).toBeUndefined();
    expect(branding.tagline).toBeUndefined();
    expect(branding.proposal).toBeUndefined();
    expect(branding.contract).toBeUndefined();
  });
});
