'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, ArrowLeft, Zap, CheckCircle, AlertTriangle, UserCheck, StopCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { createBrowserClient } from '@/lib/supabase';
import AgentConversationFeed from '@/components/AgentConversationFeed';
import StrategyCopilotChat from '@/components/StrategyCopilotChat';
import { BootsAvatarMark } from '@/components/BootsLogo';
import type { InternalLogEntry } from '@/components/AgentConversationFeed';

interface StrategyOutput {
  positioning: string;
  key_themes: string[];
  pricing_strategy: string;
  risks_to_address: string[];
  tone: string;
}

interface AgentRun {
  status: 'thinking' | 'strategizing' | 'awaiting_strategy_approval' | 'writing' | 'reviewing' | 'done' | 'failed';
  current_step: string | null;
  needs_human_review: boolean;
  internal_log: InternalLogEntry[] | null;
  failed_step?: string | null;
  cached_writer_output?: Record<string, unknown> | null;
  strategy_output?: StrategyOutput | null;
  approved_strategy?: StrategyOutput | null;
}

interface Client {
  id: string;
  name: string;
}

const STAGES = [
  { key: 'thinking', label: 'Research', icon: null },
  { key: 'strategizing', label: 'Strategy', icon: null },
  { key: 'awaiting_strategy_approval', label: 'Your Review', icon: <UserCheck size={11} /> },
  { key: 'writing', label: 'Drafting', icon: null },
  { key: 'reviewing', label: 'Review', icon: null },
  { key: 'done', label: 'Done', icon: null },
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

const SECTION_NAMES = [
  { key: 'executive_summary', label: 'Summary' },
  { key: 'problem_section', label: 'Problem' },
  { key: 'features', label: 'Features' },
  { key: 'architecture', label: 'Architecture' },
  { key: 'tech_stack', label: 'Tech Stack' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'pricing', label: 'Pricing' },
  { key: 'about_section', label: 'About' },
  { key: 'next_steps', label: 'Next Steps' },
];

const STATUS_TO_INDEX: Record<string, number> = {
  thinking: 0,
  strategizing: 1,
  awaiting_strategy_approval: 2,
  writing: 3,
  reviewing: 4,
  done: 5,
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
  const [clientNameForGen, setClientNameForGen] = useState<string>('');
  const [agentRun, setAgentRun] = useState<AgentRun | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [_commentaryIndex, setCommentaryIndex] = useState(0);
  const [lastLogCount, setLastLogCount] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [stoppedByUser, setStoppedByUser] = useState(false);

  // Cycle commentary every 8 seconds during generating phase when no new logs
  useEffect(() => {
    if (phase !== 'generating') return;
    if (agentRun?.status === 'done' || agentRun?.status === 'failed' || agentRun?.status === 'awaiting_strategy_approval') return;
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

  // Elapsed timer while generating (pauses during strategy approval)
  useEffect(() => {
    if (phase !== 'generating') return;
    if (agentRun?.status === 'done' || agentRun?.status === 'failed' || agentRun?.status === 'awaiting_strategy_approval') return;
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
      // Note: awaiting_strategy_approval does NOT stop polling — we keep listening
      // so we can detect when the pipeline resumes after user approval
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
      setClientNameForGen(client.name);
      setAgentRun({ status: 'thinking', current_step: 'Dispatching agents…', needs_human_review: false, internal_log: null });
      setPhase('generating');
    } catch {
      toast.error('Failed to start generation');
      setSubmitting(false);
    }
  }

  async function handleStop() {
    if (!proposalId || stopping) return;
    setStopping(true);
    try {
      const res = await fetch(`/api/brain/stop/${proposalId}`, { method: 'POST' });
      if (res.ok) {
        setStoppedByUser(true);
        toast.success('Generation stopped.');
        setAgentRun((prev) => prev ? { ...prev, status: 'failed', current_step: 'Stopped by user.' } : prev);
      } else {
        toast.error('Failed to stop generation.');
      }
    } catch {
      toast.error('Failed to stop generation.');
    } finally {
      setStopping(false);
    }
  }

  const activeIndex = agentRun ? (STATUS_TO_INDEX[agentRun.status] ?? 0) : 0;
  const isDone = agentRun?.status === 'done';
  const isFailed = agentRun?.status === 'failed';
  const isAwaitingApproval = agentRun?.status === 'awaiting_strategy_approval';
  const isActivelyGenerating = phase === 'generating' && !isDone && !isFailed && !isAwaitingApproval;

  // Build narration messages from internal_log for the right panel
  const narrationMessages = (agentRun?.internal_log ?? []).reduce<string[]>((msgs, entry) => {
    const text = entry.message || '';
    if (!text) return msgs;
    // Skip duplicate consecutive messages
    if (msgs.length > 0 && msgs[msgs.length - 1] === text) return msgs;
    // Skip raw strategy dumps (too long for narration) — copilot will present these
    if (text.length > 200) {
      const short = text.slice(0, 150).trimEnd() + '...';
      msgs.push(short);
    } else {
      msgs.push(text);
    }
    return msgs;
  }, []);

  // ─── Phase 2: Generating (Split-Screen) ────────────────────────────────────
  if (phase === 'generating') {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        {/* Header bar */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              isFailed ? 'bg-red-50'
                : isDone ? 'bg-emerald-50'
                : isAwaitingApproval ? 'bg-[var(--navy)]/10'
                : 'bg-[var(--gold)]/10'
            }`}>
              {isFailed ? (
                <AlertTriangle size={16} className="text-red-500" />
              ) : isDone ? (
                <CheckCircle size={16} className="text-emerald-600" />
              ) : isAwaitingApproval ? (
                <UserCheck size={16} className="text-[var(--navy)]" />
              ) : (
                <Zap size={16} className="text-[var(--gold-dark)] animate-pulse" />
              )}
            </div>
            <span className="text-[var(--navy)] font-semibold text-sm">
              {isFailed ? (stoppedByUser ? 'Generation Stopped' : 'Generation Failed')
                : isDone ? 'Proposal Ready'
                : isAwaitingApproval ? 'Review Strategy'
                : 'Boots is working...'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-mono text-gray-500 tabular-nums">{formatElapsed(elapsed)}</span>
            {isActivelyGenerating && <Loader2 size={14} className="text-[var(--gold)] animate-spin" />}
            {(isActivelyGenerating || isAwaitingApproval) && (
              <button
                onClick={handleStop}
                disabled={stopping}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
              >
                <StopCircle size={13} />
                {stopping ? 'Stopping...' : 'Stop'}
              </button>
            )}
          </div>
        </div>

        {/* Split-screen content */}
        <div className="flex-1 flex min-h-0">
          {/* LEFT: Agent Pipeline Panel (compact) */}
          <div className="w-[38%] flex flex-col p-4">
            <div className="flex-1 border-2 border-[var(--navy)] rounded-xl overflow-hidden flex flex-col">
              {/* Pipeline header */}
              <div className="px-4 py-2.5 border-b border-gray-100 bg-gray-50/50">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Pipeline</span>
                  <span className="text-[10px] text-gray-400 truncate ml-2">{projectName || 'proposal'}</span>
                </div>
              </div>

              {/* Pipeline stepper pills */}
              <div className="px-4 py-3 border-b border-gray-100">
                <div className="flex items-center gap-2 flex-wrap">
                  {STAGES.map((stage, index) => {
                    const isStageActive = !isFailed && index === activeIndex;
                    const isComplete = (!isFailed && index < activeIndex) || isDone;

                    let pillClass = '';
                    if (isComplete) {
                      pillClass = 'bg-emerald-100 text-emerald-800 border-2 border-emerald-300';
                    } else if (isStageActive) {
                      pillClass = 'bg-[var(--gold)] text-[var(--navy)] border-2 border-[var(--gold-dark)] shadow-sm';
                    } else {
                      pillClass = 'bg-gray-50 text-gray-400 border border-gray-200';
                    }

                    return (
                      <span
                        key={stage.key}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${pillClass}`}
                      >
                        {isComplete && <CheckCircle size={12} />}
                        {!isComplete && isStageActive && <Loader2 size={12} className="animate-spin" />}
                        {!isComplete && !isStageActive && stage.icon}
                        {stage.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Compact agent feed */}
              <div className="flex-1 overflow-y-auto px-3 py-3">
                {/* Initial loading state */}
                {isActivelyGenerating && (!agentRun?.internal_log || agentRun.internal_log.length === 0) && (
                  <div className="flex items-center gap-2 py-2 px-3 text-xs text-gray-500">
                    <Loader2 size={12} className="text-[var(--gold)] animate-spin" />
                    <span>Dispatching agents...</span>
                  </div>
                )}

                {/* Failed state */}
                {isFailed && (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <AlertTriangle size={24} className="text-red-500" />
                    <p className="text-gray-600 text-sm">{stoppedByUser ? 'Generation stopped by you.' : 'Generation failed.'}</p>
                    <div className="flex items-center gap-2">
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
                                toast.error('Failed to resume.');
                                setSubmitting(false);
                                return;
                              }
                              const { proposal_id } = await res.json() as { proposal_id: string };
                              setProposalId(proposal_id);
                              setAgentRun({ status: 'thinking', current_step: 'Resuming from reviewer...', needs_human_review: false, internal_log: null });
                            } catch {
                              toast.error('Failed to resume.');
                              setSubmitting(false);
                            }
                          }}
                          disabled={submitting}
                          className="px-3 py-1.5 bg-[var(--navy)] text-white font-bold rounded-lg text-xs"
                        >
                          {submitting ? 'Resuming...' : 'Resume'}
                        </button>
                      )}
                      <button
                        onClick={() => { setPhase('input'); setAgentRun(null); setProposalId(null); setElapsed(0); setSubmitting(false); }}
                        className="px-3 py-1.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg text-xs"
                      >
                        Try Again
                      </button>
                    </div>
                  </div>
                )}

                {/* Done state */}
                {isDone && proposalId && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle size={14} className="text-emerald-600" />
                      <p className="text-[var(--navy)] font-semibold text-xs">Proposal ready</p>
                    </div>
                    <button
                      onClick={() => router.push(`/edit/${proposalId}`)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg text-xs hover:bg-[var(--gold-dark)] transition-colors"
                    >
                      Open in Editor
                    </button>
                  </div>
                )}

                {/* Compact agent timeline */}
                <AgentConversationFeed entries={agentRun?.internal_log ?? []} isActive={isActivelyGenerating} />
              </div>
            </div>
          </div>

          {/* RIGHT: Boots Copilot Panel */}
          <div className="w-[62%] flex flex-col p-4 pl-0">
            <div className="flex-1 border border-gray-200 rounded-xl overflow-hidden flex flex-col bg-white">
              {/* Copilot header with pipeline progress */}
              <div className="px-5 py-3 border-b border-gray-100">
                <div className="flex items-center gap-3 mb-3">
                  <BootsAvatarMark size={32} />
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Boots</p>
                    <p className="text-[10px] text-gray-500">
                      {isAwaitingApproval ? 'Strategy Copilot' : isDone ? 'Done' : 'Working...'}
                    </p>
                  </div>
                </div>
                {/* Inline pipeline progress */}
                <div className="flex items-center gap-1.5">
                  {STAGES.map((stage, index) => {
                    const isStageActive = !isFailed && index === activeIndex;
                    const isComplete = (!isFailed && index < activeIndex) || isDone;

                    let dotClass = '';
                    let textClass = '';
                    if (isComplete) {
                      dotClass = 'bg-emerald-500';
                      textClass = 'text-emerald-600';
                    } else if (isStageActive) {
                      dotClass = 'bg-[var(--gold)] animate-pulse';
                      textClass = 'text-[var(--navy)] font-bold';
                    } else {
                      dotClass = 'bg-gray-200';
                      textClass = 'text-gray-300';
                    }

                    return (
                      <div key={stage.key} className="flex items-center gap-1.5">
                        {index > 0 && (
                          <div className={`w-4 h-0.5 ${isComplete ? 'bg-emerald-300' : 'bg-gray-200'}`} />
                        )}
                        <div className={`w-2.5 h-2.5 rounded-full ${dotClass} shrink-0`} />
                        <span className={`text-[10px] font-semibold ${textClass} whitespace-nowrap`}>
                          {stage.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {isAwaitingApproval && agentRun?.strategy_output && proposalId ? (
                /* Strategy copilot chat — interactive */
                <StrategyCopilotChat
                  strategyOutput={agentRun.strategy_output}
                  clientName={clientNameForGen}
                  proposalId={proposalId}
                  onApproved={() => {
                    // Pipeline will resume — Realtime subscription will pick up the status change
                  }}
                />
              ) : (
                /* Live narration from Boots — shows what agents are doing */
                <>
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                    {narrationMessages.map((msg, i) => (
                      <div key={i} className="flex gap-3 justify-start animate-fade-in">
                        <BootsAvatarMark size={28} />
                        <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-gray-100 text-gray-900 px-4 py-2.5 text-sm leading-relaxed">
                          {msg}
                        </div>
                      </div>
                    ))}

                    {/* Typing indicator when actively working */}
                    {isActivelyGenerating && (
                      <div className="flex gap-3 justify-start">
                        <BootsAvatarMark size={28} />
                        <div className="bg-gray-100 rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    )}

                    {/* Done state in narration */}
                    {isDone && (
                      <div className="flex gap-3 justify-start">
                        <BootsAvatarMark size={28} />
                        <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 text-sm leading-relaxed">
                          Your proposal is ready. Open it in the editor to review and send.
                        </div>
                      </div>
                    )}

                    {/* Failed state in narration */}
                    {isFailed && (
                      <div className="flex gap-3 justify-start">
                        <BootsAvatarMark size={28} />
                        <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-red-50 border border-red-200 text-red-800 px-4 py-2.5 text-sm leading-relaxed">
                          {stoppedByUser
                            ? 'Generation was stopped. Use the pipeline panel on the left to start a new run.'
                            : 'Something went wrong during generation. Use the pipeline panel on the left to retry.'}
                        </div>
                      </div>
                    )}

                    {/* Writing phase status with section progress */}
                    {agentRun?.status === 'writing' && (() => {
                      // Extract section progress from internal_log
                      const sectionEntries = (agentRun.internal_log ?? []).filter(
                        (entry): entry is InternalLogEntry & { section_key: string } =>
                          typeof entry === 'object' && entry !== null && 'section_key' in entry
                      );
                      const sectionsStarted = sectionEntries.length;
                      const latestSection = sectionEntries.length > 0
                        ? sectionEntries[sectionEntries.length - 1].message
                        : null;

                      return (
                        <div className="flex gap-3 justify-start">
                          <BootsAvatarMark size={28} />
                          <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--navy)]/5 border border-[var(--navy)]/10 text-[var(--navy)] px-4 py-3 text-sm leading-relaxed">
                            <div className="flex items-center gap-2 mb-2">
                              <Loader2 size={14} className="animate-spin shrink-0" />
                              <span className="font-medium">
                                {sectionsStarted > 0
                                  ? `Writing proposal (${sectionsStarted}/9 sections)...`
                                  : 'Writing your proposal now...'}
                              </span>
                            </div>
                            {sectionsStarted > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-1">
                                {SECTION_NAMES.map((sec) => {
                                  const isStarted = sectionEntries.some(
                                    (e) => 'section_key' in e && e.section_key === sec.key
                                  );
                                  return (
                                    <span
                                      key={sec.key}
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all duration-300 ${
                                        isStarted
                                          ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                          : 'bg-gray-100 text-gray-400 border border-gray-200'
                                      }`}
                                    >
                                      {isStarted && <CheckCircle size={9} />}
                                      {sec.label}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            {latestSection && (
                              <p className="text-xs text-gray-500 mt-1.5">{latestSection}</p>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Reviewing phase status */}
                    {agentRun?.status === 'reviewing' && (
                      <div className="flex gap-3 justify-start">
                        <BootsAvatarMark size={28} />
                        <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--navy)]/5 border border-[var(--navy)]/10 text-[var(--navy)] px-4 py-2.5 text-sm leading-relaxed flex items-center gap-2">
                          <Loader2 size={14} className="animate-spin shrink-0" />
                          Reviewing for quality...
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Done CTA pinned to bottom of right panel */}
                  {isDone && proposalId && (
                    <div className="px-5 py-3 border-t border-gray-200">
                      <button
                        onClick={() => router.push(`/edit/${proposalId}`)}
                        className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-xl text-sm hover:bg-[var(--gold-dark)] transition-colors"
                      >
                        Open in Editor
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── Phase 1: Input form ─────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[var(--navy)] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-2xl">
        {/* Logo / icon */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-[var(--gold)]/15 flex items-center justify-center">
            <Zap size={32} className="text-[var(--gold)]" />
          </div>
        </div>

        {/* Heading */}
        <h1 className="text-3xl font-bold text-white text-center mb-2">Generate with Boots</h1>
        <p className="text-gray-400 text-center text-sm mb-10">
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
            className="flex items-center gap-1.5 text-gray-400 hover:text-gray-300 text-sm transition-colors"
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
