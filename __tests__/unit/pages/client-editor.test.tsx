/**
 * Page Tests: /clients/[id] (Client Editor)
 *
 * Tests the client form: service category optional, +Add Service button.
 * Mocks global.fetch for /api/services and /api/clients.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// Mock next/navigation
const mockRouterPush = vi.fn();
const mockRouterReplace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockRouterPush, replace: mockRouterReplace }),
  useParams: () => ({ id: 'new' }),
  useSearchParams: () => new URLSearchParams(),
}));

const mockFetch = vi.fn();

import ClientEditorPage from '@/app/clients/[id]/page';

describe('Client Editor — New Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    // Default: empty services list, successful client save
    mockFetch.mockImplementation((url: string, opts?: RequestInit) => {
      if (url === '/api/services') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url === '/api/clients' && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'c-new' }) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });
    global.fetch = mockFetch;
  });

  test('client can be saved without selecting a service category', async () => {
    render(<ClientEditorPage />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Client or business name')).toBeInTheDocument();
    });

    // Fill only name, leave service_category empty
    fireEvent.change(screen.getByPlaceholderText('Client or business name'), {
      target: { value: 'Test Client' },
    });

    // Click save
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/clients', expect.objectContaining({
        method: 'POST',
      }));
    });

    // Verify the posted body has service_category as empty string
    const postCall = (mockFetch.mock.calls as [string, RequestInit?][]).find(
      (c) => c[0] === '/api/clients' && c[1]?.method === 'POST'
    );
    const body = JSON.parse((postCall![1] as RequestInit).body as string);
    expect(body.service_category).toBe('');
  });

  test('service select label says "Service Category (optional)"', async () => {
    render(<ClientEditorPage />);

    await waitFor(() => {
      expect(screen.getByText(/Service Category/)).toBeInTheDocument();
    });

    // Scoped to the Service Category label (Company also has an "(optional)" qualifier).
    const label = screen.getByText(/Service Category/).closest('label');
    expect(label).toHaveTextContent(/optional/i);
  });

  test('+Add Service button is visible next to service dropdown', async () => {
    render(<ClientEditorPage />);

    await waitFor(() => {
      expect(screen.getByText(/Service Category/)).toBeInTheDocument();
    });

    expect(screen.getByTestId('add-service-btn')).toBeInTheDocument();
  });
});
