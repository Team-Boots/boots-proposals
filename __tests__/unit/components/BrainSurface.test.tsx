/**
 * Component tests: BrainSurface
 *
 * Verifies the trust-surface UX: status pills, expand/collapse, inline add,
 * per-item delete (edit mode), and section-level Forget. Uses fetch mocks
 * for the /api/settings/brain endpoints.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

import BrainSurface, { type BrainEntry } from '@/components/brain/BrainSurface';

const baseEntries: BrainEntry[] = [
  { id: 's1', content_type: 'service',  content_text: 'AI Proposal Automation', created_at: '2026-01-01' },
  { id: 's2', content_type: 'service',  content_text: 'Client Portal Build',    created_at: '2026-01-02' },
  { id: 's3', content_type: 'service',  content_text: 'CRM Integration',        created_at: '2026-01-03' },
  { id: 'p1', content_type: 'pricing',  content_text: 'Starter $2,500',         created_at: '2026-01-04' },
  { id: 'p2', content_type: 'pricing',  content_text: 'Pro $5,000',             created_at: '2026-01-05' },
  { id: 'v1', content_type: 'voice',    content_text: 'Direct and confident',   created_at: '2026-01-06' },
];

const fetchMock = vi.fn();

describe('BrainSurface', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockReset();
    global.fetch = fetchMock;
    // Stub window.confirm — JSDOM doesn't implement it
    vi.stubGlobal('confirm', vi.fn(() => true));
  });

  test('renders header with pct and trust banner', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} />);
    expect(screen.getByTestId('brain-readiness-pct')).toHaveTextContent('50%');
    expect(screen.getAllByText(/You approve what Boots remembers\./)[0]).toBeInTheDocument();
    expect(screen.getByTestId('back-to-command-center')).toHaveAttribute('href', '/dashboard');
  });

  test('renders all 5 user-facing cards (no company_profile)', () => {
    render(<BrainSurface initialEntries={[]} pct={0} />);
    expect(screen.getByTestId('brain-card-service')).toBeInTheDocument();
    expect(screen.getByTestId('brain-card-pricing')).toBeInTheDocument();
    expect(screen.getByTestId('brain-card-voice')).toBeInTheDocument();
    expect(screen.getByTestId('brain-card-proposal_pattern')).toBeInTheDocument();
    expect(screen.getByTestId('brain-card-case_study')).toBeInTheDocument();
    expect(screen.queryByTestId('brain-card-company_profile')).toBeNull();
  });

  test('status thresholds: 0=missing, 1-2=review, 3+=ready', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} />);
    expect(screen.getByTestId('brain-card-service')).toHaveAttribute('data-status', 'ready');
    expect(screen.getByTestId('brain-card-pricing')).toHaveAttribute('data-status', 'review');
    expect(screen.getByTestId('brain-card-voice')).toHaveAttribute('data-status', 'review');
    expect(screen.getByTestId('brain-card-case_study')).toHaveAttribute('data-status', 'missing');
  });

  test('Forget button only appears for ready sections', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} />);
    expect(screen.getByTestId('forget-service')).toBeInTheDocument();
    expect(screen.queryByTestId('forget-pricing')).toBeNull(); // review
    expect(screen.queryByTestId('forget-case_study')).toBeNull(); // missing
  });

  test('empty section shows + Add now button', () => {
    render(<BrainSurface initialEntries={[]} pct={0} />);
    expect(screen.getByTestId('add-now-service')).toBeInTheDocument();
  });

  test('+ Add more posts to /api/settings/brain and updates list', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        entry: { id: 'new-1', content_type: 'voice', content_text: 'Use plain language', created_at: '2026-02-01' },
      }),
    });

    render(<BrainSurface initialEntries={baseEntries} pct={50} />);

    fireEvent.click(screen.getByTestId('add-more-voice'));
    const input = screen.getByTestId('new-input-voice') as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: 'Use plain language' } });
    fireEvent.click(screen.getByTestId('save-voice'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/settings/brain',
        expect.objectContaining({ method: 'POST' }),
      );
    });
    expect(screen.getByText('Use plain language')).toBeInTheDocument();
  });

  test('Save button disabled when input is under 10 chars', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} />);
    fireEvent.click(screen.getByTestId('add-more-voice'));
    const input = screen.getByTestId('new-input-voice');
    fireEvent.change(input, { target: { value: 'short' } });
    expect(screen.getByTestId('save-voice')).toBeDisabled();
  });

  test('Edit mode reveals per-item delete; clicking it calls DELETE', async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) });

    render(<BrainSurface initialEntries={baseEntries} pct={50} />);

    fireEvent.click(screen.getByTestId('edit-service'));
    fireEvent.click(screen.getByTestId('delete-s1'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/settings/brain/s1',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });
    expect(screen.queryByTestId('item-s1')).toBeNull();
  });

  test('Forget all asks for confirm and deletes every item in section', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ success: true }) });

    render(<BrainSurface initialEntries={baseEntries} pct={50} />);

    fireEvent.click(screen.getByTestId('forget-service'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3); // 3 service items
    });
    expect(screen.queryByTestId('item-s1')).toBeNull();
    expect(screen.queryByTestId('item-s2')).toBeNull();
    expect(screen.queryByTestId('item-s3')).toBeNull();
  });
});
