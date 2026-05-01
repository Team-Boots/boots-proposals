/**
 * ClientIntelSection — read-only client intelligence dossier rendered inside
 * ClientDetailPanel. Covers loading, empty, populated psychographics + deal
 * history, prospect-only fallback, and fetch failure.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import ClientIntelSection from '@/components/clients/ClientIntelSection';

const mockFetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  global.fetch = mockFetch as unknown as typeof fetch;
});

function respondWith(body: unknown, ok = true) {
  mockFetch.mockResolvedValue({ ok, json: () => Promise.resolve(body), status: ok ? 200 : 500 });
}

describe('ClientIntelSection', () => {
  test('renders empty state when no intel and no prospect row', async () => {
    respondWith({ client_intelligence: null, prospect_intelligence: null });
    render(<ClientIntelSection clientId="c1" />);
    await waitFor(() => {
      expect(screen.getByText(/hasn't researched this client yet/i)).toBeInTheDocument();
    });
  });

  test('renders psychographics and deal history when client_intelligence exists', async () => {
    respondWith({
      client_intelligence: {
        id: 'i1',
        client_id: 'c1',
        client_name: 'Acme',
        psychographics: {
          primary_fear: 'AI hallucinations',
          primary_driver: 'Risk mitigation',
          communication_style: 'Technical',
        },
        deal_history: [
          {
            date: '2026-02-18',
            proposal_id: 'p1',
            pitch_angle: 'Risk Mitigation Audit',
            outcome: 'WON',
            reasoning: 'Fears errors at scale',
          },
        ],
        updated_at: '2026-04-01T00:00:00Z',
        source_id: null,
      },
      prospect_intelligence: null,
    });
    render(<ClientIntelSection clientId="c1" />);

    await waitFor(() => {
      expect(screen.getByText('AI hallucinations')).toBeInTheDocument();
    });
    expect(screen.getByText('Primary Fear')).toBeInTheDocument();
    expect(screen.getByText('Risk Mitigation Audit')).toBeInTheDocument();
    expect(screen.getByText('WON')).toBeInTheDocument();
    expect(screen.getByText(/Last updated/i)).toBeInTheDocument();
  });

  test('shows "No insights captured yet" when psychographics is empty object', async () => {
    respondWith({
      client_intelligence: {
        id: 'i1',
        client_id: 'c1',
        client_name: 'Acme',
        psychographics: {},
        deal_history: [],
        updated_at: '2026-04-01T00:00:00Z',
        source_id: null,
      },
      prospect_intelligence: null,
    });
    render(<ClientIntelSection clientId="c1" />);
    await waitFor(() => {
      expect(screen.getByText(/No insights captured yet/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No prior deals on file/i)).toBeInTheDocument();
  });

  test('renders prospect profile when no client_intelligence row', async () => {
    respondWith({
      client_intelligence: null,
      prospect_intelligence: {
        id: 'pi1',
        prospect_name: 'Acme',
        website_url: 'https://acme.test',
        profile: { industry: 'SaaS', employees: '50-200' },
        cached_at: '2026-04-01T00:00:00Z',
      },
    });
    render(<ClientIntelSection clientId="c1" />);
    await waitFor(() => {
      expect(screen.getByText('Pre-research profile')).toBeInTheDocument();
    });
    expect(screen.getByText('SaaS')).toBeInTheDocument();
    expect(screen.getByText('50-200')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://acme.test' })).toHaveAttribute(
      'href',
      'https://acme.test',
    );
  });

  test('renders error banner when fetch fails', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 500, json: () => Promise.resolve({}) });
    render(<ClientIntelSection clientId="c1" />);
    await waitFor(() => {
      expect(screen.getByText(/Could not load intelligence/i)).toBeInTheDocument();
    });
  });
});
