'use client';

import { useEffect, useRef, useState } from 'react';
import { createBrowserClient } from '@/lib/supabase';

export interface JobEvent {
  id: string;
  job_id: string;
  org_id: string;
  agent: string;
  message: string;
  evidence: string | null;
  created_at: string;
}

export type JobEventsStatus = 'idle' | 'connecting' | 'subscribed' | 'error';

export interface UseJobEventsResult {
  events: JobEvent[];
  status: JobEventsStatus;
  error: Error | null;
}

const DEFAULT_POLL_MS = 3000;

// Subscribe to public.job_events for a single job_id. Mirrors the
// Realtime + parallel-poll pattern used by app/generate/run/page.tsx for
// agent_runs. RLS scopes rows to the caller's active org; the in-channel
// filter narrows to a single job_id.
//
// The on-mount SELECT is critical: Realtime does not replay history. Without
// it, refreshing Step 2 mid-extraction shows an empty feed.
export function useJobEvents(
  jobId: string | null,
  opts?: { fallbackPollMs?: number },
): UseJobEventsResult {
  const [events, setEvents] = useState<JobEvent[]>([]);
  const [status, setStatus] = useState<JobEventsStatus>('idle');
  const [error, setError] = useState<Error | null>(null);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const pollMs = opts?.fallbackPollMs ?? DEFAULT_POLL_MS;

  useEffect(() => {
    if (!jobId) {
      setEvents([]);
      setStatus('idle');
      setError(null);
      seenIdsRef.current = new Set();
      return;
    }

    // Capture the narrowed jobId so inner closures don't lose the type narrow.
    const activeJobId: string = jobId;
    let cancelled = false;
    seenIdsRef.current = new Set();
    setEvents([]);
    setError(null);
    setStatus('connecting');

    const supabase = createBrowserClient();

    function ingest(rows: JobEvent[]): void {
      if (cancelled || rows.length === 0) return;
      const fresh: JobEvent[] = [];
      for (const row of rows) {
        if (!seenIdsRef.current.has(row.id)) {
          seenIdsRef.current.add(row.id);
          fresh.push(row);
        }
      }
      if (fresh.length === 0) return;
      setEvents((prev) =>
        [...prev, ...fresh].sort((a, b) =>
          a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0,
        ),
      );
    }

    async function fetchAll(): Promise<void> {
      const { data, error: selErr } = await supabase
        .from('job_events')
        .select('*')
        .eq('job_id', activeJobId)
        .order('created_at', { ascending: true });
      if (cancelled) return;
      if (selErr) {
        setError(new Error(selErr.message));
        return;
      }
      ingest((data ?? []) as JobEvent[]);
    }

    void fetchAll();

    const channel = supabase
      .channel(`job_events:${activeJobId}`)
      .on(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        'postgres_changes' as any,
        {
          event: 'INSERT',
          schema: 'public',
          table: 'job_events',
          filter: `job_id=eq.${activeJobId}`,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          const row = payload.new as JobEvent | null;
          if (row) ingest([row]);
        },
      )
      .subscribe((channelStatus) => {
        if (cancelled) return;
        if (channelStatus === 'SUBSCRIBED') {
          setStatus('subscribed');
        } else if (channelStatus === 'CHANNEL_ERROR' || channelStatus === 'TIMED_OUT') {
          setStatus('error');
        }
      });

    const intervalId = setInterval(() => {
      void fetchAll();
    }, pollMs);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      void supabase.removeChannel(channel);
    };
  }, [jobId, pollMs]);

  return { events, status, error };
}
