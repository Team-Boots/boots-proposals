'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Archive,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Plus,
  Search,
  Send,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import { StagePill } from '@/components/lifecycle/StagePill';
import {
  STAGE_META,
  type LifecycleStage,
} from '@/components/lifecycle/types';
import {
  resolveAttentionBucket,
  resolveLifecycleStage,
  type AttentionBucket,
  type ResolvedLifecycle,
} from '@/lib/proposal-lifecycle';
import type {
  ProposalDealOutcome,
  ProposalRawStatus,
} from '@/lib/proposal-status';

interface ProposalSummary {
  id: string;
  slug: string | null;
  status: ProposalRawStatus;
  project_name: string;
  client_name: string;
  subtitle: string;
  date: string;
  updated_at: string;
  deal_outcome: ProposalDealOutcome;
  generated_by_brain: boolean | null;
  signed_at: string | null;
}

interface LostEntry {
  proposal: ProposalSummary;
  lastStage: LifecycleStage;
}

interface BucketedProposals {
  attention: ProposalSummary[];
  inflight: ProposalSummary[];
  won: ProposalSummary[];
  lost: LostEntry[];
  archived: ProposalSummary[];
  totals: { active: number; engaged: number; signed: number; lost: number };
}

function bucketProposals(
  proposals: ProposalSummary[],
  viewCounts: Record<string, number>,
): BucketedProposals {
  const attention: ProposalSummary[] = [];
  const inflight: ProposalSummary[] = [];
  const won: ProposalSummary[] = [];
  const lost: LostEntry[] = [];
  const archived: ProposalSummary[] = [];
  const totals = { active: 0, engaged: 0, signed: 0, lost: 0 };

  for (const p of proposals) {
    const r: ResolvedLifecycle = resolveLifecycleStage({
      status: p.status,
      deal_outcome: p.deal_outcome,
      view_count: viewCounts[p.id] ?? 0,
      signed_at: p.signed_at,
    });
    const bucket: AttentionBucket = resolveAttentionBucket(r);
    switch (bucket) {
      case 'attention':
        attention.push(p);
        totals.active += 1;
        totals.engaged += 1;
        break;
      case 'inflight':
        inflight.push(p);
        totals.active += 1;
        break;
      case 'won':
        won.push(p);
        totals.signed += 1;
        break;
      case 'lost':
        if (r.kind === 'lost') {
          lost.push({ proposal: p, lastStage: r.lastStage });
          totals.lost += 1;
        }
        break;
      case 'archived':
        archived.push(p);
        break;
    }
  }
  return { attention, inflight, won, lost, archived, totals };
}

export default function ProposalsPage() {
  const router = useRouter();
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [showLost, setShowLost] = useState(false);
  const [showWon, setShowWon] = useState(false);

  const handleSelect = useCallback(
    (id: string) => {
      router.push(`/proposals/${id}`);
    },
    [router],
  );

  const fetchProposals = useCallback(async () => {
    const res = await fetch('/api/proposals');
    if (res.ok) {
      const data: ProposalSummary[] = await res.json();
      setProposals(data);
    }
    setLoading(false);
  }, []);

  const fetchViewCounts = useCallback(async () => {
    const res = await fetch('/api/views?type=proposal');
    if (res.ok) {
      const { views } = await res.json();
      const counts: Record<string, number> = {};
      for (const v of views || []) {
        counts[v.document_id] = (counts[v.document_id] || 0) + 1;
      }
      setViewCounts(counts);
    }
  }, []);

  useEffect(() => {
    fetchProposals();
    fetchViewCounts();
  }, [fetchProposals, fetchViewCounts]);

  const filteredProposals = useMemo(() => {
    if (!search) return proposals;
    const q = search.toLowerCase();
    return proposals.filter(
      (p) =>
        p.project_name.toLowerCase().includes(q) ||
        p.client_name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q),
    );
  }, [proposals, search]);

  const buckets = useMemo(
    () => bucketProposals(filteredProposals, viewCounts),
    [filteredProposals, viewCounts],
  );

  const hasAnyProposals = proposals.length > 0;
  const matchedAny =
    buckets.totals.active +
      buckets.totals.signed +
      buckets.totals.lost +
      buckets.archived.length >
    0;

  return (
    <div className="min-h-screen bg-[var(--apple-gray)] flex flex-col">
      <PortalHeader activeTab="proposals" />

      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto">
          <div className="px-6 py-4 bg-white border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[var(--navy)]">Pipeline</h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Every proposal across the seven-stage lifecycle.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hasAnyProposals && (
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    placeholder="Search proposals..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-64 pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
                  />
                </div>
              )}
              {hasAnyProposals && (
                <button
                  onClick={() => setShowArchived((s) => !s)}
                  className={`flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border transition ${
                    showArchived
                      ? 'bg-gray-100 text-gray-900 border-gray-300'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                  aria-pressed={showArchived}
                >
                  <Archive size={12} />
                  {showArchived ? 'Hide archived' : 'Show archived'}
                </button>
              )}
              <button
                onClick={() => router.push('/proposals/new')}
                className="flex items-center gap-1 px-3 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-lg hover:bg-[var(--gold-dark)]"
              >
                <Plus size={14} /> New Proposal
              </button>
            </div>
          </div>

          {loading ? (
            <div className="text-gray-500 text-center py-16 text-sm">
              Loading pipeline...
            </div>
          ) : !hasAnyProposals ? (
            <div className="text-center py-16 px-6">
              <Sparkles size={36} className="mx-auto text-gray-300 mb-3" />
              <p className="text-gray-900 text-sm mb-3">No proposals yet</p>
              <button
                onClick={() => router.push('/proposals/new')}
                className="px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-lg hover:bg-[var(--gold-dark)]"
              >
                Create Your First Proposal
              </button>
            </div>
          ) : (
            <>
              <KpiStrip totals={buckets.totals} />

              <div className="px-6 py-4 space-y-3">
                {!matchedAny && (
                  <div className="rounded-xl bg-white border border-gray-200 px-4 py-6 text-center text-sm text-gray-500">
                    No proposals match your search.
                  </div>
                )}

                {buckets.attention.length > 0 && (
                  <AttentionGroup
                    bucket="attention"
                    proposals={buckets.attention}
                    viewCounts={viewCounts}
                    onSelect={handleSelect}
                  />
                )}

                {buckets.inflight.length > 0 && (
                  <AttentionGroup
                    bucket="inflight"
                    proposals={buckets.inflight}
                    viewCounts={viewCounts}
                    onSelect={handleSelect}
                  />
                )}

                <WonBucket
                  proposals={buckets.won}
                  expanded={showWon}
                  onToggle={() => setShowWon((s) => !s)}
                  viewCounts={viewCounts}
                  onSelect={handleSelect}
                />

                <LostBucket
                  entries={buckets.lost}
                  expanded={showLost}
                  onToggle={() => setShowLost((s) => !s)}
                  viewCounts={viewCounts}
                  onSelect={handleSelect}
                />

                {showArchived && buckets.archived.length > 0 && (
                  <ArchivedSection
                    proposals={buckets.archived}
                    viewCounts={viewCounts}
                    onSelect={handleSelect}
                  />
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

type KpiTheme = 'emerald' | 'amber' | 'purple' | 'rose';

const KPI_THEME: Record<
  KpiTheme,
  { bg: string; border: string; eyebrow: string }
> = {
  emerald: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    eyebrow: 'text-emerald-700',
  },
  amber: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    eyebrow: 'text-amber-700',
  },
  purple: {
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    eyebrow: 'text-purple-700',
  },
  rose: {
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    eyebrow: 'text-rose-700',
  },
};

function KpiStrip({ totals }: { totals: BucketedProposals['totals'] }) {
  const items: Array<{
    label: string;
    value: number;
    hint: string;
    theme: KpiTheme;
  }> = [
    { label: 'Active', value: totals.active, hint: 'In pipeline', theme: 'emerald' },
    { label: 'Engaged', value: totals.engaged, hint: 'Buyer viewed', theme: 'amber' },
    { label: 'Signed', value: totals.signed, hint: 'Won deals', theme: 'purple' },
    { label: 'Lost', value: totals.lost, hint: 'Closed-lost', theme: 'rose' },
  ];
  return (
    <div className="px-6 pt-5 pb-1">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {items.map((it) => {
          const t = KPI_THEME[it.theme];
          return (
            <div
              key={it.label}
              className={`rounded-xl border px-4 py-3 ${t.bg} ${t.border}`}
            >
              <div
                className={`text-[11px] uppercase tracking-wide font-semibold ${t.eyebrow}`}
              >
                {it.label}
              </div>
              <div className="text-2xl font-bold text-[var(--navy)] mt-1 leading-none">
                {it.value}
              </div>
              <div className="text-[11px] text-gray-600 mt-1">{it.hint}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Visual metadata for the two open attention buckets. The "won" bucket has its
// own collapsible component (WonBucket) and is not part of this map.
const ATTENTION_META: Record<
  'attention' | 'inflight',
  { label: string; meta: string; Icon: LucideIcon; eyebrow: string }
> = {
  attention: {
    label: 'Needs Your Attention',
    meta: 'Buyer engaged — your move',
    Icon: AlertCircle,
    eyebrow: 'text-amber-700',
  },
  inflight: {
    label: 'In-Flight',
    meta: 'Drafting, sent, or under review',
    Icon: Send,
    eyebrow: 'text-[var(--navy)]',
  },
};

interface AttentionGroupProps {
  bucket: 'attention' | 'inflight';
  proposals: ProposalSummary[];
  viewCounts: Record<string, number>;
  onSelect: (id: string) => void;
}

function AttentionGroup({
  bucket,
  proposals,
  viewCounts,
  onSelect,
}: AttentionGroupProps) {
  const meta = ATTENTION_META[bucket];
  const Icon = meta.Icon;
  return (
    <section className="rounded-xl bg-white border border-gray-200 overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center gap-2 min-w-0">
          <Icon
            size={14}
            className={`shrink-0 ${meta.eyebrow}`}
            aria-hidden="true"
          />
          <h2 className="text-[13px] font-bold text-[var(--navy)] uppercase tracking-wide">
            {meta.label}
          </h2>
          <span className="text-[11px] text-gray-500 truncate">{meta.meta}</span>
        </div>
        <span className="text-[11px] font-semibold text-gray-500 bg-white border border-gray-200 px-2 py-0.5 rounded-full shrink-0">
          {proposals.length}
        </span>
      </header>
      <ul className="divide-y divide-gray-100">
        {proposals.map((p) => (
          <ProposalCard
            key={p.id}
            proposal={p}
            viewCount={viewCounts[p.id] ?? 0}
            onSelect={() => onSelect(p.id)}
          />
        ))}
      </ul>
    </section>
  );
}

interface WonBucketProps {
  proposals: ProposalSummary[];
  expanded: boolean;
  onToggle: () => void;
  viewCounts: Record<string, number>;
  onSelect: (id: string) => void;
}

function WonBucket({
  proposals,
  expanded,
  onToggle,
  viewCounts,
  onSelect,
}: WonBucketProps) {
  if (proposals.length === 0) return null;
  return (
    <section className="rounded-xl bg-white border border-gray-200 overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-200 text-left hover:bg-gray-100 transition"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-2 min-w-0">
          <ChevronRight
            size={14}
            className={`text-gray-500 shrink-0 transition-transform ${
              expanded ? 'rotate-90' : ''
            }`}
            aria-hidden="true"
          />
          <CheckCircle2
            size={14}
            className="text-emerald-600 shrink-0"
            aria-hidden="true"
          />
          <h2 className="text-[13px] font-bold text-[var(--navy)] uppercase tracking-wide">
            Closed-Won
          </h2>
          <span className="text-[11px] text-gray-500 truncate">
            Signed and beyond
          </span>
        </div>
        <span className="text-[11px] font-semibold text-gray-500 bg-white border border-gray-200 px-2 py-0.5 rounded-full shrink-0">
          {proposals.length}
        </span>
      </button>
      {expanded && (
        <ul className="divide-y divide-gray-100">
          {proposals.map((p) => (
            <ProposalCard
              key={p.id}
              proposal={p}
              viewCount={viewCounts[p.id] ?? 0}
              onSelect={() => onSelect(p.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

interface LostBucketProps {
  entries: LostEntry[];
  expanded: boolean;
  onToggle: () => void;
  viewCounts: Record<string, number>;
  onSelect: (id: string) => void;
}

function LostBucket({
  entries,
  expanded,
  onToggle,
  viewCounts,
  onSelect,
}: LostBucketProps) {
  if (entries.length === 0) return null;
  return (
    <section className="rounded-xl bg-white border border-gray-200 overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-200 text-left hover:bg-gray-100 transition"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-2 min-w-0">
          <ChevronRight
            size={14}
            className={`text-gray-500 shrink-0 transition-transform ${
              expanded ? 'rotate-90' : ''
            }`}
            aria-hidden="true"
          />
          <h2 className="text-[13px] font-bold text-gray-700 uppercase tracking-wide">
            Lost
          </h2>
          <span className="text-[11px] text-gray-500 truncate">
            Closed-lost — review where they fell out
          </span>
        </div>
        <span className="text-[11px] font-semibold text-gray-500 bg-white border border-gray-200 px-2 py-0.5 rounded-full shrink-0">
          {entries.length}
        </span>
      </button>
      {expanded && (
        <ul className="divide-y divide-gray-100">
          {entries.map(({ proposal, lastStage }) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              viewCount={viewCounts[proposal.id] ?? 0}
              onSelect={() => onSelect(proposal.id)}
              variant="lost"
              lostFromStage={lastStage}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

interface ArchivedSectionProps {
  proposals: ProposalSummary[];
  viewCounts: Record<string, number>;
  onSelect: (id: string) => void;
}

function ArchivedSection({
  proposals,
  viewCounts,
  onSelect,
}: ArchivedSectionProps) {
  return (
    <section className="rounded-xl bg-white border border-gray-200 overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center gap-2 min-w-0">
          <Archive size={14} className="text-gray-500 shrink-0" aria-hidden="true" />
          <h2 className="text-[13px] font-bold text-gray-700 uppercase tracking-wide">
            Archived
          </h2>
        </div>
        <span className="text-[11px] font-semibold text-gray-500 bg-white border border-gray-200 px-2 py-0.5 rounded-full shrink-0">
          {proposals.length}
        </span>
      </header>
      <ul className="divide-y divide-gray-100">
        {proposals.map((p) => (
          <ProposalCard
            key={p.id}
            proposal={p}
            viewCount={viewCounts[p.id] ?? 0}
            onSelect={() => onSelect(p.id)}
            variant="archived"
          />
        ))}
      </ul>
    </section>
  );
}

interface ProposalCardProps {
  proposal: ProposalSummary;
  viewCount: number;
  onSelect: () => void;
  variant?: 'active' | 'lost' | 'archived';
  lostFromStage?: LifecycleStage;
}

function ProposalCard({
  proposal,
  viewCount,
  onSelect,
  variant = 'active',
  lostFromStage,
}: ProposalCardProps) {
  const showFooter =
    variant === 'lost' || variant === 'archived' || viewCount > 0;
  return (
    <li
      onClick={onSelect}
      className={`px-4 py-3 cursor-pointer transition-colors hover:bg-gray-50 border-l-2 border-transparent hover:border-gray-200 ${
        variant === 'archived' ? 'opacity-70' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3 mb-1">
        <div className="min-w-0 flex-1">
          <span className="font-semibold text-gray-900 truncate block">
            {proposal.project_name}
          </span>
          {proposal.client_name && (
            <p className="text-xs text-gray-500 truncate">{proposal.client_name}</p>
          )}
        </div>
        <span className="text-[10px] text-gray-400 shrink-0 whitespace-nowrap">
          {proposal.date}
        </span>
      </div>
      {showFooter && (
        <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
          {variant === 'lost' && lostFromStage && (
            <StagePill
              variant="lost"
              label={`Lost from ${STAGE_META[lostFromStage].label}`}
            />
          )}
          {variant === 'archived' && (
            <StagePill variant="draft" label="Archived" />
          )}
          {viewCount > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
              <BarChart3 size={10} /> {viewCount}×
            </span>
          )}
        </div>
      )}
    </li>
  );
}
