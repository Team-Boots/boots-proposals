'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Eye, ExternalLink, Trash2, Plus, Copy, Share2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import PortalHeader from '@/components/PortalHeader';
import type { ContractStatus } from '@/lib/types';

interface ContractSummary {
  id: string;
  slug: string | null;
  status: ContractStatus;
  title: string;
  project_name: string;
  client_name: string;
  total_value: string;
  effective_date: string;
  updated_at: string;
}

export default function ContractsPage() {
  const [contracts, setContracts] = useState<ContractSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copied, setCopied] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchContracts();
  }, []);

  async function fetchContracts() {
    const res = await fetch('/api/contracts');
    if (res.ok) setContracts(await res.json());
    setLoading(false);
  }

  async function handleDuplicate(id: string, title: string) {
    if (!confirm(`Duplicate "${title}"?`)) return;
    const res = await fetch(`/api/contracts/${id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const { id: newId } = await res.json();
      router.push(`/contracts/${newId}`);
    } else {
      toast.error('Failed to duplicate');
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"?`)) return;
    await fetch(`/api/contracts/${id}`, { method: 'DELETE' });
    fetchContracts();
  }

  function handleShare(slug: string) {
    const url = `${window.location.origin}/c/${slug}`;
    navigator.clipboard.writeText(url);
    setCopied(slug);
    setTimeout(() => setCopied(null), 2000);
  }

  const filtered = useMemo(() => {
    return contracts.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.client_name.toLowerCase().includes(q) ||
          c.project_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [contracts, search, statusFilter]);

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-500/20 text-gray-400',
    sent: 'bg-blue-500/20 text-blue-400',
    signed: 'bg-emerald-500/20 text-emerald-400',
    active: 'bg-[var(--gold)]/20 text-[var(--gold)]',
    completed: 'bg-teal-500/20 text-teal-400',
    cancelled: 'bg-red-500/20 text-red-400',
  };

  return (
    <div className="min-h-screen bg-[var(--navy)]">
      <PortalHeader activeTab="contracts" />

      <main className="max-w-6xl mx-auto px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-white text-xl font-bold">Contracts</h2>
          <button
            onClick={() => router.push('/contracts/new')}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
          >
            <Plus size={16} /> New Contract
          </button>
        </div>

        {/* Search & Filter Bar */}
        {contracts.length > 0 && (
          <div className="flex items-center gap-3 mb-6">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
              <input
                type="text"
                placeholder="Search contracts..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-[var(--gold)]/50"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-[var(--gold)]/50"
            >
              <option value="all">All Status</option>
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="signed">Signed</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <span className="text-xs text-white/30">{filtered.length} of {contracts.length}</span>
          </div>
        )}

        {loading ? (
          <div className="text-white/40 text-center py-20">Loading...</div>
        ) : contracts.length === 0 ? (
          <div className="text-center py-20">
            <FileText size={48} className="mx-auto text-white/20 mb-4" />
            <p className="text-white/40 mb-4">No contracts yet</p>
            <button
              onClick={() => router.push('/contracts/new')}
              className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              Create Your First Contract
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <Search size={48} className="mx-auto text-white/20 mb-4" />
            <p className="text-white/40">No contracts match your search</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {contracts.map((c) => (
              <div
                key={c.id}
                className="bg-white/5 border border-white/10 rounded-xl p-6 hover:border-[var(--gold)]/30 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${statusColors[c.status]}`}>
                    {c.status}
                  </span>
                  {c.total_value && <span className="text-xs text-white/50 font-semibold">{c.total_value}</span>}
                </div>

                <h3 className="text-white font-bold text-lg mb-1">{c.title}</h3>
                {c.client_name && <p className="text-white/40 text-sm mb-1">{c.client_name}</p>}
                {c.project_name && <p className="text-white/30 text-sm mb-4">{c.project_name}</p>}

                <div className="flex items-center flex-wrap gap-1.5 pt-3 border-t border-white/5">
                  <button
                    onClick={() => router.push(`/contracts/${c.id}`)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] text-white/60 hover:text-white bg-white/5 rounded-md transition-colors"
                  >
                    <FileText size={11} /> Edit
                  </button>
                  <button
                    onClick={() => router.push(`/contract-preview/${c.id}`)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] text-white/60 hover:text-white bg-white/5 rounded-md transition-colors"
                  >
                    <Eye size={11} /> Preview
                  </button>
                  <button
                    onClick={() => handleDuplicate(c.id, c.title)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] text-white/60 hover:text-white bg-white/5 rounded-md transition-colors"
                    title="Duplicate"
                  >
                    <Copy size={11} />
                  </button>
                  {c.slug && (
                    <>
                      <button
                        onClick={() => window.open(`/c/${c.slug}`, '_blank')}
                        className="flex items-center gap-1 px-2 py-1 text-[11px] text-emerald-400/60 hover:text-emerald-400 bg-emerald-500/5 rounded-md transition-colors"
                      >
                        <ExternalLink size={11} /> View
                      </button>
                      <button
                        onClick={() => handleShare(c.slug!)}
                        className={`flex items-center gap-1 px-2 py-1 text-[11px] rounded-md transition-colors ${
                          copied === c.slug
                            ? 'text-emerald-400 bg-emerald-500/10'
                            : 'text-blue-400/60 hover:text-blue-400 bg-blue-500/5'
                        }`}
                        title={copied === c.slug ? 'Copied!' : 'Copy link'}
                      >
                        <Share2 size={11} /> {copied === c.slug ? 'Copied!' : 'Share'}
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleDelete(c.id, c.title)}
                    className="flex items-center px-2 py-1 text-[11px] text-red-400/40 hover:text-red-400 bg-white/5 rounded-md transition-colors ml-auto"
                  >
                    <Trash2 size={11} />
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
