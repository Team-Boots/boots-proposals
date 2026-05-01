'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Pencil,
  Trash2,
  Eye,
  Copy,
  ArrowRightLeft,
  ExternalLink,
  Share2,
  Loader2,
  Calendar,
  BarChart3,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  computeProposalStatus,
  type ProposalDealOutcome,
  type ProposalRawStatus,
} from '@/lib/proposal-status';

interface ProposalDetail {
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
}

interface ProposalDetailPanelProps {
  proposalId: string;
  onProposalChanged: () => void;
}

export default function ProposalDetailPanel({
  proposalId,
  onProposalChanged,
}: ProposalDetailPanelProps) {
  const router = useRouter();
  const [proposal, setProposal] = useState<ProposalDetail | null>(null);
  const [viewCount, setViewCount] = useState<number>(0);
  const [lastViewedAt, setLastViewedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [partialError, setPartialError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [outcome, setOutcome] = useState<ProposalDealOutcome>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setPartialError(null);
    const [proposalRes, viewsRes] = await Promise.allSettled([
      fetch(`/api/proposals/${proposalId}`),
      fetch(`/api/views?type=proposal&id=${proposalId}`),
    ]);

    if (proposalRes.status === 'fulfilled' && proposalRes.value.ok) {
      const data: ProposalDetail = await proposalRes.value.json();
      setProposal(data);
      setOutcome(data.deal_outcome);
    } else {
      setProposal(null);
    }

    if (viewsRes.status === 'fulfilled' && viewsRes.value.ok) {
      const { total, last_viewed } = await viewsRes.value.json();
      setViewCount(total ?? 0);
      setLastViewedAt(last_viewed ?? null);
    } else {
      setViewCount(0);
      setLastViewedAt(null);
      setPartialError('Could not load view stats.');
    }

    setLoading(false);
  }, [proposalId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleDelete() {
    if (!proposal) return;
    if (!confirm(`Delete "${proposal.project_name}"?`)) return;
    const res = await fetch(`/api/proposals/${proposal.id}`, { method: 'DELETE' });
    if (res.ok) {
      onProposalChanged();
    } else {
      toast.error('Failed to delete proposal');
    }
  }

  async function handleDuplicate() {
    if (!proposal) return;
    if (!confirm(`Duplicate "${proposal.project_name}"?`)) return;
    const res = await fetch(`/api/proposals/${proposal.id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const { id } = await res.json();
      router.push(`/edit/${id}`);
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <Loader2 size={20} className="animate-spin" />
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        Proposal not found.
      </div>
    );
  }

  const statusDisplay = computeProposalStatus({
    status: proposal.status,
    deal_outcome: outcome,
    view_count: viewCount,
  });

  return (
    <div className="p-6 space-y-6" data-testid="proposal-detail-panel">
      {/* Info card */}
      <div className="bg-white border border-gray-200 rounded-lg p-5">
        <div className="flex items-start justify-between mb-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-gray-900 truncate">{proposal.project_name}</h2>
            {proposal.client_name && (
              <p className="text-sm text-gray-700 mt-0.5 truncate">{proposal.client_name}</p>
            )}
            {proposal.subtitle && (
              <p className="text-sm text-gray-500 mt-1 line-clamp-2">{proposal.subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => router.push(`/edit/${proposal.id}`)}
              className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md"
              aria-label="Edit proposal"
            >
              <Pencil size={16} />
            </button>
            <button
              onClick={handleDelete}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md"
              aria-label="Delete proposal"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {/* Status + metrics row */}
        <div className="flex items-center flex-wrap gap-2 mb-4">
          <span
            className={`inline-flex items-center px-2.5 py-1 text-xs font-medium border rounded-md ${statusDisplay.className}`}
          >
            {statusDisplay.label}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-md">
            <BarChart3 size={12} /> Viewed {viewCount}×
          </span>
          {proposal.date && (
            <span className="inline-flex items-center gap-1 text-xs text-gray-500">
              <Calendar size={12} /> {proposal.date}
            </span>
          )}
        </div>

        {partialError && (
          <div className="px-3 py-2 mb-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
            {partialError}
          </div>
        )}

        {lastViewedAt && (
          <p className="text-xs text-gray-500 mb-4">
            Last viewed {new Date(lastViewedAt).toLocaleString()}
          </p>
        )}

        {/* Action row */}
        <div className="flex items-center flex-wrap gap-2 pt-3 border-t border-gray-100">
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
            <ArrowRightLeft size={12} /> Convert to Contract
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
        </div>
      </div>

      {/* Outcome card (brain-generated only) */}
      {proposal.generated_by_brain && (
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Deal outcome</h3>
          <div className="flex items-center gap-2">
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
                  className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${styles[o]}`}
                >
                  {labels[o]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
