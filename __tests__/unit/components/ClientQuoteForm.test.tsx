/**
 * ClientQuoteForm component tests.
 *
 * Covers the high-value branches: status toggle reveals signature canvas,
 * submit is blocked when accepted with no signature, phone/email change
 * fires PUT to /api/clients/[id] before quote POST.
 */

import { describe, test, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ClientQuoteForm from '@/components/clients/ClientQuoteForm';
import type { ClientRecord } from '@/lib/types';

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: vi.fn(() => ({
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
      })),
    },
  })),
}));

beforeAll(() => {
  if (!HTMLCanvasElement.prototype.toBlob) {
    HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
      cb(new Blob(['x'], { type: 'image/png' }));
    } as typeof HTMLCanvasElement.prototype.toBlob;
  }
});

const baseClient: ClientRecord = {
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
  company: 'Acme',
  website_url: null,
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
};

const mockFetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  // Default: services list returns empty
  mockFetch.mockImplementation((url: string) => {
    if (url === '/api/services') {
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  });
  global.fetch = mockFetch as unknown as typeof fetch;
});

describe('ClientQuoteForm', () => {
  test('toggling status to Accepted reveals SignatureCanvas', async () => {
    render(
      <ClientQuoteForm
        client={baseClient}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    // Canvas should not be present initially (status defaults to 'pending')
    expect(screen.queryByTestId('signature-canvas')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Accepted' }));

    // Tap-to-unlock prompt now shown
    expect(screen.getByText(/Tap to unlock and sign/i)).toBeInTheDocument();
  });

  test('submit blocked when status=Accepted and no signature_path', async () => {
    const onSaved = vi.fn();
    render(
      <ClientQuoteForm
        client={baseClient}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Accepted' }));
    fireEvent.click(screen.getByRole('button', { name: /Create Quote/i }));

    await waitFor(() => {
      expect(screen.getByText(/customer signature is required/i)).toBeInTheDocument();
    });
    expect(onSaved).not.toHaveBeenCalled();
    // No client/quote PUT/POST should have fired
    expect(mockFetch).not.toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/(clients\/c1|client-quotes)/),
      expect.objectContaining({ method: 'POST' })
    );
  });

  test('phone/email change fires PUT /api/clients/[id] before quote POST', async () => {
    const calls: { url: string; method: string; body: string }[] = [];
    mockFetch.mockImplementation((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const body = (init?.body as string) ?? '';
      if (url === '/api/services') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      calls.push({ url, method, body });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'q1' }) });
    });

    render(
      <ClientQuoteForm
        client={baseClient}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    // Change phone
    const phone = screen.getByPlaceholderText(/555-5555/i);
    fireEvent.change(phone, { target: { value: '555-9999' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Quote/i }));

    await waitFor(() => {
      const ordered = calls.map((c) => `${c.method} ${c.url}`);
      expect(ordered).toEqual([
        'PUT /api/clients/c1',
        'POST /api/client-quotes',
      ]);
    });

    expect(JSON.parse(calls[0].body)).toMatchObject({ phone: '555-9999' });
  });

  test('skips client PUT when phone/email unchanged', async () => {
    const calls: { url: string; method: string }[] = [];
    mockFetch.mockImplementation((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (url === '/api/services') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      calls.push({ url, method });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'q1' }) });
    });

    render(
      <ClientQuoteForm
        client={baseClient}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Create Quote/i }));

    await waitFor(() => {
      expect(calls).toEqual([{ url: '/api/client-quotes', method: 'POST' }]);
    });
  });
});
