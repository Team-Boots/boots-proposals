'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Eye, ExternalLink, Trash2, ArrowRightLeft, BarChart3 } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';

interface ProposalSummary {
  id: string;
  slug: string | null;
  status: 'draft' | 'published' | 'archived';
  project_name: string;
  client_name: string;
  subtitle: string;
  date: string;
  updated_at: string;
}

export default function DashboardPage() {
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchProposals();
    fetchViewCounts();
  }, []);

  async function fetchProposals() {
    const res = await fetch('/api/proposals');
    if (res.ok) {
      setProposals(await res.json());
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

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"?`)) return;
    await fetch(`/api/proposals/${id}`, { method: 'DELETE' });
    fetchProposals();
  }

  async function handleConvertToContract(id: string, name: string) {
    if (!confirm(`Create a contract from "${name}"?`)) return;
    const res = await fetch(`/api/proposals/${id}/convert`, { method: 'POST' });
    if (res.ok) {
      const { contract_id } = await res.json();
      router.push(`/contracts/${contract_id}`);
    } else {
      alert('Failed to create contract');
    }
  }

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-500/20 text-gray-400',
    published: 'bg-emerald-500/20 text-emerald-400',
    archived: 'bg-gray-600/20 text-gray-500',
  };

  return (
    <div className="min-h-screen bg-[var(--navy)]">
      <PortalHeader activeTab="proposals" />

      <main className="max-w-6xl mx-auto px-8 py-8">
        {loading ? (
          <div className="text-white/40 text-center py-20">Loading...</div>
        ) : proposals.length === 0 ? (
          <div className="text-center py-20">
            <FileText size={48} className="mx-auto text-white/20 mb-4" />
            <p className="text-white/40 mb-4">No proposals yet</p>
            <button
              onClick={() => router.push('/new')}
              className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              Create Your First Proposal
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {proposals.map((p) => (
              <div
                key={p.id}
                className="bg-white/5 border border-white/10 rounded-xl p-6 hover:border-[var(--gold)]/30 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${statusColors[p.status]}`}>
                      {p.status}
                    </span>
                    {viewCounts[p.id] > 0 && (
                      <span className="flex items-center gap-1 text-[10px] text-blue-400/70 bg-blue-500/10 px-1.5 py-0.5 rounded-full">
                        <BarChart3 size={10} /> {viewCounts[p.id]}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-white/30">{p.date}</span>
                </div>

                <h3 className="text-white font-bold text-lg mb-1">{p.project_name}</h3>
                {p.client_name && (
                  <p className="text-white/40 text-sm mb-2">{p.client_name}</p>
                )}
                <p className="text-white/30 text-sm line-clamp-2 mb-4">{p.subtitle}</p>

                <div className="flex items-center gap-2 pt-3 border-t border-white/5">
                  <button
                    onClick={() => router.push(`/edit/${p.id}`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-white/60 hover:text-white bg-white/5 rounded-lg transition-colors"
                  >
                    <FileText size={12} /> Edit
                  </button>
                  <button
                    onClick={() => router.push(`/preview/${p.id}`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-white/60 hover:text-white bg-white/5 rounded-lg transition-colors"
                  >
                    <Eye size={12} /> Preview
                  </button>
                  <button
                    onClick={() => handleConvertToContract(p.id, p.project_name)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-[var(--gold)]/60 hover:text-[var(--gold)] bg-[var(--gold)]/5 rounded-lg transition-colors"
                    title="Convert to Contract"
                  >
                    <ArrowRightLeft size={12} /> Contract
                  </button>
                  {p.slug && (
                    <button
                      onClick={() => window.open(`/p/${p.slug}`, '_blank')}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-emerald-400/60 hover:text-emerald-400 bg-emerald-500/5 rounded-lg transition-colors"
                    >
                      <ExternalLink size={12} /> View
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(p.id, p.project_name)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-400/40 hover:text-red-400 bg-white/5 rounded-lg transition-colors ml-auto"
                  >
                    <Trash2 size={12} />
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
