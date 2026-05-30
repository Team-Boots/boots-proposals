/**
 * Component Tests: <FloatingReadinessWidget />
 *
 * Verifies path gating against PUBLIC_PATHS / PUBLIC_PREFIXES, fetch behavior,
 * and silent failure modes.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { usePathname } from 'next/navigation';

import FloatingReadinessWidget from '@/components/FloatingReadinessWidget';

const mockedUsePathname = vi.mocked(usePathname);

function mockFetchOnce(response: { ok: boolean; body?: unknown }) {
  globalThis.fetch = vi.fn(async () => ({
    ok: response.ok,
    json: async () => response.body,
  })) as unknown as typeof fetch;
}

describe('<FloatingReadinessWidget />', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
  });

  test('renders Brain {pct}% on an authenticated path after fetch resolves', async () => {
    mockedUsePathname.mockReturnValue('/dashboard');
    mockFetchOnce({ ok: true, body: { pct: 50, breakdown: {} } });

    render(<FloatingReadinessWidget />);

    await waitFor(() => {
      expect(screen.getByText('Brain 50%')).toBeInTheDocument();
    });

    const link = screen.getByRole('link', { name: /Brain readiness 50%/i });
    expect(link).toHaveAttribute('href', '/brain');
  });

  test('hidden on /login (PUBLIC_PATHS)', () => {
    mockedUsePathname.mockReturnValue('/login');
    mockFetchOnce({ ok: true, body: { pct: 50, breakdown: {} } });

    const { container } = render(<FloatingReadinessWidget />);

    expect(container.firstChild).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('hidden on /p/<slug> (PUBLIC_PREFIXES)', () => {
    mockedUsePathname.mockReturnValue('/p/some-proposal-slug');
    mockFetchOnce({ ok: true, body: { pct: 50, breakdown: {} } });

    const { container } = render(<FloatingReadinessWidget />);

    expect(container.firstChild).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('hidden on /blog/foo (PUBLIC_PREFIXES)', () => {
    mockedUsePathname.mockReturnValue('/blog/some-post');
    mockFetchOnce({ ok: true, body: { pct: 0, breakdown: {} } });

    const { container } = render(<FloatingReadinessWidget />);

    expect(container.firstChild).toBeNull();
  });

  test('renders nothing while fetch is pending (no skeleton flicker)', () => {
    mockedUsePathname.mockReturnValue('/dashboard');
    globalThis.fetch = vi.fn(() => new Promise(() => {})) as unknown as typeof fetch;

    const { container } = render(<FloatingReadinessWidget />);

    expect(container.firstChild).toBeNull();
  });

  test('renders nothing on fetch error (silent decorative widget)', async () => {
    mockedUsePathname.mockReturnValue('/dashboard');
    globalThis.fetch = vi.fn(async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;

    const { container } = render(<FloatingReadinessWidget />);

    // wait a tick for the rejected promise to flush
    await new Promise((r) => setTimeout(r, 0));

    expect(container.firstChild).toBeNull();
  });

  test('renders nothing on non-OK response (e.g., 401 from middleware)', async () => {
    mockedUsePathname.mockReturnValue('/dashboard');
    mockFetchOnce({ ok: false, body: { error: 'Unauthorized' } });

    const { container } = render(<FloatingReadinessWidget />);

    await new Promise((r) => setTimeout(r, 0));

    expect(container.firstChild).toBeNull();
  });
});
