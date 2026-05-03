'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Brain,
  Globe,
  History,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ClientIntelligencePayload,
  IntelligenceResponse,
  ProspectIntelligencePayload,
} from '@/app/api/clients/[id]/intelligence/route';
import type {
  ClientMemoryResponse,
  ClientMemoryRow,
} from '@/app/api/clients/[id]/memory/route';
import type {
  LatestIntelRunPayload,
  LatestIntelRunResponse,
} from '@/app/api/clients/[id]/latest-intel-run/route';

interface Props {
  clientId: string;
  clientWebsite?: string | null;
  onLatestRunChange?: (run: LatestIntelRunPayload | null) => void;
}

type RunStatus = LatestIntelRunPayload['status'];

const TERMINAL_STATUSES: ReadonlySet<string> = new Set(['complete', 'failed']);
const POLL_INTERVAL_MS = 500;
const MAX_POLL_DURATION_MS = 5 * 60 * 1000;
const NON_CANCELLABLE_STATUSES: ReadonlySet<string> = new Set([
  'complete',
  'failed',
  'awaiting_review',
]);

const STAGE_LABEL: Record<string, string> = {
  pending: 'Queued…',
  collecting: 'Step 1 of 4: Gathering notes & website',
  extracting: 'Step 2 of 4: Reading sources with Claude',
  applying_pack: 'Step 3 of 4: Matching industry pack',
  scoring: 'Step 4 of 4: Scoring confidence',
  writing_memory: 'Saving to memory…',
};

const OUTCOME_STYLE: Record<string, string> = {
  WON: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  LOST: 'bg-red-50 text-red-700 border-red-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
};

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderValue(value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function ClientIntelSection({
  clientId,
  clientWebsite,
  onLatestRunChange,
}: Props) {
  const [intel, setIntel] = useState<IntelligenceResponse | null>(null);
  const [memory, setMemory] = useState<ClientMemoryRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [latestRun, setLatestRun] = useState<LatestIntelRunPayload | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const pollVersionRef = useRef(0);
  const pollStartTimeRef = useRef<number | null>(null);
  const onLatestRunChangeRef = useRef(onLatestRunChange);
  onLatestRunChangeRef.current = onLatestRunChange;

  useEffect(() => {
    onLatestRunChangeRef.current?.(latestRun);
  }, [latestRun]);

  const fetchIntelAndMemory = useCallback(
    async (signal?: AbortSignal) => {
      const [intelRes, memoryRes] = await Promise.all([
        fetch(`/api/clients/${clientId}/intelligence`, { signal }),
        fetch(`/api/clients/${clientId}/memory`, { signal }),
      ]);
      if (!intelRes.ok) throw new Error(`intelligence HTTP ${intelRes.status}`);
      if (!memoryRes.ok) throw new Error(`memory HTTP ${memoryRes.status}`);
      const intelBody = (await intelRes.json()) as IntelligenceResponse;
      const memoryBody = (await memoryRes.json()) as ClientMemoryResponse;
      setIntel(intelBody);
      setMemory(memoryBody.memory);
    },
    [clientId],
  );

  const fetchLatestRun = useCallback(
    async (signal?: AbortSignal): Promise<LatestIntelRunPayload | null> => {
      const res = await fetch(`/api/clients/${clientId}/latest-intel-run`, { signal });
      if (!res.ok) throw new Error(`latest-intel-run HTTP ${res.status}`);
      const body = (await res.json()) as LatestIntelRunResponse;
      setLatestRun(body.run);
      return body.run;
    },
    [clientId],
  );

  // Initial load: intel + memory + latest run.
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    Promise.all([fetchIntelAndMemory(controller.signal), fetchLatestRun(controller.signal)])
      .catch((err: unknown) => {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Failed to load');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [fetchIntelAndMemory, fetchLatestRun]);

  // Poll the latest run while it is in a non-terminal state. The pollVersion
  // ref lets refresh handlers force a new poll cycle after they create a run.
  // Auto-stops after MAX_POLL_DURATION_MS so a stuck run doesn't spin the UI
  // forever — the user gets an inline notice and can Cancel or Refresh.
  useEffect(() => {
    const status = latestRun?.status;
    if (!status || TERMINAL_STATUSES.has(status)) return;

    let cancelled = false;
    const controller = new AbortController();
    pollVersionRef.current += 1;
    const myVersion = pollVersionRef.current;
    pollStartTimeRef.current = Date.now();
    setPollTimedOut(false);

    const tick = async () => {
      if (
        pollStartTimeRef.current != null &&
        Date.now() - pollStartTimeRef.current > MAX_POLL_DURATION_MS
      ) {
        if (!cancelled && pollVersionRef.current === myVersion) {
          setPollTimedOut(true);
        }
        return;
      }
      try {
        const fresh = await fetchLatestRun(controller.signal);
        if (cancelled || pollVersionRef.current !== myVersion) return;
        if (fresh && TERMINAL_STATUSES.has(fresh.status)) {
          // Pull in any newly-written memory rows.
          await fetchIntelAndMemory(controller.signal);
          return;
        }
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
      }
      if (!cancelled && pollVersionRef.current === myVersion) {
        setTimeout(tick, POLL_INTERVAL_MS);
      }
    };

    const t = setTimeout(tick, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(t);
    };
  }, [latestRun?.status, fetchLatestRun, fetchIntelAndMemory]);

  const handleCancel = useCallback(async () => {
    if (!latestRun || cancelling) return;
    if (NON_CANCELLABLE_STATUSES.has(latestRun.status)) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/client-intel/runs/${latestRun.id}/cancel`, {
        method: 'POST',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      await fetchLatestRun();
    } catch (err) {
      alert(err instanceof Error ? `Could not cancel run: ${err.message}` : 'Could not cancel run.');
    } finally {
      setCancelling(false);
    }
  }, [cancelling, fetchLatestRun, latestRun]);

  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    const wantsWebsite = clientWebsite
      ? confirm(`Boots will fetch ${clientWebsite} again to refresh the research. Approve?`)
      : false;
    const sourcesRequested: string[] = ['meeting_notes', 'prospect_research'];
    if (wantsWebsite) sourcesRequested.push('website');

    setRefreshing(true);
    try {
      const res = await fetch('/api/client-intel/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          sourcesRequested,
          websiteScanApproved: wantsWebsite,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      await fetchLatestRun();
    } catch (err) {
      alert(err instanceof Error ? `Could not start research: ${err.message}` : 'Could not start research.');
    } finally {
      setRefreshing(false);
    }
  }, [clientId, clientWebsite, fetchLatestRun, refreshing]);

  const hasAnyResearch =
    (memory?.length ?? 0) > 0 ||
    intel?.client_intelligence != null ||
    intel?.prospect_intelligence != null ||
    latestRun != null;
  const isFirstResearch = !hasAnyResearch;

  return (
    <section
      className="bg-white border border-gray-200 rounded-lg"
      data-testid="client-intel-section"
    >
      <header className="flex items-center gap-2 px-5 py-3 border-b border-gray-200">
        <div className="w-7 h-7 rounded-md bg-[var(--gold)]/15 flex items-center justify-center">
          <Brain size={14} className="text-[var(--gold-dark)]" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-[var(--navy)]">
            What Boots Knows About This Client
          </h3>
          <p className="text-[11px] text-gray-600">
            Sourced from research runs and approved findings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {latestRun && <RunStateChip status={latestRun.status} />}
          {latestRun && !NON_CANCELLABLE_STATUSES.has(latestRun.status) && (
            <button
              type="button"
              onClick={handleCancel}
              disabled={cancelling}
              className="flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-50"
              data-testid="cancel-research"
            >
              {cancelling ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <X size={12} />
              )}
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || (latestRun != null && !TERMINAL_STATUSES.has(latestRun.status))}
            className={
              isFirstResearch
                ? 'flex items-center gap-1 px-2.5 py-1 text-[12px] font-semibold text-white bg-emerald-600 border border-emerald-600 rounded-md hover:bg-emerald-700 disabled:opacity-50'
                : 'flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium text-gray-700 bg-white border border-gray-200 rounded-md hover:bg-gray-50 disabled:opacity-50'
            }
            data-testid="refresh-research"
          >
            {refreshing ? (
              <Loader2 size={12} className="animate-spin" />
            ) : isFirstResearch ? (
              <Sparkles size={12} />
            ) : (
              <RefreshCw size={12} />
            )}
            {isFirstResearch ? 'Research' : 'Refresh'}
          </button>
        </div>
      </header>
      {pollTimedOut &&
        latestRun &&
        !TERMINAL_STATUSES.has(latestRun.status) && (
          <div
            className="px-5 py-2 border-b border-amber-100 bg-amber-50 text-[12px] text-amber-800"
            data-testid="poll-timeout-notice"
          >
            This run is taking longer than expected — try Refresh or Cancel.
          </div>
        )}

      <div className="px-5 py-4">
        {loading ? (
          <div className="flex items-center gap-2 text-gray-500 text-sm py-4">
            <Loader2 size={14} className="animate-spin" />
            Loading intelligence…
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 text-amber-700 text-sm py-2">
            <AlertCircle size={14} />
            Could not load intelligence ({error}).
          </div>
        ) : (
          <IntelBody intel={intel} memory={memory ?? []} hasLatestRun={latestRun != null} />
        )}
      </div>
    </section>
  );
}

function RunStateChip({ status }: { status: RunStatus }) {
  if (status === 'complete') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200"
        data-testid="run-state-chip"
        data-status={status}
      >
        Up to date
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-red-50 text-red-700 border-red-200"
        data-testid="run-state-chip"
        data-status={status}
      >
        Research failed
      </span>
    );
  }
  if (status === 'awaiting_review') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-amber-50 text-amber-700 border-amber-200"
        data-testid="run-state-chip"
        data-status={status}
      >
        Review findings
      </span>
    );
  }
  const label = STAGE_LABEL[status] ?? 'Researching…';
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-amber-50 text-amber-700 border-amber-200"
      data-testid="run-state-chip"
      data-status={status}
    >
      <Loader2 size={10} className="animate-spin" />
      {label}
    </span>
  );
}

function IntelBody({
  intel,
  memory,
  hasLatestRun,
}: {
  intel: IntelligenceResponse | null;
  memory: ClientMemoryRow[];
  hasLatestRun: boolean;
}) {
  const clientIntel = intel?.client_intelligence ?? null;
  const prospect = intel?.prospect_intelligence ?? null;
  const hasMemory = memory.length > 0;

  if (!hasMemory && !clientIntel && !prospect) {
    if (hasLatestRun) {
      return (
        <p className="text-sm text-gray-600 py-2">
          Research is in progress — review findings below before they land in long-term memory.
        </p>
      );
    }
    return (
      <div className="text-center py-6">
        <p className="text-sm text-gray-700 mb-1">
          Boots hasn&apos;t researched this client yet.
        </p>
        <p className="text-[12px] text-gray-500">
          Click <span className="font-medium">Research</span> to start a research run. Once findings are approved,
          they will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {hasMemory ? (
        <MemorySection memory={memory} />
      ) : clientIntel ? (
        <PsychographicsCard intel={clientIntel} />
      ) : null}
      {clientIntel && <DealHistoryCard intel={clientIntel} />}
      {!hasMemory && !clientIntel && prospect && <ProspectCard prospect={prospect} />}
      {clientIntel && (
        <p className="text-[11px] text-gray-500">
          Intelligence last updated {formatDate(clientIntel.updated_at) ?? 'unknown'}.
        </p>
      )}
    </div>
  );
}

function MemorySection({ memory }: { memory: ClientMemoryRow[] }) {
  const grouped = memory.reduce<Record<string, ClientMemoryRow[]>>((acc, row) => {
    const key = row.memory_type || 'other';
    (acc[key] ??= []).push(row);
    return acc;
  }, {});

  const types = Object.keys(grouped).sort();

  return (
    <div data-testid="intel-memory">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles size={13} className="text-[var(--gold-dark)]" />
        <h4 className="text-[12px] font-semibold uppercase tracking-wider text-gray-700">
          What Boots learned
        </h4>
      </div>
      <div className="space-y-3">
        {types.map((memoryType) => (
          <div key={memoryType}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
              {humanizeKey(memoryType)}
            </p>
            <ul className="space-y-1.5">
              {grouped[memoryType].map((row) => (
                <li key={row.id} className="text-sm text-gray-900 leading-snug">
                  {row.label && (
                    <span className="text-[11px] font-medium text-gray-500 mr-1.5">
                      {row.label}:
                    </span>
                  )}
                  {renderValue(row.value)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function PsychographicsCard({ intel }: { intel: ClientIntelligencePayload }) {
  const entries = intel.psychographics ? Object.entries(intel.psychographics) : [];

  return (
    <div data-testid="intel-psychographics">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles size={13} className="text-[var(--gold-dark)]" />
        <h4 className="text-[12px] font-semibold uppercase tracking-wider text-gray-700">
          What Boots learned
        </h4>
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-gray-500">No insights captured yet.</p>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {entries.map(([key, value]) => (
            <div key={key} className="flex flex-col">
              <dt className="text-[11px] font-medium text-gray-500">{humanizeKey(key)}</dt>
              <dd className="text-gray-900 leading-snug">{renderValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

interface DealHistoryEntry {
  date?: string;
  proposal_id?: string;
  pitch_angle?: string;
  outcome?: string;
  reasoning?: string;
}

function DealHistoryCard({ intel }: { intel: ClientIntelligencePayload }) {
  const history = (intel.deal_history ?? []) as DealHistoryEntry[];

  return (
    <div data-testid="intel-deal-history">
      <div className="flex items-center gap-2 mb-2">
        <History size={13} className="text-[var(--gold-dark)]" />
        <h4 className="text-[12px] font-semibold uppercase tracking-wider text-gray-700">
          Deal history
        </h4>
      </div>
      {history.length === 0 ? (
        <p className="text-sm text-gray-500">No prior deals on file.</p>
      ) : (
        <ul className="space-y-2">
          {history.map((entry, i) => {
            const outcome = (entry.outcome ?? '').toUpperCase();
            const pillClass = OUTCOME_STYLE[outcome] || 'bg-gray-50 text-gray-700 border-gray-200';
            const dateLabel = formatDate(entry.date ?? null);
            return (
              <li
                key={`${entry.proposal_id ?? 'deal'}-${i}`}
                className="flex flex-col gap-1 px-3 py-2 bg-gray-50 rounded-md border border-gray-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-gray-900 font-medium truncate">
                    {entry.pitch_angle || 'Untitled pitch'}
                  </span>
                  {outcome && (
                    <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold border ${pillClass}`}>
                      {outcome}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-gray-600">
                  {dateLabel && <span>{dateLabel}</span>}
                  {entry.reasoning && <span className="truncate">— {entry.reasoning}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ProspectCard({ prospect }: { prospect: ProspectIntelligencePayload }) {
  const entries = prospect.profile ? Object.entries(prospect.profile) : [];
  const cached = formatDate(prospect.cached_at);

  return (
    <div data-testid="intel-prospect">
      <div className="flex items-center gap-2 mb-2">
        <Globe size={13} className="text-[var(--gold-dark)]" />
        <h4 className="text-[12px] font-semibold uppercase tracking-wider text-gray-700">
          Pre-research profile
        </h4>
      </div>
      {prospect.website_url && (
        <p className="text-[12px] text-gray-600 mb-2">
          <a
            href={prospect.website_url}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:underline"
          >
            {prospect.website_url}
          </a>
        </p>
      )}
      {entries.length === 0 ? (
        <p className="text-sm text-gray-500">Profile is empty.</p>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {entries.map(([key, value]) => (
            <div key={key} className="flex flex-col">
              <dt className="text-[11px] font-medium text-gray-500">{humanizeKey(key)}</dt>
              <dd className="text-gray-900 leading-snug">{renderValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {cached && (
        <p className="text-[11px] text-gray-500 mt-2">Cached {cached}.</p>
      )}
    </div>
  );
}
