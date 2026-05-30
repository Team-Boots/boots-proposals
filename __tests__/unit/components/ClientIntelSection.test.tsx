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

// URL-aware fetch helper for the cancel-button + poll-guard tests, which need
// to return different shapes for /intelligence, /memory, and /latest-intel-run.
function routeMockFetch(handlers: {
  intelligence?: unknown;
  memory?: unknown;
  latestRun: unknown;
  cancelStatus?: number;
  cancelBody?: unknown;
}) {
  const intelligence = handlers.intelligence ?? { client_intelligence: null, prospect_intelligence: null };
  const memory = handlers.memory ?? { memory: [] };
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith('/intelligence')) {
      return { ok: true, status: 200, json: async () => intelligence } as Response;
    }
    if (url.endsWith('/memory')) {
      return { ok: true, status: 200, json: async () => memory } as Response;
    }
    if (url.endsWith('/latest-intel-run')) {
      return { ok: true, status: 200, json: async () => ({ run: handlers.latestRun }) } as Response;
    }
    if (url.includes('/cancel') && init?.method === 'POST') {
      return {
        ok: (handlers.cancelStatus ?? 200) < 400,
        status: handlers.cancelStatus ?? 200,
        json: async () => handlers.cancelBody ?? { id: 'r1', cancelled: true },
      } as Response;
    }
    return { ok: false, status: 404, json: async () => ({}) } as Response;
  });
}

describe('ClientIntelSection — Cancel button', () => {
  const inFlightRun = {
    id: 'run-1',
    status: 'extracting',
    source_mode: 'web',
    confidence: 0,
    requires_approval: true,
    approved_at: null,
    created_at: '2026-05-02T00:00:00Z',
    updated_at: '2026-05-02T00:00:00Z',
  };

  test('Cancel button is visible while a run is in flight', async () => {
    global.fetch = routeMockFetch({ latestRun: inFlightRun }) as unknown as typeof fetch;
    render(<ClientIntelSection clientId="c1" />);
    await waitFor(() => {
      expect(screen.getByTestId('cancel-research')).toBeInTheDocument();
    });
  });

  test('Cancel button is hidden when run is complete', async () => {
    global.fetch = routeMockFetch({
      latestRun: { ...inFlightRun, status: 'complete' },
    }) as unknown as typeof fetch;
    render(<ClientIntelSection clientId="c1" />);
    await waitFor(() => {
      expect(screen.getByTestId('refresh-research')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('cancel-research')).not.toBeInTheDocument();
  });

  test('Cancel button is hidden when run is failed', async () => {
    global.fetch = routeMockFetch({
      latestRun: { ...inFlightRun, status: 'failed' },
    }) as unknown as typeof fetch;
    render(<ClientIntelSection clientId="c1" />);
    await waitFor(() => {
      expect(screen.getByTestId('refresh-research')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('cancel-research')).not.toBeInTheDocument();
  });

  test('Cancel button is hidden when run is awaiting_review (user has approve UI)', async () => {
    global.fetch = routeMockFetch({
      latestRun: { ...inFlightRun, status: 'awaiting_review' },
    }) as unknown as typeof fetch;
    render(<ClientIntelSection clientId="c1" />);
    await waitFor(() => {
      expect(screen.getByTestId('refresh-research')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('cancel-research')).not.toBeInTheDocument();
  });

  test('clicking Cancel POSTs to the cancel endpoint for the active run', async () => {
    const fetchMock = routeMockFetch({ latestRun: inFlightRun });
    global.fetch = fetchMock as unknown as typeof fetch;
    const { default: userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();

    render(<ClientIntelSection clientId="c1" />);
    const cancelBtn = await screen.findByTestId('cancel-research');
    await user.click(cancelBtn);

    await waitFor(() => {
      const cancelCall = fetchMock.mock.calls.find(
        ([url, init]) =>
          typeof url === 'string' &&
          url === '/api/client-intel/runs/run-1/cancel' &&
          (init as RequestInit | undefined)?.method === 'POST',
      );
      expect(cancelCall).toBeDefined();
    });
  });
});
