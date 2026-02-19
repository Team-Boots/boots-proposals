'use client';

import { Brain, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';

const STATUS_LABELS: Record<string, string> = {
  thinking: 'Researching…',
  strategizing: 'Building strategy…',
  writing: 'Drafting your proposal…',
  reviewing: 'Reviewing quality…',
  done: 'Complete',
  failed: 'Generation failed',
};

interface AgentRun {
  status: 'thinking' | 'strategizing' | 'writing' | 'reviewing' | 'done' | 'failed';
  current_step: string | null;
  needs_human_review: boolean;
}

export default function AgentProgressDisplay({ agentRun }: { agentRun: AgentRun }) {
  const { status, current_step, needs_human_review } = agentRun;
  const isDone = status === 'done';
  const isFailed = status === 'failed';

  return (
    <div className="rounded-2xl border border-[var(--gold)]/20 bg-[var(--navy)]/5 p-5 space-y-3">
      <div className="flex items-center gap-3">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
            isDone ? 'bg-green-100' : isFailed ? 'bg-red-100' : 'bg-[var(--navy)]'
          }`}
        >
          {isDone ? (
            <CheckCircle size={18} className="text-green-600" />
          ) : isFailed ? (
            <AlertTriangle size={18} className="text-red-500" />
          ) : (
            <Brain size={18} className="text-[var(--gold)] animate-pulse" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900">{STATUS_LABELS[status]}</p>
          {current_step && (
            <p className="text-xs text-gray-500 mt-0.5 truncate">{current_step}</p>
          )}
        </div>
        {!isDone && !isFailed && (
          <Loader2 size={16} className="flex-shrink-0 text-[var(--gold)] animate-spin" />
        )}
      </div>

      {needs_human_review && isDone && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
          <AlertTriangle size={16} className="flex-shrink-0 mt-0.5 text-amber-500" />
          <span>
            <strong>Review recommended:</strong> Boots generated the best draft it could.
            Please review the pricing and technical sections carefully.
          </span>
        </div>
      )}
    </div>
  );
}
