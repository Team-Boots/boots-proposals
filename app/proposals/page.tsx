'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Eye, ExternalLink, Trash2, ArrowRightLeft, BarChart3, Copy, Share2, Search, Brain } from 'lucide-react';
import toast from 'react-hot-toast';
import PortalHeader from '@/components/PortalHeader';
import Onboarding from '@/components/Onboarding';
import BrainGenerateModal from '@/components/BrainGenerateModal';
import AgentProgressDisplay from '@/components/AgentProgressDisplay';
import { createBrowserClient } from '@/lib/supabase';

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

interface AgentRun {
  status: 'thinking' | 'strategizing' | 'writing' | 'reviewing' | 'done' | 'failed';
  current_step: string | null;
  needs_human_review: boolean;
}

interface ClientSummary {
  id: string;
  name: string;
}

export default function DashboardPage() {
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copied, setCopied] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [orgName, setOrgName] = useState('');
  // Brain generation state
  const [brainModalOpen, setBrainModalOpen] = useState(false);
  const [brainLoading, setBrainLoading] = useState(false);
  const [activeAgentRun, setActiveAgentRun] = useState<AgentRun | null>(null);
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const router = useRouter();

  useEffect(() => {
    fetchProposals();
    fetchViewCounts();
    checkOnboarding();
    fetchClients();
  }, []);

  async function checkOnboarding() {
    try {
      const res = await fetch('/api/org');
      if (res.ok) {
        const org = await res.json();
        setOrgName(org.name || '');
        if (!org.completed_onboarding) {
          setShowOnboarding(true);
        }
      }
    } finally {
      setOnboardingChecked(true);
    }
  }

  async function fetchClients() {
    const res = await fetch('/api/clients');
    if (res.ok) {
      const data = await res.json();
      setClients((data || []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
    }
  }

  async function handleBrainGenerate(data: { client_name: string; requirements_context: string; project_name: string }) {
    setBrainLoading(true);
    setBrainModalOpen(false);

    try {
      const res = await fetch('/api/brain/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || 'Failed to start generation');
        setBrainLoading(false);
        return;
      }

      const { proposal_id } = await res.json();

      // Set up initial status — boots-brain hasn't claimed the job yet
      setActiveAgentRun({ status: 'thinking', current_step: 'Dispatching agents…', needs_human_review: false });

      let finished = false;

      function handleRunUpdate(run: AgentRun) {
        setActiveAgentRun(run);
        if (run.status === 'done') {
          if (finished) return;
          finished = true;
          setBrainLoading(false);
          clearInterval(fallbackInterval);
          supabase.removeChannel(channel);
          setTimeout(() => router.push(`/edit/${proposal_id}`), 1500);
        } else if (run.status === 'failed') {
          if (finished) return;
          finished = true;
          setBrainLoading(false);
          clearInterval(fallbackInterval);
          supabase.removeChannel(channel);
          toast.error('Brain generation failed. Please try again.');
        }
      }

      // Subscribe to Realtime updates on agent_runs for this proposal
      const supabase = createBrowserClient();
      const channel = supabase
        .channel(`agent_run_${proposal_id}`)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .on('postgres_changes' as any, {
            event: '*',
            schema: 'public',
            table: 'agent_runs',
            filter: `proposal_id=eq.${proposal_id}`,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (payload: any) => {
            handleRunUpdate(payload.new as AgentRun);
          }
        )
        .subscribe();

      // Fallback polling — catches Realtime drops and slow cold-start claims.
      // MAX_POLLS × 3s must exceed MAX_AGENT_DURATION_SECONDS (300s on the backend).
      // 110 × 3s = 330s — gives 30s buffer beyond the server-side 300s hard timeout.
      let pollCount = 0;
      const MAX_POLLS = 110;
      const fallbackInterval = setInterval(async () => {
        if (finished) {
          clearInterval(fallbackInterval);
          return;
        }
        pollCount++;
        try {
          const r = await fetch(`/api/brain/status/${proposal_id}`);
          if (r.ok) {
            const { agent_run } = await r.json();
            if (agent_run) handleRunUpdate(agent_run as AgentRun);
          }
        } catch {
          // network error — keep polling
        }
        if (pollCount >= MAX_POLLS && !finished) {
          clearInterval(fallbackInterval);
          setActiveAgentRun((prev) =>
            prev
              ? { ...prev, current_step: 'Taking longer than expected. The brain is still working — check back in a moment.' }
              : prev
          );
        }
      }, 3000);
    } catch {
      toast.error('Failed to start generation');
      setBrainLoading(false);
    }
  }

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

  // Show onboarding for new users (after all hooks to avoid React rules violation)
  if (showOnboarding && onboardingChecked) {
    return (
      <Onboarding
        orgName={orgName}
        onComplete={() => setShowOnboarding(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="proposals" />

      <main className="max-w-6xl mx-auto px-8 py-8">
        {/* Brain generation actions */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setBrainModalOpen(true)}
              disabled={brainLoading}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--navy)] text-white rounded-xl text-sm font-medium hover:bg-[var(--navy)]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label="Generate with Brain"
            >
              <Brain size={16} />
              Generate with Brain
            </button>
            <button
              onClick={() => router.push('/new')}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] rounded-xl text-sm font-bold hover:bg-[var(--gold-dark)] transition-colors"
            >
              New Proposal
            </button>
          </div>
        </div>

        {/* Brain generation hero — dominates the viewport while running */}
        {activeAgentRun && (
          <div className="mb-8 max-w-xl">
            <AgentProgressDisplay agentRun={activeAgentRun} />
          </div>
        )}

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
          </div>
        )}

        {loading ? (
          <div className="text-gray-500 text-center py-20">Loading...</div>
        ) : proposals.length === 0 ? (
          <div className="text-center py-20">
            <FileText size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-900 mb-4">No proposals yet</p>
            <button
              onClick={() => router.push('/new')}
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
        ) : (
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
        )}
      </main>

      <BrainGenerateModal
        isOpen={brainModalOpen}
        onClose={() => setBrainModalOpen(false)}
        onSubmit={handleBrainGenerate}
        clients={clients}
        loading={brainLoading}
      />
    </div>
  );
}
