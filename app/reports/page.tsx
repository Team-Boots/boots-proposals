'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Eye, ExternalLink, Trash2, Plus, Copy, Share2, Search } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';

interface ReportSummary {
  id: string;
  slug: string | null;
  status: 'draft' | 'published' | 'archived';
  title: string;
  subtitle: string;
  client_name: string;
  author_name: string;
  date: string;
  updated_at: string;
}

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [copied, setCopied] = useState<string | null>(null);
  const router = useRouter();

  const fetchReports = useCallback(async () => {
    const res = await fetch('/api/reports');
    if (res.ok) setReports(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"?`)) return;
    await fetch(`/api/reports/${id}`, { method: 'DELETE' });
    fetchReports();
  }

  async function handleDuplicate(id: string, title: string) {
    if (!confirm(`Duplicate "${title}"?`)) return;
    const res = await fetch(`/api/reports/${id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      const { id: newId } = await res.json();
      router.push(`/reports/${newId}`);
    }
  }

  function handleShare(slug: string) {
    navigator.clipboard.writeText(`${window.location.origin}/r/${slug}`);
    setCopied(slug);
    setTimeout(() => setCopied(null), 2000);
  }

  const filtered = useMemo(() => {
    return reports.filter(r => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return r.title.toLowerCase().includes(q) || r.client_name.toLowerCase().includes(q) || r.author_name.toLowerCase().includes(q);
      }
      return true;
    });
  }, [reports, search, statusFilter]);

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-600',
    published: 'bg-emerald-50 text-emerald-700',
    archived: 'bg-gray-100 text-gray-500',
  };

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="reports" />

      <main className="max-w-6xl mx-auto px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-gray-900 text-xl font-bold">Reports</h2>
          <button
            onClick={() => router.push('/reports/new')}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
          >
            <Plus size={16} /> New Report
          </button>
        </div>

        {reports.length > 0 && (
          <div className="flex items-center gap-3 mb-6">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" placeholder="Search reports..." value={search} onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30" />
            </div>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30">
              <option value="all">All Status</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
            <span className="text-xs text-gray-500">{filtered.length} of {reports.length}</span>
          </div>
        )}

        {loading ? (
          <div className="text-gray-500 text-center py-20">Loading...</div>
        ) : reports.length === 0 ? (
          <div className="text-center py-20">
            <FileText size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-900 mb-4">No reports yet</p>
            <button onClick={() => router.push('/reports/new')}
              className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors">
              Create Your First Report
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <Search size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-900">No reports match your search</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(r => (
              <div key={r.id} className="bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all">
                <div className="flex items-start justify-between mb-3">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${statusColors[r.status]}`}>{r.status}</span>
                  <span className="text-xs text-gray-500">{r.date}</span>
                </div>
                <h3 className="text-gray-900 font-bold text-lg mb-1">{r.title}</h3>
                {r.client_name && <p className="text-gray-900 text-sm mb-1">{r.client_name}</p>}
                {r.author_name && <p className="text-gray-500 text-sm mb-1">by {r.author_name}</p>}
                {r.subtitle && <p className="text-gray-500 text-sm line-clamp-2 mb-4">{r.subtitle}</p>}

                <div className="flex items-center flex-wrap gap-1.5 pt-3 border-t border-gray-100">
                  <button onClick={() => router.push(`/reports/${r.id}`)} className="flex items-center gap-1 px-2 py-1 text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors">
                    <FileText size={11} /> Edit
                  </button>
                  <button onClick={() => router.push(`/report-preview/${r.id}`)} className="flex items-center gap-1 px-2 py-1 text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors">
                    <Eye size={11} /> Preview
                  </button>
                  <button onClick={() => handleDuplicate(r.id, r.title)} className="flex items-center gap-1 px-2 py-1 text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors" title="Duplicate">
                    <Copy size={11} />
                  </button>
                  {r.slug && (
                    <>
                      <button onClick={() => window.open(`/r/${r.slug}`, '_blank')} className="flex items-center gap-1 px-2 py-1 text-[11px] text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors">
                        <ExternalLink size={11} /> View
                      </button>
                      <button onClick={() => handleShare(r.slug!)}
                        className={`flex items-center gap-1 px-2 py-1 text-[11px] rounded-md transition-colors ${copied === r.slug ? 'text-emerald-700 bg-emerald-50' : 'text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100'}`}
                        title={copied === r.slug ? 'Copied!' : 'Copy link'}>
                        <Share2 size={11} /> {copied === r.slug ? 'Copied!' : 'Share'}
                      </button>
                    </>
                  )}
                  <button onClick={() => handleDelete(r.id, r.title)} className="flex items-center px-2 py-1 text-[11px] text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors ml-auto">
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
