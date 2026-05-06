'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import AgentConversationFeed, { type InternalLogEntry } from '@/components/AgentConversationFeed';
import type { DealBrief } from '@/lib/upload-docs/deal-brief-schema';
import { useJobEvents } from '@/lib/jobs/useJobEvents';

interface ExtractRunStatus {
  runId: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | string;
  brief: DealBrief | null;
  error: string | null;
  errorCode: string | null;
  filesParsed: number | null;
  filesFailed: number | null;
  corpusTruncated: boolean | null;
}

interface Props {
  runId: string;
  fileCount: number;
  onCompleted: (brief: DealBrief) => void;
  onError: (message: string) => void;
  onBack: () => void;
}

const POLL_INTERVAL_MS = 3000;

export function StepExtracting({ runId, fileCount, onCompleted, onError, onBack }: Props) {
  const [longRun, setLongRun] = useState(false);
  const completedRef = useRef(false);

  // Realtime narration: rows arrive as the worker emits them via job_events.
  // The hook handles backfill on mount + Realtime subscribe + 3s poll fallback.
  const { events } = useJobEvents(runId);

  const entries: InternalLogEntry[] = useMemo(
    () =>
      events.map((e) => ({
        agent: e.agent,
        message: e.message,
        timestamp: e.created_at,
      })),
    [events],
  );

  // Soft "still working" hint after 2 minutes. The worker's MAX_JOB_DURATION_MS
  // also caps at 2 minutes, so this fires roughly when the user should expect
  // either a completion or a failure imminently.
  useEffect(() => {
    const t = setTimeout(() => setLongRun(true), 120_000);
    return () => clearTimeout(t);
  }, [runId]);

  // Poll job status. The job_events feed handles narration; this effect only
  // exists to detect terminal state and hand the brief payload back to the
  // parent. Stop on completed / failed / cancelled.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      try {
        const res = await fetch(`/api/proposals/extract-deal-brief/${runId}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error(`Status check failed (${res.status})`);
        }
        const data = (await res.json()) as ExtractRunStatus;
        if (cancelled) return;

        if (data.status === 'completed' && data.brief) {
          completedRef.current = true;
          onCompleted(data.brief);
          return;
        }
        if (data.status === 'failed' || data.status === 'cancelled') {
          completedRef.current = true;
          onError(data.error ?? 'Extraction failed.');
          return;
        }
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Status check failed';
        // Network blips are normal; keep polling unless the component unmounts.
        console.warn('[StepExtracting] poll error:', message);
        timer = setTimeout(poll, POLL_INTERVAL_MS * 2);
      }
    };

    timer = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [runId, onCompleted, onError]);

  return (
    <div className="animate-fade-in-up rounded-2xl bg-[var(--navy)] p-7 text-white">
      <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--gold)]">
        <span className="h-1.5 w-1.5 animate-pulse-gold rounded-full bg-[var(--gold)]" />
        Extracting
      </div>
      <h2 className="mb-1 mt-2 text-lg font-bold tracking-tight">Boots is reading your files</h2>
      <p className="mb-4 font-mono text-xs text-white/80">
        {fileCount} file{fileCount === 1 ? '' : 's'} · live narration
      </p>

      <div className="rounded-xl bg-white/5 p-4">
        {entries.length === 0 ? (
          <p className="text-sm text-white/85">Connecting…</p>
        ) : (
          <AgentConversationFeed entries={entries} isActive={!completedRef.current} surface="dark" />
        )}
      </div>

      {longRun && !completedRef.current && (
        <p className="mt-4 text-xs text-white/85">
          Still working — this can take a minute on long transcripts. You can leave this tab and
          come back; the run keeps going in the background.
        </p>
      )}

      <div className="mt-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80 transition-colors hover:text-white"
        >
          <ArrowLeft size={12} aria-hidden="true" /> Cancel and re-upload
        </button>
      </div>
    </div>
  );
}
