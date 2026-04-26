'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Eye, ExternalLink, Trash2, ArrowRightLeft, BarChart3, Copy, Share2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import PortalHeader from '@/components/PortalHeader';
import { ViewToggle } from '@/components/ViewToggle';

interface ProposalSummary {
  id: string;
  slug: string | null;
  status: 'draft' | 'published' | 'archived';
  project_name: string;
  client_name: string;
  subtitle: string;
  date: string;
  updated_at: string;
  deal_outcome: 'won' | 'lost' | 'pending' | null;
  generated_by_brain: boolean | null;
}

export default function DashboardPage() {
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copied, setCopied] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<Record<string, string | null>>({});
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const router = useRouter();

  useEffect(() => {
    const stored = localStorage.getItem('view_proposals') as 'grid' | 'list' | null;
    if (stored) setViewMode(stored);
  }, []);

  function handleViewChange(mode: 'grid' | 'list') {
    setViewMode(mode);
    localStorage.setItem('view_proposals', mode);
  }

  async function fetchProposals() {
    const res = await fetch('/api/proposals');
    if (res.ok) {
      const data: ProposalSummary[] = await res.json();
      setProposals(data);
      // Seed local outcome state from server data
      const initialOutcomes: Record<string, string | null> = {};
      for (const p of data) {
        initialOutcomes[p.id] = p.deal_outcome ?? null;
      }
      setOutcomes(initialOutcomes);
    }
    setLoading(false);
  }

  async function fetchViewCounts() {
    const res = await fetch('/api/views?type=proposal');
    if (res.ok) {
      const { views } = await res.json();
      const counts: Record<string, number> = {};
      for (const v of views || []) {
        counts[v.document_id] = (counts[v.document_id] || 0) + 1;
      }
      setViewCounts(counts);
    }
  }

  useEffect(() => {
    fetchProposals();
    fetchViewCounts();
  }, []);

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"?`)) return;
    await fetch(`/api/proposals/${id}`, { method: 'DELETE' });
    fetchProposals();
  }

  async function handleDuplicate(id: string, name: string) {
    if (!confirm(`Duplicate "${name}"?`)) return;
    const res = await fetch(`/api/proposals/${id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const { id: newId } = await res.json();
      router.push(`/edit/${newId}`);
    } else {
      toast.error('Failed to duplicate');
    }
  }

  async function handleConvertToContract(id: string, name: string) {
    if (!confirm(`Create a contract from "${name}"?`)) return;
    const res = await fetch(`/api/proposals/${id}/convert`, { method: 'POST' });
    if (res.ok) {
      const { contract_id } = await res.json();
      router.push(`/contracts/${contract_id}`);
    } else {
      toast.error('Failed to create contract');
    }
  }

  function handleShare(slug: string, _name: string, _clientName: string) {
    const url = `${window.location.origin}/p/${slug}`;
    navigator.clipboard.writeText(url);
    setCopied(slug);
    setTimeout(() => setCopied(null), 2000);
  }

  async function handleOutcome(id: string, outcome: 'won' | 'lost' | 'pending') {
    // Optimistic update
    setOutcomes((prev) => ({ ...prev, [id]: outcome }));
    const res = await fetch(`/api/proposals/${id}/outcome`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outcome }),
    });
    if (!res.ok) {
      // Revert on failure
      setOutcomes((prev) => ({ ...prev, [id]: proposals.find((p) => p.id === id)?.deal_outcome ?? null }));
      toast.error('Failed to update outcome');
    }
  }

  function _handleEmailShare(slug: string, name: string, clientName: string) {
    const url = `${window.location.origin}/p/${slug}`;
    const subject = encodeURIComponent(`Proposal: ${name}`);
    const body = encodeURIComponent(`Hi${clientName ? ' ' + clientName.split(' ')[0] : ''},\n\nPlease find your proposal here:\n${url}\n\nLet me know if you have any questions.\n\nBest regards`);
    window.open(`mailto:?subject=${subject}&body=${body}`);
  }

  const filtered = useMemo(() => {
    return proposals.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          p.project_name.toLowerCase().includes(q) ||
          p.client_name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [proposals, search, statusFilter]);

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-600',
    published: 'bg-emerald-50 text-emerald-700',
    archived: 'bg-gray-100 text-gray-500',
  };

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="proposals" />

      <main className="max-w-6xl mx-auto px-8 py-8">
        {/* Actions */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/proposals/new')}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] rounded-xl text-sm font-bold hover:bg-[var(--gold-dark)] transition-colors"
            >
              New Proposal
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        {proposals.length > 0 && (
          <div className="flex items-center gap-3 mb-6">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search proposals..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
            >
              <option value="all">All Status</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
            <span className="text-xs text-gray-500">{filtered.length} of {proposals.length}</span>
            <ViewToggle viewMode={viewMode} onChange={handleViewChange} />
          </div>
        )}

        {loading ? (
          <div className="text-gray-500 text-center py-20">Loading...</div>
        ) : proposals.length === 0 ? (
          <div className="text-center py-20">
            <FileText size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-900 mb-4">No proposals yet</p>
            <button
              onClick={() => router.push('/proposals/new')}
              className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              Create Your First Proposal
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <Search size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-900">No proposals match your search</p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${statusColors[p.status]}`}>
                      {p.status}
                    </span>
                    {viewCounts[p.id] > 0 && (
                      <span className="flex items-center gap-1 text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">
                        <BarChart3 size={10} /> {viewCounts[p.id]}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">{p.date}</span>
                </div>

                <h3 className="text-gray-900 font-bold text-lg mb-1">{p.project_name}</h3>
                {p.client_name && (
                  <p className="text-gray-900 text-sm mb-2">{p.client_name}</p>
                )}
                <p className="text-gray-500 text-sm line-clamp-2 mb-4">{p.subtitle}</p>

                {p.generated_by_brain && (
                  <div className="flex items-center gap-1.5 mb-3">
                    <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Outcome:</span>
                    {(['won', 'lost', 'pending'] as const).map((o) => {
                      const active = (outcomes[p.id] ?? null) === o;
                      const styles: Record<string, string> = {
                        won: active
                          ? 'bg-emerald-100 text-emerald-700 border-emerald-300 font-bold'
                          : 'bg-white text-gray-400 border-gray-200 hover:border-emerald-200 hover:text-emerald-600',
                        lost: active
                          ? 'bg-red-100 text-red-600 border-red-300 font-bold'
                          : 'bg-white text-gray-400 border-gray-200 hover:border-red-200 hover:text-red-500',
                        pending: active
                          ? 'bg-amber-50 text-amber-600 border-amber-300 font-bold'
                          : 'bg-white text-gray-400 border-gray-200 hover:border-amber-200 hover:text-amber-500',
                      };
                      const labels: Record<string, string> = { won: '✓ Won', lost: '✗ Lost', pending: '⏳' };
                      return (
                        <button
                          key={o}
                          onClick={() => handleOutcome(p.id, o)}
                          className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${styles[o]}`}
                          title={`Mark as ${o}`}
                        >
                          {labels[o]}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center flex-wrap gap-1.5 pt-3 border-t border-gray-100">
                  <button
                    onClick={() => router.push(`/edit/${p.id}`)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                  >
                    <FileText size={11} /> Edit
                  </button>
                  <button
                    onClick={() => router.push(`/preview/${p.id}`)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                  >
                    <Eye size={11} /> Preview
                  </button>
                  <button
                    onClick={() => handleDuplicate(p.id, p.project_name)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                    title="Duplicate"
                  >
                    <Copy size={11} />
                  </button>
                  <button
                    onClick={() => handleConvertToContract(p.id, p.project_name)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-md transition-colors"
                    title="Convert to Contract"
                  >
                    <ArrowRightLeft size={11} />
                  </button>
                  {p.slug && (
                    <>
                      <button
                        onClick={() => window.open(`/p/${p.slug}`, '_blank')}
                        className="flex items-center gap-1 px-2 py-1 text-[11px] text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors"
                      >
                        <ExternalLink size={11} /> View
                      </button>
                      <button
                        onClick={() => handleShare(p.slug!, p.project_name, p.client_name)}
                        className={`flex items-center gap-1 px-2 py-1 text-[11px] rounded-md transition-colors ${
                          copied === p.slug
                            ? 'text-emerald-700 bg-emerald-50'
                            : 'text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100'
                        }`}
                        title={copied === p.slug ? 'Copied!' : 'Copy link'}
                      >
                        <Share2 size={11} /> {copied === p.slug ? 'Copied!' : 'Share'}
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleDelete(p.id, p.project_name)}
                    className="flex items-center px-2 py-1 text-[11px] text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors ml-auto"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-gray-100 shadow-sm rounded-xl px-5 py-4 flex items-center gap-3 hover:shadow-md hover:border-gray-200 transition-all"
              >
                {/* Status + view count */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${statusColors[p.status]}`}>
                    {p.status}
                  </span>
                  {viewCounts[p.id] > 0 && (
                    <span className="flex items-center gap-1 text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">
                      <BarChart3 size={10} /> {viewCounts[p.id]}
                    </span>
                  )}
                </div>

                {/* Project + client */}
                <div className="flex-1 min-w-0">
                  <span className="font-semibold text-gray-900 truncate block">{p.project_name}</span>
                  {p.client_name && (
                    <span className="text-xs text-gray-500 truncate block">{p.client_name}</span>
                  )}
                </div>

                {/* Deal outcome (brain proposals only) */}
                {p.generated_by_brain && (
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {(['won', 'lost', 'pending'] as const).map((o) => {
                      const active = (outcomes[p.id] ?? null) === o;
                      const styles: Record<string, string> = {
                        won: active
                          ? 'bg-emerald-100 text-emerald-700 border-emerald-300 font-bold'
                          : 'bg-white text-gray-400 border-gray-200 hover:border-emerald-200 hover:text-emerald-600',
                        lost: active
                          ? 'bg-red-100 text-red-600 border-red-300 font-bold'
                          : 'bg-white text-gray-400 border-gray-200 hover:border-red-200 hover:text-red-500',
                        pending: active
                          ? 'bg-amber-50 text-amber-600 border-amber-300 font-bold'
                          : 'bg-white text-gray-400 border-gray-200 hover:border-amber-200 hover:text-amber-500',
                      };
                      const labels: Record<string, string> = { won: '✓ Won', lost: '✗ Lost', pending: '⏳' };
                      return (
                        <button
                          key={o}
                          onClick={() => handleOutcome(p.id, o)}
                          className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${styles[o]}`}
                          title={`Mark as ${o}`}
                        >
                          {labels[o]}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Date */}
                <span className="text-xs text-gray-400 flex-shrink-0 hidden sm:block">{p.date}</span>

                {/* Actions */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => router.push(`/edit/${p.id}`)}
                    className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
                    title="Edit"
                  >
                    <FileText size={13} />
                  </button>
                  <button
                    onClick={() => router.push(`/preview/${p.id}`)}
                    className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
                    title="Preview"
                  >
                    <Eye size={13} />
                  </button>
                  <button
                    onClick={() => handleDuplicate(p.id, p.project_name)}
                    className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
                    title="Duplicate"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    onClick={() => handleConvertToContract(p.id, p.project_name)}
                    className="p-1.5 text-amber-500 hover:text-amber-700 hover:bg-amber-50 rounded-md transition-colors"
                    title="Convert to Contract"
                  >
                    <ArrowRightLeft size={13} />
                  </button>
                  {p.slug && (
                    <>
                      <button
                        onClick={() => window.open(`/p/${p.slug}`, '_blank')}
                        className="p-1.5 text-emerald-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors"
                        title="View published proposal"
                      >
                        <ExternalLink size={13} />
                      </button>
                      <button
                        onClick={() => handleShare(p.slug!, p.project_name, p.client_name)}
                        className={`p-1.5 rounded-md transition-colors ${
                          copied === p.slug
                            ? 'text-emerald-600 bg-emerald-50'
                            : 'text-blue-500 hover:text-blue-700 hover:bg-blue-50'
                        }`}
                        title={copied === p.slug ? 'Copied!' : 'Copy share link'}
                      >
                        <Share2 size={13} />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleDelete(p.id, p.project_name)}
                    className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
