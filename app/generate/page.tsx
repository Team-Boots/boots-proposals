'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, ArrowLeft, Zap, CheckCircle, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { createBrowserClient } from '@/lib/supabase';
import AgentConversationFeed from '@/components/AgentConversationFeed';
import type { InternalLogEntry } from '@/components/AgentConversationFeed';

interface AgentRun {
  status: 'thinking' | 'strategizing' | 'writing' | 'reviewing' | 'done' | 'failed';
  current_step: string | null;
  needs_human_review: boolean;
  internal_log: InternalLogEntry[] | null;
  failed_step?: string | null;
  cached_writer_output?: Record<string, unknown> | null;
}

interface Client {
  id: string;
  name: string;
}

const STAGES = [
  { key: 'thinking', label: 'Research' },
  { key: 'strategizing', label: 'Strategy' },
  { key: 'writing', label: 'Drafting' },
  { key: 'reviewing', label: 'Review' },
  { key: 'done', label: 'Done' },
];

const COMMENTARY = [
  'Boots is sniffing out insights about this company...',
  'Fetching the good stuff from the interwebs...',
  'Strategizing the perfect angle...',
  'Crunching numbers and polishing prose...',
  'Building something beautiful...',
  'Connecting the dots across your org brain...',
  'Tailoring every section to this prospect...',
  'Almost there — putting the finishing touches on...',
];

const STATUS_TO_INDEX: Record<string, number> = {
  thinking: 0,
  strategizing: 1,
  writing: 2,
  reviewing: 3,
  done: 4,
  failed: -1,
};

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function GeneratePage() {
  const router = useRouter();

  // Phase 1 state — input form
  const [phase, setPhase] = useState<'input' | 'generating'>('input');
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [requirements, setRequirements] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline new-client creation
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [creatingClient, setCreatingClient] = useState(false);

  // Phase 2 state — agent feed
  const [proposalId, setProposalId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>('');
  const [agentRun, setAgentRun] = useState<AgentRun | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [commentaryIndex, setCommentaryIndex] = useState(0);
  const [lastLogCount, setLastLogCount] = useState(0);

  // Cycle commentary every 8 seconds during generating phase when no new logs
  useEffect(() => {
    if (phase !== 'generating') return;
    if (agentRun?.status === 'done' || agentRun?.status === 'failed') return;
    const timer = setInterval(() => {
      setCommentaryIndex((i) => (i + 1) % COMMENTARY.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [phase, agentRun?.status]);

  // Track when new log entries arrive to reset commentary
  useEffect(() => {
    const count = agentRun?.internal_log?.length ?? 0;
    if (count > lastLogCount) {
      setLastLogCount(count);
      setCommentaryIndex(0);
    }
  }, [agentRun?.internal_log?.length, lastLogCount]);

  // Fetch clients on mount
  useEffect(() => {
    fetch('/api/clients')
      .then((r) => r.ok ? r.json() : [])
      .then((data: Client[]) => setClients(data || []))
      .catch(() => {});
  }, []);

  // Elapsed timer while generating
  useEffect(() => {
    if (phase !== 'generating') return;
    if (agentRun?.status === 'done' || agentRun?.status === 'failed') return;
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [phase, agentRun?.status]);

  const handleRunUpdate = useCallback(
    (run: AgentRun, finished: { current: boolean }, intervalId: { current: ReturnType<typeof setInterval> | null }) => {
      setAgentRun(run);
      if (run.status === 'done') {
        if (finished.current) return;
        finished.current = true;
        if (intervalId.current) clearInterval(intervalId.current);
      } else if (run.status === 'failed') {
        if (finished.current) return;
        finished.current = true;
        if (intervalId.current) clearInterval(intervalId.current);
        toast.error('Brain generation failed. Please try again.');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [proposalId, router]
  );

  // Set up Realtime + polling when phase transitions to 'generating'
  useEffect(() => {
    if (phase !== 'generating' || !proposalId) return;

    const finished = { current: false };
    const intervalId: { current: ReturnType<typeof setInterval> | null } = { current: null };

    const supabase = createBrowserClient();
    const channel = supabase
      .channel(`agent_run_${proposalId}`)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .on('postgres_changes' as any, {
        event: '*',
        schema: 'public',
        table: 'agent_runs',
        filter: `proposal_id=eq.${proposalId}`,
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (payload: any) => {
        handleRunUpdate(payload.new as AgentRun, finished, intervalId);
      })
      .subscribe();

    let pollCount = 0;
    const MAX_POLLS = 110;
    intervalId.current = setInterval(async () => {
      if (finished.current) {
        if (intervalId.current) clearInterval(intervalId.current);
        return;
      }
      pollCount++;
      try {
        const r = await fetch(`/api/brain/status/${proposalId}`);
        if (r.ok) {
          const { agent_run, brain_status } = await r.json();
          if (agent_run) {
            handleRunUpdate(agent_run as AgentRun, finished, intervalId);
          } else if (brain_status === 'failed') {
            // brain_status failed but no agent_run (or agent_run update also failed)
            handleRunUpdate(
              { status: 'failed', current_step: 'Generation failed. Please try again.', needs_human_review: false, internal_log: null },
              finished,
              intervalId,
            );
          }
        }
      } catch {
        // network error — keep polling
      }
      if (pollCount >= MAX_POLLS && !finished.current) {
        if (intervalId.current) clearInterval(intervalId.current);
        setAgentRun((prev) =>
          prev
            ? { ...prev, current_step: 'Taking longer than expected. The brain is still working — check back in a moment.' }
            : prev
        );
      }
    }, 3000);

    return () => {
      finished.current = true;
      if (intervalId.current) clearInterval(intervalId.current);
      supabase.removeChannel(channel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, proposalId]);

  async function handleCreateClient() {
    const name = newClientName.trim();
    if (!name || creatingClient) return;
    setCreatingClient(true);
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        const created: Client = await res.json();
        setClients((prev) => [...prev, created]);
        setSelectedClientId(created.id);
        setShowNewClient(false);
        setNewClientName('');
      } else {
        toast.error('Failed to create client');
      }
    } finally {
      setCreatingClient(false);
    }
  }

  async function handleSubmit() {
    if (!selectedClientId || submitting) return;
    const client = clients.find((c) => c.id === selectedClientId);
    if (!client) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/brain/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: client.name,
          requirements_context: requirements.trim(),
          project_name: `${client.name} Proposal`,
          website_url: websiteUrl.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error((err as { error?: string }).error || 'Failed to start generation');
        setSubmitting(false);
        return;
      }

      const { proposal_id } = await res.json() as { proposal_id: string };
      setProposalId(proposal_id);
      setProjectName(`${client.name} Proposal`);
      setAgentRun({ status: 'thinking', current_step: 'Dispatching agents…', needs_human_review: false, internal_log: null });
      setPhase('generating');
    } catch {
      toast.error('Failed to start generation');
      setSubmitting(false);
    }
  }

  const activeIndex = agentRun ? (STATUS_TO_INDEX[agentRun.status] ?? 0) : 0;
  const isDone = agentRun?.status === 'done';
  const isFailed = agentRun?.status === 'failed';

  // ─── Phase 2: Generating ─────────────────────────────────────────────────────
  if (phase === 'generating') {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex flex-col">
        {/* Header bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              isFailed ? 'bg-red-50' : isDone ? 'bg-emerald-50' : 'bg-[var(--gold)]/10'
            }`}>
              {isFailed ? (
                <AlertTriangle size={16} className="text-red-500" />
              ) : isDone ? (
                <CheckCircle size={16} className="text-emerald-600" />
              ) : (
                <Zap size={16} className="text-[var(--gold-dark)] animate-pulse" />
              )}
            </div>
            <span className="text-[var(--navy)] font-semibold text-sm">
              {isFailed ? 'Generation Failed' : isDone ? 'Proposal Ready' : 'Boots is working...'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono text-gray-500 tabular-nums">{formatElapsed(elapsed)}</span>
            {!isDone && !isFailed && <Loader2 size={14} className="text-[var(--gold)] animate-spin" />}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 max-w-4xl mx-auto w-full">
          {/* Pipeline stepper — compact horizontal pills */}
          <div className="flex items-center gap-2 flex-wrap mb-6">
            {STAGES.map((stage, index) => {
              const isActive = !isFailed && index === activeIndex;
              const isComplete = !isFailed && index < activeIndex || isDone;

              let pillClass = '';
              if (isComplete) {
                pillClass = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
              } else if (isActive) {
                pillClass = 'bg-[var(--navy)] text-white border border-[var(--navy)]';
              } else {
                pillClass = 'bg-gray-100 text-gray-400 border border-gray-200';
              }

              return (
                <span
                  key={stage.key}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold ${pillClass}`}
                >
                  {isComplete && <CheckCircle size={11} />}
                  {stage.label}
                </span>
              );
            })}
          </div>

          {/* Current step text */}
          {agentRun?.current_step && !isDone && !isFailed && (
            <p className="text-[var(--navy)] text-base font-medium mb-2">{agentRun.current_step}</p>
          )}

          {/* Pulsing spinner when no log entries yet */}
          {!isDone && !isFailed && (!agentRun?.internal_log || agentRun.internal_log.length === 0) && (
            <div className="flex items-center gap-3 mb-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--gold)] animate-bounce [animation-delay:0ms]" />
                <span className="w-2 h-2 rounded-full bg-[var(--gold)] animate-bounce [animation-delay:150ms]" />
                <span className="w-2 h-2 rounded-full bg-[var(--gold)] animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          )}

          {/* Entertaining commentary */}
          {!isDone && !isFailed && (
            <p
              key={commentaryIndex}
              className="text-gray-500 text-sm italic mb-4 animate-fade-in"
            >
              {COMMENTARY[commentaryIndex]}
            </p>
          )}

          {/* Failed state */}
          {isFailed && (
            <div className="mb-6 flex flex-col items-center gap-4 py-8 text-center">
              <AlertTriangle size={32} className="text-red-500" />
              <p className="text-gray-600 text-sm">Generation failed. Please try again.</p>
              <div className="flex items-center gap-3">
                {agentRun?.failed_step === 'reviewer' && agentRun?.cached_writer_output && proposalId && (
                  <button
                    onClick={async () => {
                      setSubmitting(true);
                      setElapsed(0);
                      try {
                        const client = clients.find((c) => c.id === selectedClientId);
                        if (!client) return;
                        const res = await fetch('/api/brain/generate', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            client_name: client.name,
                            requirements_context: requirements.trim(),
                            project_name: `${client.name} Proposal`,
                            website_url: websiteUrl.trim() || undefined,
                            resume_from: 'reviewer',
                            source_proposal_id: proposalId,
                          }),
                        });
                        if (!res.ok) {
                          toast.error('Failed to resume. Try a full regeneration.');
                          setSubmitting(false);
                          return;
                        }
                        const { proposal_id } = await res.json() as { proposal_id: string };
                        setProposalId(proposal_id);
                        setAgentRun({ status: 'thinking', current_step: 'Resuming from reviewer…', needs_human_review: false, internal_log: null });
                        setPhase('generating');
                      } catch {
                        toast.error('Failed to resume.');
                        setSubmitting(false);
                      }
                    }}
                    disabled={submitting}
                    className="px-5 py-2 bg-[var(--navy)] text-white font-bold rounded-xl text-sm hover:bg-[var(--navy)]/90 transition-colors disabled:opacity-40"
                  >
                    {submitting ? 'Resuming…' : 'Resume from Reviewer'}
                  </button>
                )}
                <button
                  onClick={() => {
                    setPhase('input');
                    setAgentRun(null);
                    setProposalId(null);
                    setElapsed(0);
                    setSubmitting(false);
                  }}
                  className="px-5 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-xl text-sm hover:bg-[var(--gold-dark)] transition-colors"
                >
                  Try Again
                </button>
              </div>
            </div>
          )}

          {/* Done — summary card with CTA */}
          {isDone && proposalId && (
            <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-5">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                  <CheckCircle size={18} className="text-emerald-600" />
                </div>
                <div>
                  <p className="text-[var(--navy)] font-semibold text-sm leading-tight">Proposal ready</p>
                  <p className="text-emerald-700 text-xs mt-0.5">{projectName}</p>
                </div>
              </div>

              {agentRun?.needs_human_review && (
                <div className="mb-4 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 text-xs text-amber-800">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    <strong>Review recommended:</strong> Boots built the best draft it could — check pricing and technical sections before sending.
                  </span>
                </div>
              )}

              <button
                onClick={() => router.push(`/edit/${proposalId}`)}
                className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-xl text-sm hover:bg-[var(--gold-dark)] transition-colors"
              >
                Open in Editor →
              </button>
            </div>
          )}

          {/* Human review banner (in-progress state — before done) */}
          {agentRun?.needs_human_review && !isDone && !isFailed && (
            <div className="mb-4 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
              <AlertTriangle size={15} className="flex-shrink-0 mt-0.5 text-amber-500" />
              <span>Review recommended after generation completes.</span>
            </div>
          )}

          {/* Agent conversation feed */}
          <AgentConversationFeed entries={agentRun?.internal_log ?? []} />
        </div>
      </div>
    );
  }

  // ─── Phase 1: Input form ─────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-2xl">
        {/* Logo / icon */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-[var(--gold)]/10 flex items-center justify-center">
            <Zap size={32} className="text-[var(--gold-dark)]" />
          </div>
        </div>

        {/* Heading */}
        <h1 className="text-3xl font-bold text-[var(--navy)] text-center mb-2">Generate with Boots</h1>
        <p className="text-gray-500 text-center text-sm mb-10">
          Tell Boots what you know about the deal. Boots builds the proposal.
        </p>

        {/* Form card */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-6 shadow-sm">
          {/* Client selector */}
          <div>
            <label htmlFor="client-select" className="block text-sm font-medium text-gray-700 mb-1.5">
              Client <span className="text-red-500">*</span>
            </label>
            <select
              id="client-select"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full bg-white border border-gray-200 text-gray-900 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30 disabled:opacity-50"
            >
              <option value="">Select a client...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            {/* Inline new-client creation */}
            {!showNewClient ? (
              <button
                type="button"
                onClick={() => setShowNewClient(true)}
                className="mt-2 text-xs text-gray-400 hover:text-[var(--gold-dark)] transition-colors flex items-center gap-1"
              >
                <span className="text-base leading-none">+</span> Add new client
              </button>
            ) : (
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateClient()}
                  placeholder="Client name..."
                  autoFocus
                  className="flex-1 bg-white border border-gray-200 text-gray-900 rounded-lg px-3 py-1.5 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)]"
                />
                <button
                  type="button"
                  onClick={handleCreateClient}
                  disabled={!newClientName.trim() || creatingClient}
                  className="px-3 py-1.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-lg disabled:opacity-40 transition-colors"
                >
                  {creatingClient ? '...' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowNewClient(false); setNewClientName(''); }}
                  className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Prospect website URL */}
          <div>
            <label htmlFor="website-url" className="block text-sm font-medium text-gray-700 mb-1.5">
              Prospect Website{' '}
              <span className="text-gray-400 font-normal">(optional — Boots will research them)</span>
            </label>
            <input
              id="website-url"
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://johnsonauto.com"
              className="w-full bg-white border border-gray-200 text-gray-900 rounded-xl px-4 py-2.5 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
            />
          </div>

          {/* Requirements textarea */}
          <div>
            <label htmlFor="requirements" className="block text-sm font-medium text-gray-700 mb-1.5">
              What do you know about this deal?{' '}
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="requirements"
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              rows={10}
              placeholder={`Examples: They need a React frontend, no Azure. Budget ~$50k.\nSarah is the VP Engineering and signs off. Timeline is tight — 8 weeks.\nCompeting against two other vendors.`}
              className="w-full bg-white border border-gray-200 text-gray-900 rounded-xl px-4 py-3 text-sm resize-none placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
            />
          </div>
        </div>

        {/* Footer row */}
        <div className="flex items-center justify-between mt-6">
          <Link
            href="/proposals"
            className="flex items-center gap-1.5 text-gray-400 hover:text-gray-600 text-sm transition-colors"
          >
            <ArrowLeft size={14} />
            Proposals
          </Link>

          <button
            onClick={handleSubmit}
            disabled={!selectedClientId || submitting}
            aria-label="Generate with Boots"
            className="flex items-center gap-2 px-5 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-xl text-sm hover:bg-[var(--gold-dark)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Zap size={16} />
            )}
            {submitting ? 'Dispatching agents…' : 'Generate with Boots'}
          </button>
        </div>
      </div>
    </div>
  );
}
