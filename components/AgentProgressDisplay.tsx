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
    label: 'Research',
    sublabel: 'Pulling client & org context',
    icon: <Search size={14} />,
  },
  {
    key: 'strategizing',
    label: 'Strategy',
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
    label: 'Review',
    sublabel: 'Quality check by AI reviewer',
    icon: <ShieldCheck size={14} />,
  },
  {
    key: 'done',
    label: 'Done',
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
  failed: -1,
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
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      {/* Header — clean light style */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
            isFailed ? 'bg-red-50' : isDone ? 'bg-emerald-50' : 'bg-[var(--gold)]/10'
          }`}>
            {isFailed ? (
              <AlertTriangle size={16} className="text-red-500" />
            ) : isDone ? (
              <CheckCircle size={16} className="text-emerald-600" />
            ) : (
              <Brain size={16} className="text-[var(--gold-dark)] animate-pulse" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--navy)] leading-tight">
              {isFailed ? 'Generation Failed' : isDone ? 'Proposal Ready' : 'Generating with Boots'}
            </p>
            <p className="text-[11px] text-gray-400 leading-tight mt-0.5">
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
            <span className="text-xs font-mono text-gray-400 tabular-nums">{formatElapsed(elapsed)}</span>
            <Loader2 size={14} className="text-[var(--gold)] animate-spin" />
          </div>
        )}
        {isDone && (
          <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-medium">
            <CheckCircle size={14} />
            Done
          </div>
        )}
      </div>

      {/* Pipeline stage pills */}
      <div className="px-5 pt-4 pb-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {STAGES.map((stage, index) => {
            const isActive = !isFailed && index === activeIndex;
            const isComplete = !isFailed && index < activeIndex;
            const isFailedStage = isFailed && index === Math.max(0, activeIndex === -1 ? 0 : activeIndex);

            return (
              <div
                key={stage.key}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-[var(--navy)] text-white'
                    : isComplete
                    ? 'bg-emerald-50 text-emerald-700'
                    : isFailedStage
                    ? 'bg-red-50 text-red-600'
                    : 'bg-gray-50 text-gray-400'
                }`}
              >
                {isComplete ? (
                  <CheckCircle size={12} />
                ) : isActive ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : isFailedStage ? (
                  <AlertTriangle size={12} />
                ) : (
                  <span className="opacity-60">{stage.icon}</span>
                )}
                {stage.label}
              </div>
            );
          })}
        </div>

        {/* Active stage description */}
        {!isDone && !isFailed && current_step && (
          <p className="text-sm text-gray-500 mt-3 px-1">{current_step}</p>
        )}
      </div>

      {/* Agent conversation feed — light themed */}
      {agentRun.internal_log && agentRun.internal_log.length > 0 && (
        <div className="px-5 pb-4 max-h-[400px] overflow-y-auto">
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
