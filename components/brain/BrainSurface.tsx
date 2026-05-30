'use client';

import { useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  DollarSign,
  MessageSquare,
  Shield,
  Award,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  CheckCircle2,
  type LucideIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import type { BrainCardStatus } from '@/lib/brain-readiness';

export interface BrainEntry {
  id: string;
  content_type: string;
  content_text: string;
  created_at: string;
}

type CardKey = 'service' | 'pricing' | 'voice' | 'proposal_pattern' | 'case_study';

interface CardMeta {
  key: CardKey;
  label: string;
  Icon: LucideIcon;
  emptyMsg: string;
}

const CARDS: CardMeta[] = [
  {
    key: 'service',
    label: 'Service Catalog',
    Icon: Briefcase,
    emptyMsg: 'No services added. Train Boots on what you offer.',
  },
  {
    key: 'pricing',
    label: 'Pricing Logic',
    Icon: DollarSign,
    emptyMsg: 'No pricing rules added. Add your typical rates and packages.',
  },
  {
    key: 'voice',
    label: 'Preferred Tone',
    Icon: MessageSquare,
    emptyMsg: 'No tone notes added. Tell Boots how you write.',
  },
  {
    key: 'proposal_pattern',
    label: 'Standard Terms',
    Icon: Shield,
    emptyMsg: 'No standard terms added. Add deposit rules, payment terms, and revisions.',
  },
  {
    key: 'case_study',
    label: 'Past Wins & Proof',
    Icon: Award,
    emptyMsg: 'Add case studies and client wins so Boots can reference them in proposals.',
  },
];

interface Props {
  initialEntries: BrainEntry[];
  pct: number;
  orgId: string;
  initialReviewed?: Record<string, true>;
}

function statusForSection(count: number, reviewed: boolean): BrainCardStatus {
  if (count <= 0) return 'missing';
  if (reviewed) return 'ready';
  return 'review';
}

export default function BrainSurface({
  initialEntries,
  pct: initialPct,
  initialReviewed,
}: Props) {
  const [entries, setEntries] = useState<BrainEntry[]>(initialEntries);
  const [pct, setPct] = useState(initialPct);
  const [reviewed, setReviewed] = useState<Record<string, true>>(initialReviewed ?? {});

  const markReviewed = useCallback(async (contentType: CardKey) => {
    // Optimistic — flip immediately, then POST. Upsert is idempotent server-side
    // so we can fire even if already reviewed; cheaper than reading state in a way
    // that races with React's batched updaters.
    setReviewed((prev) => (prev[contentType] ? prev : { ...prev, [contentType]: true as const }));

    const res = await fetch('/api/brain/section-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content_type: contentType }),
    });
    if (!res.ok) {
      setReviewed((prev) => {
        const next = { ...prev };
        delete next[contentType];
        return next;
      });
      const body = await res.json().catch(() => ({}));
      toast.error(body.error || 'Could not save review state');
    }
  }, []);

  const clearReviewed = useCallback(async (contentType: CardKey) => {
    setReviewed((prev) => {
      if (!prev[contentType]) return prev;
      const next = { ...prev };
      delete next[contentType];
      return next;
    });
    // DELETE is a no-op when the row doesn't exist; safe to fire unconditionally.
    await fetch(`/api/brain/section-review?content_type=${encodeURIComponent(contentType)}`, {
      method: 'DELETE',
    }).catch(() => undefined);
  }, []);

  const grouped = useMemo(() => {
    const map: Record<string, BrainEntry[]> = {};
    for (const card of CARDS) map[card.key] = [];
    for (const e of entries) {
      if (e.content_type in map) map[e.content_type].push(e);
    }
    return map;
  }, [entries]);

  const recomputePct = useCallback((next: BrainEntry[]) => {
    const types = new Set(next.map((e) => e.content_type));
    // Score still uses /6 — company_profile is auto-managed by the brain pipeline
    // and not surfaced as a card here, but it counts toward the score when present.
    const present = ['service', 'pricing', 'voice', 'case_study', 'proposal_pattern', 'company_profile']
      .filter((t) => types.has(t)).length;
    return Math.round((present / 6) * 100);
  }, []);

  const handleAdd = useCallback(async (contentType: CardKey, text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 10) {
      toast.error('Add at least 10 characters');
      return false;
    }
    const res = await fetch('/api/settings/brain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content_type: contentType, content_text: trimmed }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error || 'Could not add memory');
      return false;
    }
    const { entry } = (await res.json()) as { entry: BrainEntry };
    setEntries((prev) => {
      const next = [...prev, entry];
      setPct(recomputePct(next));
      return next;
    });
    toast.success('Saved to Boots Brain');
    return true;
  }, [recomputePct]);

  const handleForgetAll = useCallback(async (contentType: CardKey) => {
    const ids = grouped[contentType].map((e) => e.id);
    if (ids.length === 0) return;
    const ok = window.confirm(
      `Remove all ${ids.length} ${ids.length === 1 ? 'item' : 'items'} from this section? This cannot be undone.`,
    );
    if (!ok) return;
    const results = await Promise.all(
      ids.map((id) => fetch(`/api/settings/brain/${id}`, { method: 'DELETE' })),
    );
    const failed = results.filter((r) => !r.ok).length;
    if (failed > 0) toast.error(`${failed} item${failed === 1 ? '' : 's'} could not be removed`);
    setEntries((prev) => {
      const next = prev.filter((e) => !ids.includes(e.id));
      setPct(recomputePct(next));
      return next;
    });
    if (failed === 0) {
      toast.success(`Removed ${ids.length} ${ids.length === 1 ? 'item' : 'items'}`);
      // Section is now empty → drop the reviewed flag so re-adding starts as Needs review.
      clearReviewed(contentType);
    }
  }, [grouped, recomputePct, clearReviewed]);

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <div className="max-w-3xl mx-auto px-6 py-8">
        <Link
          href="/dashboard"
          className="text-xs text-gray-500 hover:text-gray-800 inline-block mb-6"
          data-testid="back-to-command-center"
        >
          ← Back to Command Center
        </Link>

        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="text-[10px] font-bold tracking-[0.14em] uppercase text-gray-500 mb-1.5">
              Boots Brain
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--navy)] tracking-tight mb-1">
              What Boots Knows About Your Business
            </h1>
            <p className="text-[13px] text-gray-700 leading-relaxed">
              This is the memory Boots draws on when writing proposals. You approve what Boots remembers.
            </p>
          </div>
          <div className="text-right flex-shrink-0 ml-6">
            <div className="text-3xl font-extrabold text-[var(--navy)]" data-testid="brain-readiness-pct">
              {pct}%
            </div>
            <div className="text-[11px] text-gray-600 mb-2">Brain trained</div>
            <div className="w-[120px] h-[5px] bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--gold)] rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-[var(--navy)] rounded-[10px] px-4 py-3 mb-6 flex items-center gap-3">
          <ShieldCheck size={16} className="text-[var(--gold)] flex-shrink-0" />
          <p className="text-[12px] text-white/85 leading-snug">
            <span className="text-[var(--gold)] font-semibold">You approve what Boots remembers.</span>{' '}
            Nothing is added to Boots Brain without your explicit approval. You can edit or remove any item at any time.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {CARDS.map((card) => (
            <BrainSectionCard
              key={card.key}
              card={card}
              items={grouped[card.key]}
              reviewed={!!reviewed[card.key]}
              onAdd={(text) => handleAdd(card.key, text)}
              onForgetAll={() => handleForgetAll(card.key)}
              onReviewed={() => markReviewed(card.key)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface CardProps {
  card: CardMeta;
  items: BrainEntry[];
  reviewed: boolean;
  onAdd: (text: string) => Promise<boolean>;
  onForgetAll: () => void;
  onReviewed: () => void;
}

function BrainSectionCard({ card, items, reviewed, onAdd, onForgetAll, onReviewed }: CardProps) {
  const [open, setOpen] = useState(true);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const status: BrainCardStatus = statusForSection(items.length, reviewed);
  const Icon = card.Icon;
  const isEmpty = items.length === 0;
  const draftLen = draft.trim().length;
  const showLengthHint = draftLen > 0 && draftLen < 10;

  const submitNew = async () => {
    if (submitting) return;
    setSubmitting(true);
    const ok = await onAdd(draft);
    setSubmitting(false);
    if (ok) {
      setDraft('');
      setAdding(false);
      onReviewed();
    }
  };

  return (
    <div
      className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm"
      data-testid={`brain-card-${card.key}`}
      data-status={status}
    >
      <div className={`flex items-center gap-3 px-4 py-3.5 ${open ? 'border-b border-gray-100' : ''}`}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-3 flex-1 text-left"
          aria-expanded={open}
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--gold)]/15 flex items-center justify-center flex-shrink-0">
            <Icon size={15} className="text-[var(--gold-dark)]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-bold text-[var(--navy)]">{card.label}</div>
            <div className="text-[11px] text-gray-600 mt-0.5">
              {items.length} {items.length === 1 ? 'item' : 'items'} · Boots can reference these in proposals
            </div>
          </div>
        </button>
        <StatusPill status={status} />
        <div className="flex gap-1.5">
          {!isEmpty && status === 'review' && (
            <button
              type="button"
              onClick={onReviewed}
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              data-testid={`mark-reviewed-${card.key}`}
            >
              <CheckCircle2 size={12} />
              Mark reviewed
            </button>
          )}
          {status === 'ready' && (
            <button
              type="button"
              onClick={onForgetAll}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-md border border-red-200 text-red-600 hover:bg-red-50"
              data-testid={`forget-${card.key}`}
            >
              Forget
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="text-gray-500 hover:text-gray-800 ml-1"
          aria-label={open ? 'Collapse' : 'Expand'}
        >
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {open && (
        <div className="px-4 py-3.5">
          {isEmpty && !adding ? (
            <div className="text-center py-4">
              <p className="text-[12px] text-gray-600 mb-3">{card.emptyMsg}</p>
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="inline-block px-4 py-1.5 bg-[var(--gold)] text-[var(--navy)] text-[11px] font-bold rounded-lg hover:bg-[var(--gold-dark)]"
                data-testid={`add-now-${card.key}`}
              >
                + Add now
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 px-2.5 py-1.5 bg-gray-50 rounded-md border border-gray-100"
                  data-testid={`item-${item.id}`}
                  title={item.content_text}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--gold)] flex-shrink-0" />
                  <span className="text-[13px] text-gray-900 flex-1 line-clamp-1 leading-relaxed">
                    {item.content_text}
                  </span>
                </div>
              ))}
              <Link
                href={`/settings/brain#${card.key}`}
                className="inline-flex items-center gap-1 text-[11px] text-gray-600 hover:text-[var(--navy)] py-1"
                data-testid={`settings-link-${card.key}`}
              >
                Edit details in Settings
                <ArrowUpRight size={12} />
              </Link>
              {!adding ? (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="text-[12px] text-[var(--gold-dark)] font-semibold text-left py-1 hover:underline"
                  data-testid={`add-more-${card.key}`}
                >
                  + Add more
                </button>
              ) : (
                <div className="mt-2">
                  <div className="flex items-start gap-2">
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Add a new memory (at least 10 characters)..."
                      className="flex-1 text-[12px] text-gray-900 px-3 py-2 border border-gray-300 rounded-md outline-none focus:border-[var(--gold)] resize-y min-h-[60px]"
                      rows={2}
                      data-testid={`new-input-${card.key}`}
                    />
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={submitNew}
                        disabled={submitting || draftLen < 10}
                        className="text-[11px] font-bold px-3 py-1.5 rounded-md bg-[var(--gold)] text-[var(--navy)] disabled:opacity-50 disabled:cursor-not-allowed"
                        data-testid={`save-${card.key}`}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdding(false);
                          setDraft('');
                        }}
                        className="text-[11px] px-3 py-1.5 rounded-md border border-gray-200 text-gray-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                  {showLengthHint && (
                    <p
                      className="text-[11px] text-amber-700 mt-1.5"
                      data-testid={`length-hint-${card.key}`}
                    >
                      At least 10 characters required ({draftLen}/10)
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: BrainCardStatus }) {
  const config = {
    ready: { bg: 'bg-emerald-50', color: 'text-emerald-800', label: 'Ready' },
    review: { bg: 'bg-amber-50', color: 'text-amber-800', label: 'Needs review' },
    missing: { bg: 'bg-red-50', color: 'text-red-800', label: 'Missing' },
  }[status];
  return (
    <span
      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${config.bg} ${config.color}`}
      data-testid={`status-pill-${status}`}
    >
      {config.label}
    </span>
  );
}
