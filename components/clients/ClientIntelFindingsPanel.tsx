'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD,
  BLOCKING_CONFIDENCE_THRESHOLD,
} from '@/lib/intel/confidence';
import type { ClientIntelCategory, ConfidenceLabel } from '@/lib/intel/types';

interface Props {
  runId: string;
  onComplete?: () => void;
}

interface Finding {
  id: string;
  category: ClientIntelCategory;
  finding: string;
  evidence: string | null;
  confidence: number | null;
  is_inferred: boolean;
  approved_at: string | null;
  approved_by: string | null;
  rejected_at: string | null;
  created_at: string;
}

interface Run {
  id: string;
  status:
    | 'pending'
    | 'collecting'
    | 'extracting'
    | 'applying_pack'
    | 'scoring'
    | 'awaiting_review'
    | 'writing_memory'
    | 'complete'
    | 'failed';
  approved_at: string | null;
}

interface Source {
  id: string;
  source_type: string;
  source_url: string | null;
  source_title: string | null;
  trust_level: string | null;
  fetched_at: string | null;
}

interface RunResponse {
  run: Run;
  sources: Source[];
  findings: Finding[];
}

const SOURCE_TYPE_LABEL: Record<string, string> = {
  website: 'Website',
  meeting_notes: 'Your meeting notes',
  prospect_research: 'Prospect research',
  uploaded_doc: 'Uploaded document',
  crm: 'CRM',
  past_proposal: 'Past proposal',
  linkedin: 'LinkedIn',
  google_business: 'Google Business profile',
  manual_entry: 'Manual entry',
};

function dominantSourceLabel(sources: Source[]): string | null {
  if (sources.length === 0) return null;
  const counts = new Map<string, number>();
  for (const s of sources) {
    counts.set(s.source_type, (counts.get(s.source_type) ?? 0) + 1);
  }
  let topType: string | null = null;
  let topCount = 0;
  for (const [type, count] of counts) {
    if (count > topCount) {
      topType = type;
      topCount = count;
    }
  }
  if (!topType) return null;
  return SOURCE_TYPE_LABEL[topType] ?? topType;
}

const TERMINAL_STATUSES: ReadonlySet<Run['status']> = new Set(['complete', 'failed']);
const POLL_INTERVAL_MS = 500;

const CATEGORY_ORDER: ClientIntelCategory[] = [
  'company_profile',
  'pain_signal',
  'voice',
  'buying_context',
  'opportunity_fit',
  'risk',
  'missing_info',
];

const CATEGORY_LABEL: Record<ClientIntelCategory, string> = {
  company_profile: 'Company profile',
  pain_signal: 'Pain signals',
  voice: 'Voice & tone',
  buying_context: 'Buying context',
  opportunity_fit: 'Opportunity fit',
  risk: 'Risks',
  missing_info: 'Missing info',
};

function confidenceLabel(score: number | null): ConfidenceLabel | null {
  if (score == null) return null;
  if (score < BLOCKING_CONFIDENCE_THRESHOLD) return 'low';
  if (score < APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD) return 'medium';
  return 'high';
}

const CONFIDENCE_PILL: Record<ConfidenceLabel, string> = {
  low: 'bg-red-50 text-red-700 border-red-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  high: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function ClientIntelFindingsPanel({ runId, onComplete }: Props) {
  const [run, setRun] = useState<Run | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingFindingIds, setPendingFindingIds] = useState<Set<string>>(new Set());
  const [approvingAll, setApprovingAll] = useState(false);
  const completeFiredRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const fetchRun = useCallback(
    async (signal?: AbortSignal): Promise<Run | null> => {
      const res = await fetch(`/api/client-intel/runs/${runId}`, { signal });
      if (!res.ok) {
        const err = new Error(
          res.status === 404 ? 'This run is no longer available.' : `HTTP ${res.status}`,
        ) as Error & { permanent?: boolean };
        // 4xx responses won't recover from retries — flag so the poller can stop.
        if (res.status >= 400 && res.status < 500) err.permanent = true;
        throw err;
      }
      const body = (await res.json()) as RunResponse;
      setRun(body.run);
      setSources(body.sources ?? []);
      setFindings(body.findings);
      return body.run;
    },
    [runId],
  );

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    completeFiredRef.current = false;

    const tick = async () => {
      try {
        const fresh = await fetchRun(controller.signal);
        if (cancelled) return;
        setLoading(false);
        setError(null);

        if (fresh && fresh.status === 'complete' && !completeFiredRef.current) {
          completeFiredRef.current = true;
          onCompleteRef.current?.();
        }

        if (fresh && !TERMINAL_STATUSES.has(fresh.status)) {
          timeoutId = setTimeout(tick, POLL_INTERVAL_MS);
        }
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Failed to load run');
        setLoading(false);
        const permanent =
          err instanceof Error && (err as Error & { permanent?: boolean }).permanent === true;
        // Only retry transient failures (network blip, 5xx). 4xx won't recover.
        if (!permanent) {
          timeoutId = setTimeout(tick, POLL_INTERVAL_MS);
        }
      }
    };

    void tick();

    return () => {
      cancelled = true;
      controller.abort();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [fetchRun]);

  const grouped = useMemo(() => {
    const map = new Map<ClientIntelCategory, Finding[]>();
    for (const cat of CATEGORY_ORDER) map.set(cat, []);
    for (const f of findings) {
      const arr = map.get(f.category);
      if (arr) arr.push(f);
    }
    return map;
  }, [findings]);

  const pendingCount = useMemo(
    () => findings.filter((f) => !f.approved_at && !f.rejected_at).length,
    [findings],
  );

  const sourceLabel = useMemo(() => dominantSourceLabel(sources), [sources]);

  const decideFinding = useCallback(
    async (finding: Finding, decision: 'approve' | 'reject') => {
      if (pendingFindingIds.has(finding.id)) return;
      setPendingFindingIds((prev) => new Set(prev).add(finding.id));

      const nowIso = new Date().toISOString();
      const previous = finding;
      const optimistic: Finding =
        decision === 'approve'
          ? { ...finding, approved_at: nowIso, rejected_at: null }
          : { ...finding, rejected_at: nowIso, approved_at: null, approved_by: null };

      setFindings((rows) => rows.map((r) => (r.id === finding.id ? optimistic : r)));

      try {
        const res = await fetch(`/api/client-intel/findings/${finding.id}/${decision}`, {
          method: 'POST',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        setFindings((rows) => rows.map((r) => (r.id === finding.id ? previous : r)));
        alert(
          err instanceof Error
            ? `Could not ${decision} finding: ${err.message}`
            : `Could not ${decision} finding.`,
        );
      } finally {
        setPendingFindingIds((prev) => {
          const next = new Set(prev);
          next.delete(finding.id);
          return next;
        });
      }
    },
    [pendingFindingIds],
  );

  const approveAll = useCallback(async () => {
    if (approvingAll) return;
    setApprovingAll(true);
    try {
      const res = await fetch(`/api/client-intel/runs/${runId}/approve`, { method: 'POST' });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      // Pipeline now runs write_memory; the polling loop will refresh state and
      // fire onComplete when status flips to "complete".
      await fetchRun();
    } catch (err) {
      alert(err instanceof Error ? `Approve all failed: ${err.message}` : 'Approve all failed.');
    } finally {
      setApprovingAll(false);
    }
  }, [approvingAll, fetchRun, runId]);

  if (loading) {
    return (
      <section className="bg-white border border-gray-200 rounded-lg p-5">
        <div className="flex items-center gap-2 text-gray-500 text-sm">
          <Loader2 size={14} className="animate-spin" /> Loading research findings…
        </div>
      </section>
    );
  }

  if (error && !run) {
    return (
      <section className="bg-white border border-gray-200 rounded-lg p-5">
        <div className="flex items-center gap-2 text-amber-700 text-sm">
          <AlertCircle size={14} /> Could not load findings ({error}).
        </div>
      </section>
    );
  }

  if (!run) return null;

  const showApproveAll = run.status === 'awaiting_review' && pendingCount > 0;
  const emptyAwaiting = run.status === 'awaiting_review' && findings.length === 0;

  return (
    <section
      className="bg-white border border-gray-200 rounded-lg"
      data-testid="client-intel-findings-panel"
    >
      <header className="flex items-center gap-2 px-5 py-3 border-b border-gray-200">
        <div className="w-7 h-7 rounded-md bg-[var(--gold)]/15 flex items-center justify-center">
          <Sparkles size={14} className="text-[var(--gold-dark)]" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-[var(--navy)]">Research findings</h3>
          <p className="text-[11px] text-gray-600">
            Review what Boots found before it lands in long-term memory.
          </p>
        </div>
      </header>

      <div className="px-5 py-4 space-y-5">
        {emptyAwaiting && (
          <p className="text-sm text-gray-600">
            Boots found nothing actionable. You can approve to close this run.
          </p>
        )}

        {CATEGORY_ORDER.map((cat) => {
          const rows = grouped.get(cat) ?? [];
          if (rows.length === 0) return null;
          return (
            <div key={cat} data-testid={`findings-group-${cat}`}>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                {CATEGORY_LABEL[cat]} ({rows.length})
              </h4>
              <ul className="space-y-2">
                {rows.map((f) => (
                  <FindingCard
                    key={f.id}
                    finding={f}
                    isPending={pendingFindingIds.has(f.id)}
                    canDecide={run.status === 'awaiting_review'}
                    onDecide={decideFinding}
                    sourceLabel={sourceLabel}
                  />
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {showApproveAll && (
        <footer className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-200 bg-gray-50 rounded-b-lg">
          <button
            type="button"
            onClick={approveAll}
            disabled={approvingAll}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-md hover:bg-[var(--gold-dark)] disabled:opacity-50"
            data-testid="approve-all-remaining"
          >
            {approvingAll ? <Loader2 size={14} className="animate-spin" /> : null}
            Approve all remaining ({pendingCount})
          </button>
        </footer>
      )}
    </section>
  );
}

function FindingCard({
  finding,
  isPending,
  canDecide,
  onDecide,
  sourceLabel,
}: {
  finding: Finding;
  isPending: boolean;
  canDecide: boolean;
  onDecide: (finding: Finding, decision: 'approve' | 'reject') => void;
  sourceLabel: string | null;
}) {
  const label = confidenceLabel(finding.confidence);
  const decided = finding.approved_at != null || finding.rejected_at != null;
  const approved = finding.approved_at != null;
  const rejected = finding.rejected_at != null;

  return (
    <li
      className={`px-3 py-2.5 rounded-md border ${
        rejected
          ? 'bg-red-50/40 border-red-100'
          : approved
            ? 'bg-emerald-50/40 border-emerald-100'
            : 'bg-white border-gray-200'
      }`}
      data-testid="finding-card"
      data-finding-id={finding.id}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm text-gray-900 leading-snug">{finding.finding}</p>
          {finding.evidence && (
            <p className="text-[12px] text-gray-500 leading-snug mt-1">{finding.evidence}</p>
          )}
          {sourceLabel && (
            <p
              className="text-[11px] text-gray-600 leading-snug mt-1"
              data-testid="finding-source"
            >
              Sourced from: {sourceLabel}
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            {label && (
              <span
                className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold border ${CONFIDENCE_PILL[label]}`}
              >
                {label} confidence
              </span>
            )}
            {finding.is_inferred && (
              <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-gray-50 text-gray-600 border-gray-200">
                inferred
              </span>
            )}
            {approved && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200">
                <CheckCircle2 size={10} /> approved
              </span>
            )}
            {rejected && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-red-50 text-red-700 border-red-200">
                <XCircle size={10} /> rejected
              </span>
            )}
          </div>
        </div>
        {!decided && canDecide && (
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => onDecide(finding, 'approve')}
              disabled={isPending}
              aria-label="Approve finding"
              className="px-3 py-1 rounded-full text-[12px] font-semibold text-black bg-emerald-400 hover:bg-emerald-500 border border-emerald-600 disabled:opacity-50"
              data-testid="approve-finding"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => onDecide(finding, 'reject')}
              disabled={isPending}
              aria-label="Reject finding"
              className="px-3 py-1 rounded-full text-[12px] font-semibold text-black bg-red-400 hover:bg-red-500 border border-red-600 disabled:opacity-50"
              data-testid="reject-finding"
            >
              Reject
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
