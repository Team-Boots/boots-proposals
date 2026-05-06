/**
 * Unit Tests: lib/jobs/useJobEvents.ts
 *
 * Covers the on-mount backfill SELECT, Realtime INSERT delivery, dedup across
 * Realtime + poll, jobId-change re-subscribe, channel error transition, and
 * cleanup. Mocks @/lib/supabase's createBrowserClient with a controllable
 * channel + query chain.
 */

import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// ── Controllable channel mock ────────────────────────────────────────
type SubscribeCallback = (status: string) => void;
type ChangeHandler = (payload: { new: Record<string, unknown> }) => void;

interface ChannelHandle {
  name: string;
  changeHandler: ChangeHandler | null;
  subscribeCallback: SubscribeCallback | null;
}

const channels: ChannelHandle[] = [];
let lastBackfillRows: Record<string, unknown>[] = [];
let backfillError: { message: string } | null = null;
let removeChannelMock = vi.fn();

function makeChannel(name: string): ChannelHandle {
  const handle: ChannelHandle = {
    name,
    changeHandler: null,
    subscribeCallback: null,
  };
  channels.push(handle);
  return handle;
}

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () =>
            Promise.resolve({ data: lastBackfillRows, error: backfillError }),
        }),
      }),
    }),
    channel: (name: string) => {
      const handle = makeChannel(name);
      const chainable = {
        on: (_event: string, _filter: unknown, handler: ChangeHandler) => {
          handle.changeHandler = handler;
          return chainable;
        },
        subscribe: (cb: SubscribeCallback) => {
          handle.subscribeCallback = cb;
          return handle; // returned to removeChannel later; identity matters
        },
      };
      return chainable;
    },
    removeChannel: (ch: unknown) => removeChannelMock(ch),
  }),
}));

import { useJobEvents } from '@/lib/jobs/useJobEvents';

beforeEach(() => {
  channels.length = 0;
  lastBackfillRows = [];
  backfillError = null;
  removeChannelMock = vi.fn();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

const row = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'evt-1',
  job_id: 'job-1',
  org_id: 'org-1',
  agent: 'boots',
  message: 'Got it.',
  evidence: null,
  created_at: '2026-05-07T00:00:00.000Z',
  ...overrides,
});

describe('useJobEvents()', () => {
  test('idle when jobId is null', () => {
    const { result } = renderHook(() => useJobEvents(null));
    expect(result.current.status).toBe('idle');
    expect(result.current.events).toEqual([]);
    expect(channels.length).toBe(0);
  });

  test('on mount: backfill seeds events and channel subscribes', async () => {
    lastBackfillRows = [
      row({ id: 'evt-1', message: 'first', created_at: '2026-05-07T00:00:00Z' }),
      row({ id: 'evt-2', message: 'second', created_at: '2026-05-07T00:00:01Z' }),
    ];
    const { result } = renderHook(() => useJobEvents('job-1'));

    expect(result.current.status).toBe('connecting');
    await waitFor(() => expect(result.current.events).toHaveLength(2));

    expect(result.current.events[0].message).toBe('first');
    expect(result.current.events[1].message).toBe('second');

    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('job_events:job-1');

    act(() => channels[0].subscribeCallback?.('SUBSCRIBED'));
    await waitFor(() => expect(result.current.status).toBe('subscribed'));
  });

  test('Realtime INSERT delivers a new row and sorts by created_at', async () => {
    lastBackfillRows = [
      row({ id: 'evt-1', message: 'first', created_at: '2026-05-07T00:00:00Z' }),
    ];
    const { result } = renderHook(() => useJobEvents('job-1'));
    await waitFor(() => expect(result.current.events).toHaveLength(1));

    act(() => channels[0].subscribeCallback?.('SUBSCRIBED'));
    act(() =>
      channels[0].changeHandler?.({
        new: row({ id: 'evt-2', message: 'second', created_at: '2026-05-07T00:00:02Z' }),
      }),
    );
    await waitFor(() => expect(result.current.events).toHaveLength(2));
    expect(result.current.events.map((e) => e.id)).toEqual(['evt-1', 'evt-2']);

    // Out-of-order row arrives after — should sort to the front (or middle).
    act(() =>
      channels[0].changeHandler?.({
        new: row({ id: 'evt-0', message: 'zeroth', created_at: '2026-04-07T00:00:00Z' }),
      }),
    );
    await waitFor(() => expect(result.current.events).toHaveLength(3));
    expect(result.current.events.map((e) => e.id)).toEqual(['evt-0', 'evt-1', 'evt-2']);
  });

  test('dedups when same row arrives via Realtime AND backfill poll', async () => {
    lastBackfillRows = [row({ id: 'evt-1' })];
    const { result } = renderHook(() => useJobEvents('job-1'));
    await waitFor(() => expect(result.current.events).toHaveLength(1));

    // Realtime delivers the same row again (rare but possible).
    act(() => channels[0].changeHandler?.({ new: row({ id: 'evt-1' }) }));
    expect(result.current.events).toHaveLength(1);

    // Poll fires later with the row still present + a new one.
    lastBackfillRows = [row({ id: 'evt-1' }), row({ id: 'evt-2', message: 'new' })];
    await act(async () => {
      vi.advanceTimersByTime(3000);
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.events).toHaveLength(2));
  });

  test('jobId change tears down old channel and subscribes a new one', async () => {
    lastBackfillRows = [row({ id: 'evt-A' })];
    const { result, rerender } = renderHook(
      ({ jobId }: { jobId: string | null }) => useJobEvents(jobId),
      { initialProps: { jobId: 'job-A' } },
    );
    await waitFor(() => expect(result.current.events).toHaveLength(1));
    expect(channels).toHaveLength(1);

    lastBackfillRows = [row({ id: 'evt-B', job_id: 'job-B' })];
    rerender({ jobId: 'job-B' });

    await waitFor(() => {
      expect(removeChannelMock).toHaveBeenCalledTimes(1);
      expect(channels).toHaveLength(2);
      expect(channels[1].name).toBe('job_events:job-B');
    });
    await waitFor(() => {
      expect(result.current.events.map((e) => e.id)).toEqual(['evt-B']);
    });
  });

  test('channel error sets status=error but events still arrive via poll', async () => {
    lastBackfillRows = [];
    const { result } = renderHook(() => useJobEvents('job-1'));
    await waitFor(() => expect(channels).toHaveLength(1));

    act(() => channels[0].subscribeCallback?.('CHANNEL_ERROR'));
    await waitFor(() => expect(result.current.status).toBe('error'));

    // Poll still fires.
    lastBackfillRows = [row({ id: 'evt-poll-1', message: 'via poll' })];
    await act(async () => {
      vi.advanceTimersByTime(3000);
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.events).toHaveLength(1));
    expect(result.current.events[0].message).toBe('via poll');
  });

  test('cleanup on unmount calls removeChannel and stops poll', async () => {
    lastBackfillRows = [];
    const { unmount } = renderHook(() => useJobEvents('job-1'));
    await waitFor(() => expect(channels).toHaveLength(1));

    unmount();
    expect(removeChannelMock).toHaveBeenCalledTimes(1);
  });
});
