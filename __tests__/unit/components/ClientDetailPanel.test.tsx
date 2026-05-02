/**
 * ClientDetailPanel component tests.
 *
 * Covers: client info renders, quotes table renders, expand toggles row count,
 * partial fetch failure (quotes 500) still renders the client info card.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ClientDetailPanel from '@/components/clients/ClientDetailPanel';
import type { ClientQuote, ClientRecord } from '@/lib/types';

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: vi.fn(() => ({
    storage: { from: vi.fn() },
  })),
}));

const client: ClientRecord = {
  id: 'c1',
  org_id: 'org-A',
  name: 'Acme Co',
  location: 'NYC',
  email: 'a@b.com',
  phone: '555-0100',
  service_category: '',
  notes: '',
  status: 'active',
  type: 'Commercial',
  company: 'Acme Holdings',
  website_url: null,
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
};

function makeQuotes(n: number): ClientQuote[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `q${i + 1}`,
    org_id: 'org-A',
    client_id: 'c1',
    status: 'pending',
    quote_type: 'Quote',
    service: `Service ${i + 1}`,
    service_description: null,
    discounted_quote: 100 * (i + 1),
    deposit_paid: false,
    photo_path: null,
    signature_path: null,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  }));
}

const mockFetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  global.fetch = mockFetch as unknown as typeof fetch;
});

function setFetchOk(quotes: ClientQuote[]) {
  mockFetch.mockImplementation((url: string) => {
    if (url === `/api/clients/${client.id}`) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(client) });
    }
    if (url === `/api/client-quotes?client_id=${client.id}`) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(quotes) });
    }
    if (url === `/api/clients/${client.id}/intelligence`) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ client_intelligence: null, prospect_intelligence: null }),
      });
    }
    return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
  });
}

describe('ClientDetailPanel', () => {
  test('renders client name, type, company, and contact', async () => {
    setFetchOk([]);
    render(<ClientDetailPanel clientId="c1" onClientUpdated={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Acme Co')).toBeInTheDocument();
    });
    expect(screen.getByText('Commercial')).toBeInTheDocument();
    expect(screen.getByText('Acme Holdings')).toBeInTheDocument();
    expect(screen.getByText('a@b.com')).toBeInTheDocument();
  });

  test('renders quotes table; expand reveals additional rows', async () => {
    setFetchOk(makeQuotes(5));
    render(<ClientDetailPanel clientId="c1" onClientUpdated={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Service 1')).toBeInTheDocument();
    });

    // Default collapsed: shows 3 rows
    expect(screen.getByText('Service 3')).toBeInTheDocument();
    expect(screen.queryByText('Service 4')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show 2 more/i }));

    await waitFor(() => {
      expect(screen.getByText('Service 5')).toBeInTheDocument();
    });
  });

  test('partial fetch failure (quotes 500) still renders client info with banner', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url === `/api/clients/${client.id}`) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(client) });
      }
      if (url === `/api/clients/${client.id}/intelligence`) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ client_intelligence: null, prospect_intelligence: null }),
        });
      }
      // Simulate quotes endpoint failure
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });

    render(<ClientDetailPanel clientId="c1" onClientUpdated={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Acme Co')).toBeInTheDocument();
    });
    expect(screen.getByText(/Could not load quotes/i)).toBeInTheDocument();
  });
});
