/**
 * ClientAddMenu — chooser dropdown that replaces the bare Add button on
 * /clients. Asserts: trigger toggles menu; manual link points to newClientHref;
 * "Create with Boots" entry opens the research modal; submit redirects to
 * the two-pane list view with selection + run query params.
 */

import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ClientAddMenu from '@/components/clients/ClientAddMenu';

const pushMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe('ClientAddMenu', () => {
  test('menu hidden by default; trigger reveals manual + with-boots options', () => {
    render(<ClientAddMenu newClientHref="/clients/new" />);
    expect(screen.queryByTestId('client-add-menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('client-add-menu-trigger'));
    expect(screen.getByTestId('client-add-menu')).toBeInTheDocument();
    expect(screen.getByTestId('client-add-manual')).toHaveAttribute('href', '/clients/new');
    expect(screen.getByTestId('client-add-with-boots')).not.toBeDisabled();
  });

  test('clicking "Create with Boots" opens the research modal', () => {
    render(<ClientAddMenu newClientHref="/clients/new" />);
    fireEvent.click(screen.getByTestId('client-add-menu-trigger'));
    fireEvent.click(screen.getByTestId('client-add-with-boots'));
    expect(screen.getByTestId('create-with-boots-modal')).toBeInTheDocument();
    expect(screen.getByTestId('boots-modal-name')).toBeInTheDocument();
  });

  test('forwards returnTo via newClientHref to the manual entry', () => {
    render(<ClientAddMenu newClientHref="/clients/new?returnTo=%2Fproposals" />);
    fireEvent.click(screen.getByTestId('client-add-menu-trigger'));
    expect(screen.getByTestId('client-add-manual')).toHaveAttribute(
      'href',
      '/clients/new?returnTo=%2Fproposals',
    );
  });
});

describe('ClientAddMenu — Create with Boots redirect', () => {
  const originalFetch = global.fetch;
  const originalAlert = global.alert;

  beforeEach(() => {
    pushMock.mockClear();
    global.alert = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    global.alert = originalAlert;
  });

  function mockFetchSequence(responses: Array<{ ok: boolean; status?: number; json: unknown }>) {
    const fetchMock = vi.fn();
    for (const r of responses) {
      fetchMock.mockResolvedValueOnce({
        ok: r.ok,
        status: r.status ?? (r.ok ? 200 : 500),
        json: async () => r.json,
      } as Response);
    }
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  async function submitModal() {
    fireEvent.click(screen.getByTestId('client-add-menu-trigger'));
    fireEvent.click(screen.getByTestId('client-add-with-boots'));
    fireEvent.change(screen.getByTestId('boots-modal-name'), {
      target: { value: 'Acme Roofing' },
    });
    fireEvent.click(screen.getByTestId('boots-modal-submit'));
  }

  test('on success, redirects to /clients?selected=<id>&run=<runId>', async () => {
    mockFetchSequence([
      { ok: true, json: { id: 'client-123' } },
      { ok: true, json: { runId: 'run-abc' } },
    ]);
    render(<ClientAddMenu newClientHref="/clients/new" />);
    await submitModal();
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/clients?selected=client-123&run=run-abc');
    });
  });

  test('on run-start failure, redirects to /clients?selected=<id> (no run param)', async () => {
    mockFetchSequence([
      { ok: true, json: { id: 'client-456' } },
      { ok: false, status: 500, json: { error: 'queue_unavailable' } },
    ]);
    render(<ClientAddMenu newClientHref="/clients/new" />);
    await submitModal();
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/clients?selected=client-456');
    });
  });
});
