/**
 * Hook Tests: useAutoSave
 *
 * Tests the debounced auto-save hook with fake timers.
 * Mocks global.fetch to verify PUT/POST calls.
 */

import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAutoSave } from '@/lib/hooks/useAutoSave';

// ── Mock fetch ────────────────────────────────────────────────────────
const mockFetch = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  mockFetch.mockReset();
  mockFetch.mockResolvedValue({ ok: true });
  global.fetch = mockFetch;
});

afterEach(() => {
  vi.useRealTimers();
});

// ── Tests ─────────────────────────────────────────────────────────────
describe('useAutoSave', () => {
  test('triggers save after debounce delay', async () => {
    const { rerender } = renderHook(
      ({ data }) =>
        useAutoSave({
          id: 'prop-1',
          data,
          endpoint: '/api/proposals',
          delay: 5000,
        }),
      { initialProps: { data: { title: 'Initial' } } }
    );

    // Change data to trigger debounce
    rerender({ data: { title: 'Updated' } });

    // Not saved yet — debounce hasn't fired
    expect(mockFetch).not.toHaveBeenCalled();

    // Advance past debounce
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/proposals/prop-1',
      expect.objectContaining({ method: 'PUT' })
    );
  });

  test('skips save when data unchanged', async () => {
    const sameData = { title: 'Same' };
    const { rerender } = renderHook(
      ({ data }) =>
        useAutoSave({
          id: 'prop-1',
          data,
          endpoint: '/api/proposals',
          delay: 5000,
        }),
      { initialProps: { data: sameData } }
    );

    // Rerender with same data (different object ref but same content)
    rerender({ data: { title: 'Same' } });

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    // Should NOT save because data is the same as initial snapshot
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('saveNow() bypasses debounce', async () => {
    const { result, rerender } = renderHook(
      ({ data }) =>
        useAutoSave({
          id: 'prop-1',
          data,
          endpoint: '/api/proposals',
          delay: 5000,
        }),
      { initialProps: { data: { title: 'Initial' } } }
    );

    // Change data first so there's something to save
    rerender({ data: { title: 'Changed' } });

    // Call saveNow immediately (no timer advance)
    await act(async () => {
      await result.current.saveNow();
    });

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/proposals/prop-1',
      expect.objectContaining({ method: 'PUT' })
    );
  });

  test('status transitions: saving → saved on success', async () => {
    const { result, rerender } = renderHook(
      ({ data }) =>
        useAutoSave({
          id: 'prop-1',
          data,
          endpoint: '/api/proposals',
          delay: 5000,
        }),
      { initialProps: { data: { title: 'Initial' } } }
    );

    expect(result.current.status).toBe('idle');

    // Change data and trigger save
    rerender({ data: { title: 'Changed' } });

    await act(async () => {
      await result.current.saveNow();
    });

    expect(result.current.status).toBe('saved');
  });

  test('status: error on save failure', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 500 });

    const { result, rerender } = renderHook(
      ({ data }) =>
        useAutoSave({
          id: 'prop-1',
          data,
          endpoint: '/api/proposals',
          delay: 5000,
        }),
      { initialProps: { data: { title: 'Initial' } } }
    );

    rerender({ data: { title: 'Changed' } });

    await act(async () => {
      await result.current.saveNow();
    });

    expect(result.current.status).toBe('error');
  });

  test('updates lastSavedAt on success', async () => {
    const { result, rerender } = renderHook(
      ({ data }) =>
        useAutoSave({
          id: 'prop-1',
          data,
          endpoint: '/api/proposals',
          delay: 5000,
        }),
      { initialProps: { data: { title: 'Initial' } } }
    );

    expect(result.current.lastSavedAt).toBeNull();

    rerender({ data: { title: 'Changed' } });

    await act(async () => {
      await result.current.saveNow();
    });

    expect(result.current.lastSavedAt).toBeInstanceOf(Date);
  });

  test('creates version POST when createVersions=true', async () => {
    const { result, rerender } = renderHook(
      ({ data }) =>
        useAutoSave({
          id: 'prop-1',
          data,
          endpoint: '/api/proposals',
          delay: 5000,
          createVersions: true,
        }),
      { initialProps: { data: { title: 'Initial' } } }
    );

    rerender({ data: { title: 'Changed' } });

    await act(async () => {
      await result.current.saveNow();
    });

    // First call: PUT to save, second call: POST to create version
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch).toHaveBeenNthCalledWith(1,
      '/api/proposals/prop-1',
      expect.objectContaining({ method: 'PUT' })
    );
    expect(mockFetch).toHaveBeenNthCalledWith(2,
      '/api/proposals/prop-1/versions',
      expect.objectContaining({ method: 'POST' })
    );
  });
});
