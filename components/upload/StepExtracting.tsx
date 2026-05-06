'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import AgentConversationFeed, { type InternalLogEntry } from '@/components/AgentConversationFeed';
import type { DealBrief } from '@/lib/upload-docs/deal-brief-schema';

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
// Hybrid narration: scripted rows timed to real job lifecycle. PR4 swaps this
// for live worker-emitted job_events. Each step's delay is approximate — the
// actual completion row fires on real status='completed', not on this timer.
const NARRATION_STEPS: { agent: string; message: string; delayMs: number }[] = [
  { agent: 'boots', message: 'Got it — files received. Spinning up the extractor.', delayMs: 0 },
  {
    agent: 'researcher_extract',
    message: 'Parsing transcripts and PDFs. Pulling out names, dates, dollar amounts, and anything that looks like scope.',
    delayMs: 4000,
  },
  {
    agent: 'strategist_extract',
    message: 'Mapping pain points to your service catalog.',
    delayMs: 14000,
  },
  {
    agent: 'reviewer_extract',
    message: "Looking for missing info before draft. I'll flag anything that isn't in your files.",
    delayMs: 24000,
  },
];

export function StepExtracting({ runId, fileCount, onCompleted, onError, onBack }: Props) {
  const [entries, setEntries] = useState<InternalLogEntry[]>([]);
  const [longRun, setLongRun] = useState(false);
  const completedRef = useRef(false);

  // Schedule the scripted narration rows. Real completion can fire before the
  // last row's delay elapses; that's fine — the completion handler stops state
  // updates immediately and the final row replaces the scripted tail.
  useEffect(() => {
    if (entries.length > 0) return;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    NARRATION_STEPS.forEach((step) => {
      const t = setTimeout(() => {
        if (completedRef.current) return;
        setEntries((prev) => [
          ...prev,
          {
            agent: step.agent,
            message:
              step.agent === 'boots'
                ? `Got it — ${fileCount} file${fileCount === 1 ? '' : 's'} received. Spinning up the extractor.`
                : step.message,
            timestamp: new Date().toISOString(),
          },
        ]);
      }, step.delayMs);
      timeouts.push(t);
    });
    const longTimer = setTimeout(() => setLongRun(true), 120_000);
    timeouts.push(longTimer);
    return () => {
      for (const t of timeouts) clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  // Poll job status. Stop on terminal state (completed / failed / cancelled).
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
          setEntries((prev) => [
            ...prev,
            {
              agent: 'boots',
              message: 'Deal Brief is ready. Take a look before I draft.',
              timestamp: new Date().toISOString(),
            },
          ]);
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
