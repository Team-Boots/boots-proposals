/**
 * Component tests: BrainSurface (the /brain summary surface)
 *
 * /brain is the trust/health altitude — single-line truncated bullets,
 * Mark reviewed / Forget at the section header, deep link to /settings/brain
 * for full prose editing. No per-item delete, no inline Edit/Done toggle.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

import BrainSurface, { type BrainEntry } from '@/components/brain/BrainSurface';

const TEST_ORG = 'org-test-1';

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
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    global.fetch = fetchMock;
    vi.stubGlobal('confirm', vi.fn(() => true));
  });

  test('renders header with pct and trust banner', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    expect(screen.getByTestId('brain-readiness-pct')).toHaveTextContent('50%');
    expect(screen.getAllByText(/You approve what Boots remembers\./)[0]).toBeInTheDocument();
    expect(screen.getByTestId('back-to-command-center')).toHaveAttribute('href', '/dashboard');
  });

  test('renders all 5 user-facing cards (no company_profile)', () => {
    render(<BrainSurface initialEntries={[]} pct={0} orgId={TEST_ORG} />);
    expect(screen.getByTestId('brain-card-service')).toBeInTheDocument();
    expect(screen.getByTestId('brain-card-pricing')).toBeInTheDocument();
    expect(screen.getByTestId('brain-card-voice')).toBeInTheDocument();
    expect(screen.getByTestId('brain-card-proposal_pattern')).toBeInTheDocument();
    expect(screen.getByTestId('brain-card-case_study')).toBeInTheDocument();
    expect(screen.queryByTestId('brain-card-company_profile')).toBeNull();
  });

  test('non-empty sections start as "Needs review" until user reviews', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    expect(screen.getByTestId('brain-card-service')).toHaveAttribute('data-status', 'review');
    expect(screen.getByTestId('brain-card-pricing')).toHaveAttribute('data-status', 'review');
    expect(screen.getByTestId('brain-card-voice')).toHaveAttribute('data-status', 'review');
    expect(screen.getByTestId('brain-card-case_study')).toHaveAttribute('data-status', 'missing');
  });

  test('initialReviewed prop pre-flips matching sections to ready', () => {
    render(
      <BrainSurface
        initialEntries={baseEntries}
        pct={50}
        orgId={TEST_ORG}
        initialReviewed={{ service: true, pricing: true }}
      />,
    );
    expect(screen.getByTestId('brain-card-service')).toHaveAttribute('data-status', 'ready');
    expect(screen.getByTestId('brain-card-pricing')).toHaveAttribute('data-status', 'ready');
    expect(screen.getByTestId('brain-card-voice')).toHaveAttribute('data-status', 'review');
  });

  test('Mark reviewed button shows on review sections, hidden on ready/empty', () => {
    render(
      <BrainSurface
        initialEntries={baseEntries}
        pct={50}
        orgId={TEST_ORG}
        initialReviewed={{ service: true }}
      />,
    );
    // service is ready → no mark-reviewed
    expect(screen.queryByTestId('mark-reviewed-service')).toBeNull();
    // pricing is review → mark-reviewed shown
    expect(screen.getByTestId('mark-reviewed-pricing')).toBeInTheDocument();
    // case_study is empty/missing → no mark-reviewed
    expect(screen.queryByTestId('mark-reviewed-case_study')).toBeNull();
  });

  test('clicking Mark reviewed flips status to ready and POSTs to section-review', async () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    expect(screen.getByTestId('brain-card-service')).toHaveAttribute('data-status', 'review');

    fireEvent.click(screen.getByTestId('mark-reviewed-service'));

    expect(screen.getByTestId('brain-card-service')).toHaveAttribute('data-status', 'ready');
    expect(screen.getByTestId('forget-service')).toBeInTheDocument();
    expect(screen.queryByTestId('mark-reviewed-service')).toBeNull();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/brain/section-review',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ content_type: 'service' }),
        }),
      );
    });
  });

  test('Forget button hidden when section is in review state', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    expect(screen.queryByTestId('forget-service')).toBeNull();
    expect(screen.queryByTestId('forget-pricing')).toBeNull();
    expect(screen.queryByTestId('forget-case_study')).toBeNull();
  });

  test('empty section shows + Add now button (no settings link, no Mark reviewed)', () => {
    render(<BrainSurface initialEntries={[]} pct={0} orgId={TEST_ORG} />);
    expect(screen.getByTestId('add-now-service')).toBeInTheDocument();
    expect(screen.queryByTestId('settings-link-service')).toBeNull();
    expect(screen.queryByTestId('mark-reviewed-service')).toBeNull();
  });

  test('non-empty section truncates bullets to one line and exposes full text via title attr', () => {
    const longText = 'A very long pricing manual that spans multiple paragraphs of dense prose...'.repeat(5);
    const entries: BrainEntry[] = [
      { id: 'p-long', content_type: 'pricing', content_text: longText, created_at: '2026-02-01' },
    ];
    render(<BrainSurface initialEntries={entries} pct={20} orgId={TEST_ORG} />);

    const item = screen.getByTestId('item-p-long');
    expect(item).toHaveAttribute('title', longText);
    // Inner text span carries the truncation class
    const span = item.querySelector('span:nth-child(2)');
    expect(span?.className).toMatch(/line-clamp-1/);
  });

  test('Edit details in Settings link deep-links per content_type', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    expect(screen.getByTestId('settings-link-service')).toHaveAttribute('href', '/settings/brain#service');
    expect(screen.getByTestId('settings-link-pricing')).toHaveAttribute('href', '/settings/brain#pricing');
    expect(screen.getByTestId('settings-link-voice')).toHaveAttribute('href', '/settings/brain#voice');
  });

  test('+ Add more posts to /api/settings/brain and updates list', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        entry: { id: 'new-1', content_type: 'voice', content_text: 'Use plain language', created_at: '2026-02-01' },
      }),
    });

    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);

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

  test('saving a new item flips status to ready', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        entry: { id: 'new-1', content_type: 'voice', content_text: 'Use plain language', created_at: '2026-02-01' },
      }),
    });

    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    expect(screen.getByTestId('brain-card-voice')).toHaveAttribute('data-status', 'review');

    fireEvent.click(screen.getByTestId('add-more-voice'));
    fireEvent.change(screen.getByTestId('new-input-voice'), { target: { value: 'Use plain language' } });
    fireEvent.click(screen.getByTestId('save-voice'));

    await waitFor(() => {
      expect(screen.getByTestId('brain-card-voice')).toHaveAttribute('data-status', 'ready');
    });
  });

  test('Save button disabled and inline length hint shown when input is under 10 chars', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    fireEvent.click(screen.getByTestId('add-more-voice'));
    const input = screen.getByTestId('new-input-voice');
    fireEvent.change(input, { target: { value: 'short' } });
    expect(screen.getByTestId('save-voice')).toBeDisabled();
    expect(screen.getByTestId('length-hint-voice')).toHaveTextContent('At least 10 characters required (5/10)');
  });

  test('length hint hidden when textarea is empty', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    fireEvent.click(screen.getByTestId('add-more-voice'));
    expect(screen.queryByTestId('length-hint-voice')).toBeNull();
  });

  test('per-item delete X is not exposed on /brain (deep edits live in settings)', () => {
    render(<BrainSurface initialEntries={baseEntries} pct={50} orgId={TEST_ORG} />);
    expect(screen.queryByTestId('delete-s1')).toBeNull();
    expect(screen.queryByTestId('edit-service')).toBeNull();
  });

  test('Forget all (after review) confirms, deletes items, and clears review flag', async () => {
    render(
      <BrainSurface
        initialEntries={baseEntries}
        pct={50}
        orgId={TEST_ORG}
        initialReviewed={{ service: true }}
      />,
    );
    expect(screen.getByTestId('brain-card-service')).toHaveAttribute('data-status', 'ready');

    fireEvent.click(screen.getByTestId('forget-service'));

    await waitFor(() => {
      expect(screen.queryByTestId('item-s1')).toBeNull();
      expect(screen.queryByTestId('item-s2')).toBeNull();
      expect(screen.queryByTestId('item-s3')).toBeNull();
    });

    expect(screen.getByTestId('brain-card-service')).toHaveAttribute('data-status', 'missing');

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/brain/section-review?content_type=service',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });
  });
});
