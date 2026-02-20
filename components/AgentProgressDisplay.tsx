'use client';

import { useEffect, useState } from 'react';
import { Brain, CheckCircle, AlertTriangle, Loader2, Sparkles, Search, PenLine, ShieldCheck } from 'lucide-react';
import AgentConversationFeed from '@/components/AgentConversationFeed';
import type { InternalLogEntry } from '@/components/AgentConversationFeed';

export interface AgentRun {
  status: 'thinking' | 'strategizing' | 'writing' | 'reviewing' | 'done' | 'failed';
  current_step: string | null;
  needs_human_review: boolean;
  internal_log?: InternalLogEntry[] | null;
}

interface Stage {
  key: AgentRun['status'] | '_queued';
  label: string;
  sublabel: string;
  icon: React.ReactNode;
}

const STAGES: Stage[] = [
  {
    key: 'thinking',
    label: 'Researching',
    sublabel: 'Pulling client & org context',
    icon: <Search size={14} />,
  },
  {
    key: 'strategizing',
    label: 'Strategizing',
    sublabel: 'Building positioning & angle',
    icon: <Brain size={14} />,
  },
  {
    key: 'writing',
    label: 'Drafting',
    sublabel: 'Writing your proposal',
    icon: <PenLine size={14} />,
  },
  {
    key: 'reviewing',
    label: 'Reviewing',
    sublabel: 'Quality check by AI reviewer',
    icon: <ShieldCheck size={14} />,
  },
  {
    key: 'done',
    label: 'Complete',
    sublabel: 'Redirecting to editor…',
    icon: <Sparkles size={14} />,
  },
];

const STATUS_TO_INDEX: Record<string, number> = {
  thinking: 0,
  strategizing: 1,
  writing: 2,
  reviewing: 3,
  done: 4,
  failed: -1, // handled specially
};

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${s.toString().padStart(2, '0')}` : `0:${s.toString().padStart(2, '0')}`;
}

export default function AgentProgressDisplay({ agentRun }: { agentRun: AgentRun }) {
  const { status, current_step, needs_human_review } = agentRun;
  const [elapsed, setElapsed] = useState(0);

  const activeIndex = STATUS_TO_INDEX[status] ?? 0;
  const isDone = status === 'done';
  const isFailed = status === 'failed';

  useEffect(() => {
    if (isDone || isFailed) return;
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isDone, isFailed]);

  return (
    <div className="rounded-2xl border border-[var(--gold)]/30 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-[var(--navy)]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[var(--gold)]/20 flex items-center justify-center">
            {isFailed ? (
              <AlertTriangle size={16} className="text-red-400" />
            ) : isDone ? (
              <CheckCircle size={16} className="text-emerald-400" />
            ) : (
              <Brain size={16} className="text-[var(--gold)] animate-pulse" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-tight">
              {isFailed ? 'Generation Failed' : isDone ? 'Proposal Ready' : 'Generating with Boots'}
            </p>
            <p className="text-[11px] text-white/50 leading-tight mt-0.5">
              {isFailed
                ? 'Something went wrong'
                : isDone
                ? 'Opening editor…'
                : 'AI agents are working on your proposal'}
            </p>
          </div>
        </div>
        {!isDone && !isFailed && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-white/60 tabular-nums">{formatElapsed(elapsed)}</span>
            <Loader2 size={14} className="text-[var(--gold)] animate-spin" />
          </div>
        )}
        {isDone && (
          <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-medium">
            <CheckCircle size={14} />
            Done
          </div>
        )}
      </div>

      {/* Pipeline stages */}
      <div className="px-5 py-4 space-y-1">
        {STAGES.map((stage, index) => {
          const isActive = !isFailed && index === activeIndex;
          const isComplete = !isFailed && index < activeIndex;
          const isFutureStage = isFailed ? index > activeIndex : index > activeIndex;
          const isFailedStage = isFailed && index === Math.max(0, activeIndex === -1 ? 0 : activeIndex);

          return (
            <div
              key={stage.key}
              className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition-all ${
                isActive
                  ? 'bg-[var(--navy)]/5 border border-[var(--navy)]/10'
                  : isComplete
                  ? 'opacity-70'
                  : isFailedStage
                  ? 'bg-red-50 border border-red-100'
                  : 'opacity-30'
              }`}
            >
              {/* Stage indicator */}
              <div className="mt-0.5 flex-shrink-0">
                {isComplete ? (
                  <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center">
                    <CheckCircle size={13} className="text-emerald-600" />
                  </div>
                ) : isActive ? (
                  <div className="w-6 h-6 rounded-full bg-[var(--navy)] flex items-center justify-center">
                    <span className="text-[var(--gold)]">{stage.icon}</span>
                  </div>
                ) : isFailedStage ? (
                  <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center">
                    <AlertTriangle size={13} className="text-red-500" />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full border-2 border-gray-200 flex items-center justify-center">
                    <span className="text-gray-300">{stage.icon}</span>
                  </div>
                )}
              </div>

              {/* Stage text */}
              <div className="flex-1 min-w-0">
                <p
                  className={`text-sm font-semibold leading-tight ${
                    isComplete
                      ? 'text-emerald-700'
                      : isActive
                      ? 'text-[var(--navy)]'
                      : isFailedStage
                      ? 'text-red-700'
                      : 'text-gray-400'
                  }`}
                >
                  {stage.label}
                </p>
                {/* Show current_step under active stage; otherwise show sublabel */}
                {isActive && current_step ? (
                  <p className="text-xs text-[var(--navy)]/60 mt-0.5 leading-snug">{current_step}</p>
                ) : (
                  <p
                    className={`text-xs mt-0.5 leading-snug ${
                      isComplete ? 'text-emerald-600/70' : isFutureStage ? 'text-gray-300' : 'text-gray-400'
                    }`}
                  >
                    {isFailedStage ? 'Failed at this stage' : stage.sublabel}
                  </p>
                )}
              </div>

              {/* Right side indicator */}
              <div className="flex-shrink-0 mt-1">
                {isActive && !isDone && (
                  <Loader2 size={13} className="text-[var(--gold)] animate-spin" />
                )}
                {isComplete && (
                  <span className="text-[10px] font-medium text-emerald-600 uppercase tracking-wide">done</span>
                )}
                {isFutureStage && !isFailedStage && (
                  <span className="text-[10px] text-gray-300 uppercase tracking-wide">soon</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Agent conversation feed */}
      {agentRun.internal_log && agentRun.internal_log.length > 0 && (
        <div className="px-5 pb-4">
          <AgentConversationFeed entries={agentRun.internal_log} />
        </div>
      )}

      {/* Human review banner */}
      {needs_human_review && isDone && (
        <div className="mx-5 mb-4 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
          <AlertTriangle size={15} className="flex-shrink-0 mt-0.5 text-amber-500" />
          <span>
            <strong>Review recommended:</strong> Boots built the best draft it could — check pricing
            and technical sections carefully before sending.
          </span>
        </div>
      )}
    </div>
  );
}
