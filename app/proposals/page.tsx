'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Search, Plus, BarChart3 } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import ProposalDetailPanel from '@/components/proposals/ProposalDetailPanel';
import {
  computeProposalStatus,
  type ProposalDealOutcome,
  type ProposalRawStatus,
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
}

export default function ProposalsPage() {
  const router = useRouter();
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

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

  const filtered = useMemo(() => {
    if (!search) return proposals;
    const q = search.toLowerCase();
    return proposals.filter(
      (p) =>
        p.project_name.toLowerCase().includes(q) ||
        p.client_name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q),
    );
  }, [proposals, search]);

  return (
    <div className="min-h-screen bg-[var(--apple-gray)] flex flex-col">
      <PortalHeader activeTab="proposals" />

      <div className="flex flex-1 overflow-hidden">
        {/* Left panel — proposal list */}
        <aside className="w-[380px] shrink-0 bg-white border-r border-gray-200 flex flex-col">
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-gray-900 font-bold">Proposal Intelligence</h2>
            <button
              onClick={() => router.push('/proposals/new')}
              className="flex items-center gap-1 px-3 py-1.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-md hover:bg-[var(--gold-dark)]"
            >
              <Plus size={14} /> New Proposal
            </button>
          </div>

          {proposals.length > 0 && (
            <div className="px-5 py-3 border-b border-gray-200">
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
                  className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
                />
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="text-gray-500 text-center py-12 text-sm">Loading...</div>
            ) : proposals.length === 0 ? (
              <div className="text-center py-12 px-5">
                <FileText size={36} className="mx-auto text-gray-300 mb-3" />
                <p className="text-gray-900 text-sm mb-3">No proposals yet</p>
                <button
                  onClick={() => router.push('/proposals/new')}
                  className="px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-lg hover:bg-[var(--gold-dark)]"
                >
                  Create Your First Proposal
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12 px-5 text-sm text-gray-500">
                No proposals match your search.
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {filtered.map((p) => {
                  const isSelected = p.id === selectedId;
                  const viewCount = viewCounts[p.id] || 0;
                  const statusDisplay = computeProposalStatus({
                    status: p.status,
                    deal_outcome: p.deal_outcome,
                    view_count: viewCount,
                  });
                  return (
                    <li
                      key={p.id}
                      onClick={() => setSelectedId(p.id)}
                      className={`px-5 py-3 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50 border-l-2 border-blue-400'
                          : 'hover:bg-gray-50 border-l-2 border-transparent'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className="font-semibold text-gray-900 truncate min-w-0">
                          {p.project_name}
                        </span>
                        <span className="text-[10px] text-gray-400 shrink-0">{p.date}</span>
                      </div>
                      {p.client_name && (
                        <p className="text-xs text-gray-500 truncate mb-2">{p.client_name}</p>
                      )}
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium border rounded ${statusDisplay.className}`}
                        >
                          {statusDisplay.label}
                        </span>
                        {viewCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                            <BarChart3 size={10} /> {viewCount}×
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right panel — detail */}
        <main className="flex-1 overflow-y-auto bg-[var(--apple-gray)]">
          {selectedId ? (
            <ProposalDetailPanel
              key={selectedId}
              proposalId={selectedId}
              onProposalChanged={() => {
                fetchProposals();
                fetchViewCounts();
                setSelectedId(null);
              }}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400 text-sm">
              Select a proposal to view details
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
