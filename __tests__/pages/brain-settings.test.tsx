/**
 * Page Tests: /settings/brain
 *
 * Tests the brain settings page.
 * Mocks global.fetch for API calls.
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

// ── Mock fetch ────────────────────────────────────────────────────────
const mockFetch = vi.fn();

import BrainSettingsPage from '@/app/dashboard/settings/brain/page';

describe('BrainSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    global.fetch = mockFetch;
  });

  function mockGetEntries(entries: unknown[] = []) {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ entries }),
    });
  }

  test('renders empty state when no entries exist', async () => {
    mockGetEntries([]);

    render(<BrainSettingsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    });
    expect(screen.getByText(/No knowledge entries yet/)).toBeInTheDocument();
  });

  test('entries are grouped by content_type', async () => {
    mockGetEntries([
      { id: '1', content_type: 'service', content_text: 'We build AI automations', created_at: '2026-01-01' },
      { id: '2', content_type: 'service', content_text: 'We also do consulting', created_at: '2026-01-02' },
      { id: '3', content_type: 'pricing', content_text: '$5000 per project minimum', created_at: '2026-01-03' },
    ]);

    render(<BrainSettingsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('group-service')).toBeInTheDocument();
      expect(screen.getByTestId('group-pricing')).toBeInTheDocument();
    });

    // Should show "Services" and "Pricing" group headers (use testid to avoid option duplicates)
    expect(screen.getByTestId('group-service')).toHaveTextContent('Services');
    expect(screen.getByTestId('group-pricing')).toHaveTextContent('Pricing');

    // 3 entry cards total
    expect(screen.getAllByTestId('brain-entry')).toHaveLength(3);
  });

  test('form submission calls POST /api/settings/brain', async () => {
    mockGetEntries([]);

    // POST response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          entry: { id: 'new-1', content_type: 'voice', content_text: 'Be direct and professional always', created_at: '2026-01-04' },
        }),
    });

    render(<BrainSettingsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    });

    // Select voice type
    fireEvent.change(screen.getByTestId('content-type-select'), {
      target: { value: 'voice' },
    });

    // Type content
    fireEvent.change(screen.getByTestId('content-text-input'), {
      target: { value: 'Be direct and professional always' },
    });

    // Submit
    fireEvent.click(screen.getByText('Add Entry'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/settings/brain',
        expect.objectContaining({ method: 'POST' })
      );
    });

    const postCall = (mockFetch.mock.calls as [string, RequestInit?][]).find(
      (call) => call[1]?.method === 'POST'
    );
    const postBody = JSON.parse((postCall![1] as RequestInit).body as string);
    expect(postBody.content_type).toBe('voice');
    expect(postBody.content_text).toBe('Be direct and professional always');
  });

  test('delete button calls DELETE /api/settings/brain/:id', async () => {
    mockGetEntries([
      { id: 'entry-99', content_type: 'pricing', content_text: '$5000 per project minimum', created_at: '2026-01-01' },
    ]);

    // DELETE response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ success: true }),
    });

    render(<BrainSettingsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('group-pricing')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('delete-entry-99'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/settings/brain/entry-99',
        expect.objectContaining({ method: 'DELETE' })
      );
    });
  });

  test('content-type select shows helper text', async () => {
    mockGetEntries([]);

    render(<BrainSettingsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('helper-text')).toBeInTheDocument();
    });

    // Default is "service" — check for service helper text
    expect(screen.getByTestId('helper-text').textContent).toMatch(/What services do you offer/);

    // Switch to pricing
    fireEvent.change(screen.getByTestId('content-type-select'), {
      target: { value: 'pricing' },
    });

    expect(screen.getByTestId('helper-text').textContent).toMatch(/typical rates/);
  });
});
