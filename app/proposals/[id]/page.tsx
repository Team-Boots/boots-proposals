'use client';

import { useCallback, useEffect, useMemo, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';

import PortalHeader from '@/components/PortalHeader';
import ProposalRenderer from '@/components/ProposalRenderer';
import { LifecycleStepper } from '@/components/lifecycle/LifecycleStepper';
import { RiskFlag } from '@/components/proposals/RiskFlag';
import { ActivityFeed } from '@/components/proposals/ActivityFeed';
import { useActiveSection } from '@/lib/hooks/useActiveSection';
import {
  resolveLifecycleStage,
  type ResolvedLifecycle,
} from '@/lib/proposal-lifecycle';
import { buildTocSections, type TocSection } from '@/lib/proposal-toc';
import {
  recordToProposal,
  type OrgBranding,
  type ProposalRecord,
} from '@/lib/types';
import type { ProposalDealOutcome } from '@/lib/proposal-status';
import {
  LIFECYCLE_STAGES,
  type LifecycleStage,
} from '@/components/lifecycle/types';

interface BrainStatusPayload {
  agent_run: {
    status: string;
    needs_human_review: boolean | null;
    failed_step: string | null;
    approved_strategy: { risks_to_address?: string[] } | null;
    internal_log: Array<{ gaps?: string[] | null }> | null;
  } | null;
  brain_status: string | null;
}

interface ViewsPayload {
  total: number;
  last_viewed: string | null;
}

export default function ProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [proposal, setProposal] = useState<ProposalRecord | null>(null);
  const [orgBranding, setOrgBranding] = useState<OrgBranding | undefined>(undefined);
  const [views, setViews] = useState<ViewsPayload>({ total: 0, last_viewed: null });
  const [brain, setBrain] = useState<BrainStatusPayload | null>(null);
  const [outcome, setOutcome] = useState<ProposalDealOutcome>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  // TOC is derived from the proposal's sections_included filter +
  // template_labels rename map. Hooks must run unconditionally on every
  // render, so the empty-state branch (when proposal is null) is handled
  // inside the memo rather than around it.
  const tocSections: TocSection[] = useMemo(() => {
    if (!proposal) return [];
    return buildTocSections(
      proposal.sections_included,
      proposal.template_labels,
    );
  }, [proposal]);
  const tocKeys = useMemo(() => tocSections.map((s) => s.key), [tocSections]);
  const activeSection = useActiveSection(tocKeys);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setNotFound(false);

    const [proposalRes, viewsRes, brainRes, orgRes] = await Promise.allSettled([
      fetch(`/api/proposals/${id}`),
      fetch(`/api/views?type=proposal&id=${id}`),
      fetch(`/api/brain/status/${id}`),
      fetch('/api/org'),
    ]);

    if (proposalRes.status === 'fulfilled' && proposalRes.value.ok) {
      const data = (await proposalRes.value.json()) as ProposalRecord & {
        deal_outcome: ProposalDealOutcome;
      };
      setProposal(data);
      setOutcome(data.deal_outcome);
    } else {
      setNotFound(true);
      setLoading(false);
      return;
    }

    if (viewsRes.status === 'fulfilled' && viewsRes.value.ok) {
      const v = (await viewsRes.value.json()) as ViewsPayload;
      setViews({ total: v.total ?? 0, last_viewed: v.last_viewed ?? null });
    }

    if (brainRes.status === 'fulfilled' && brainRes.value.ok) {
      const b = (await brainRes.value.json()) as BrainStatusPayload;
      setBrain(b);
    }

    if (orgRes.status === 'fulfilled' && orgRes.value.ok) {
      const org = await orgRes.value.json();
      if (org?.branding) setOrgBranding(org.branding);
    }

    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  async function handleDelete() {
    if (!proposal) return;
    if (!confirm(`Delete "${proposal.project_name}"?`)) return;
    const res = await fetch(`/api/proposals/${proposal.id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/proposals');
    } else {
      toast.error('Failed to delete proposal');
    }
  }

  async function handleDuplicate() {
    if (!proposal) return;
    if (!confirm(`Duplicate "${proposal.project_name}"?`)) return;
    const res = await fetch(`/api/proposals/${proposal.id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const { id: newId } = await res.json();
      router.push(`/edit/${newId}`);
    } else {
      toast.error('Failed to duplicate');
    }
  }

  async function handleConvertToContract() {
    if (!proposal) return;
    if (!confirm(`Create a contract from "${proposal.project_name}"?`)) return;
    const res = await fetch(`/api/proposals/${proposal.id}/convert`, { method: 'POST' });
    if (res.ok) {
      const { contract_id } = await res.json();
      router.push(`/contracts/${contract_id}`);
    } else {
      toast.error('Failed to create contract');
    }
  }

  function handleShare() {
    if (!proposal?.slug) return;
    const url = `${window.location.origin}/p/${proposal.slug}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleOutcome(next: 'won' | 'lost' | 'pending') {
    if (!proposal) return;
    const previous = outcome;
    setOutcome(next);
    const res = await fetch(`/api/proposals/${proposal.id}/outcome`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outcome: next }),
    });
    if (!res.ok) {
      setOutcome(previous);
      toast.error('Failed to update outcome');
    }
  }

  function scrollToSection(key: string) {
    const el = document.querySelector<HTMLElement>(
      `[data-section="${CSS.escape(key)}"]`,
    );
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex flex-col">
        <PortalHeader activeTab="proposals" />
        <div className="flex-1 flex items-center justify-center text-gray-400">
          <Loader2 size={20} className="animate-spin" />
        </div>
      </div>
    );
  }

  if (notFound || !proposal) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex flex-col">
        <PortalHeader activeTab="proposals" />
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-500">
          <p>Proposal not found.</p>
          <button
            onClick={() => router.push('/proposals')}
            className="flex items-center gap-1 px-3 py-1.5 text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
          >
            <ArrowLeft size={12} /> Back to pipeline
          </button>
        </div>
      </div>
    );
  }

  const lifecycle: ResolvedLifecycle = resolveLifecycleStage({
    status: proposal.status,
    deal_outcome: outcome,
    view_count: views.total,
    signed_at: proposal.signed_at,
  });

  // Stepper needs an "active" stage. For lost/archived proposals we stop the
  // stepper at the last stage actually reached so the user can see how far the
  // deal got before falling out.
  const stepperStage: LifecycleStage =
    lifecycle.kind === 'active'
      ? lifecycle.stage
      : lifecycle.kind === 'lost'
        ? lifecycle.lastStage
        : LIFECYCLE_STAGES[0];

  const proposalData = recordToProposal(proposal);

  const risks = brain?.agent_run?.approved_strategy?.risks_to_address ?? [];
  const gaps =
    brain?.agent_run?.internal_log
      ?.flatMap((e) => e.gaps ?? [])
      .filter((g): g is string => typeof g === 'string' && g.length > 0) ?? [];

  return (
    <div className="min-h-screen bg-[var(--apple-gray)] flex flex-col">
      <PortalHeader activeTab="proposals" />

      {/* Sticky header bar */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-200">
        <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => router.push('/proposals')}
              className="flex items-center gap-1 px-2 py-1.5 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md"
              aria-label="Back to pipeline"
            >
              <ArrowLeft size={14} /> Pipeline
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-[var(--navy)] truncate">
                {proposal.project_name}
              </h1>
              {proposal.client_name && (
                <p className="text-xs text-gray-500 truncate">{proposal.client_name}</p>
              )}
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-1.5">
            <button
              onClick={() => router.push(`/edit/${proposal.id}`)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
            >
              <Pencil size={12} /> Edit
            </button>
            <button
              onClick={() => router.push(`/preview/${proposal.id}`)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
            >
              <Eye size={12} /> Preview
            </button>
            <button
              onClick={handleDuplicate}
              className="flex items-center gap-1 px-3 py-1.5 text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
            >
              <Copy size={12} /> Duplicate
            </button>
            <button
              onClick={handleConvertToContract}
              className="flex items-center gap-1 px-3 py-1.5 text-xs text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-md"
            >
              <ArrowRightLeft size={12} /> Convert
            </button>
            {proposal.slug && (
              <>
                <button
                  onClick={() => window.open(`/p/${proposal.slug}`, '_blank')}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md"
                >
                  <ExternalLink size={12} /> View
                </button>
                <button
                  onClick={handleShare}
                  className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded-md ${
                    copied
                      ? 'text-emerald-700 bg-emerald-50'
                      : 'text-blue-700 bg-blue-50 hover:bg-blue-100'
                  }`}
                >
                  <Share2 size={12} /> {copied ? 'Copied!' : 'Share'}
                </button>
              </>
            )}
            <button
              onClick={handleDelete}
              className="flex items-center gap-1 px-3 py-1.5 text-xs text-red-700 bg-red-50 hover:bg-red-100 rounded-md"
              aria-label="Delete proposal"
            >
              <Trash2 size={12} /> Delete
            </button>
          </div>
        </div>

        {/* Lifecycle stepper */}
        <div className="px-6 pb-4">
          <LifecycleStepper currentStage={stepperStage} variant="linear" />
        </div>
      </div>

      {/* Three-column body */}
      <div className="flex-1 grid grid-cols-[220px_minmax(0,1fr)_320px] gap-6 px-6 py-6">
        {/* Left column — TOC */}
        <aside className="self-start sticky top-[180px]">
          <nav className="rounded-xl bg-white border border-gray-200 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-gray-200">
              <h2 className="text-[12px] font-bold uppercase tracking-wide text-[var(--navy)]">
                Sections
              </h2>
            </div>
            <ul className="py-1">
              {tocSections.map((s) => {
                const isActive = activeSection === s.key;
                return (
                  <li key={s.key}>
                    <button
                      onClick={() => scrollToSection(s.key)}
                      aria-current={isActive ? 'true' : undefined}
                      className={`w-full text-left px-4 py-1.5 text-[12px] border-l-2 transition-colors ${
                        isActive
                          ? 'border-[var(--gold)] bg-[var(--gold)]/5 text-[var(--navy)] font-semibold'
                          : 'border-transparent text-gray-700 hover:bg-gray-50 hover:text-[var(--navy)]'
                      }`}
                    >
                      {s.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {/* Center column — document */}
        <main className="min-w-0">
          <div className="rounded-xl bg-white border border-gray-200 overflow-hidden">
            <ProposalRenderer data={proposalData} orgBranding={orgBranding} />
          </div>
        </main>

        {/* Right column — risk + activity + outcome */}
        <aside className="space-y-4 self-start sticky top-[180px]">
          <RiskFlag
            needsHumanReview={!!proposal.needs_human_review}
            failedStep={brain?.agent_run?.failed_step ?? null}
            risksToAddress={risks}
            gaps={gaps}
          />

          <ActivityFeed proposalId={proposal.id} />

          {proposal.is_rfp && (
            <div className="rounded-xl bg-white border border-gray-200 px-4 py-3">
              <h3 className="text-[12px] font-bold uppercase tracking-wide text-[var(--navy)]">
                RFP compliance
              </h3>
              <p className="text-[11px] text-gray-500 mt-1 mb-2.5">
                Line-item requirements & readiness
              </p>
              <button
                onClick={() => router.push(`/proposals/${proposal.id}/compliance`)}
                className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-[var(--navy)] bg-[var(--gray-100)] hover:bg-gray-200 rounded-md transition-colors"
              >
                <span className="font-bold">View matrix</span>
                <ArrowRight size={12} />
              </button>
            </div>
          )}

          {proposal.generated_by_brain && (
            <div className="rounded-xl bg-white border border-gray-200 px-4 py-3">
              <h3 className="text-[12px] font-bold uppercase tracking-wide text-[var(--navy)] mb-2">
                Deal outcome
              </h3>
              <div className="flex items-center gap-1.5">
                {(['won', 'lost', 'pending'] as const).map((o) => {
                  const active = outcome === o;
                  const styles: Record<string, string> = {
                    won: active
                      ? 'bg-emerald-100 text-emerald-700 border-emerald-300 font-bold'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-emerald-200 hover:text-emerald-600',
                    lost: active
                      ? 'bg-red-100 text-red-700 border-red-300 font-bold'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-red-200 hover:text-red-600',
                    pending: active
                      ? 'bg-amber-100 text-amber-700 border-amber-300 font-bold'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-amber-200 hover:text-amber-600',
                  };
                  const labels: Record<string, string> = {
                    won: '✓ Won',
                    lost: '✗ Lost',
                    pending: '⏳ Pending',
                  };
                  return (
                    <button
                      key={o}
                      onClick={() => handleOutcome(o)}
                      className={`flex-1 px-2 py-1.5 text-[11px] rounded-md border transition-colors ${styles[o]}`}
                    >
                      {labels[o]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
