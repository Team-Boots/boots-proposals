'use client';

import { useEffect, useRef } from 'react';
import { Bot, CheckCircle2, PenLine, ScanSearch, Search, Target, type LucideIcon } from 'lucide-react';

export interface InternalLogEntry {
  agent: string;
  message?: string;
  output?: Record<string, unknown>;
  note?: string;
  gaps?: string[] | null;
  timestamp?: string;
}

interface Props {
  entries: InternalLogEntry[];
}

const AGENT_PERSONAS: Record<string, { Icon: LucideIcon; name: string; color: string; bg: string; border: string }> = {
  context: {
    Icon: Search,
    name: 'RESEARCHER BOOTS',
    color: '#60A5FA',
    bg: 'rgba(96, 165, 250, 0.07)',
    border: 'rgba(96, 165, 250, 0.2)',
  },
  strategist: {
    Icon: Target,
    name: 'STRATEGIST BOOTS',
    color: '#A78BFA',
    bg: 'rgba(167, 139, 250, 0.07)',
    border: 'rgba(167, 139, 250, 0.2)',
  },
  writer: {
    Icon: PenLine,
    name: 'WRITER BOOTS',
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.07)',
    border: 'rgba(52, 211, 153, 0.2)',
  },
  reviewer: {
    Icon: ScanSearch,
    name: 'REVIEWER BOOTS',
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.07)',
    border: 'rgba(251, 191, 36, 0.2)',
  },
  commit: {
    Icon: CheckCircle2,
    name: 'BOOTS',
    color: '#10B981',
    bg: 'rgba(16, 185, 129, 0.1)',
    border: 'rgba(16, 185, 129, 0.3)',
  },
};

function getMessageText(entry: InternalLogEntry): string {
  if (entry.message) return entry.message;

  // Fallbacks for entries without a message field
  if (entry.agent === 'context') {
    if (entry.note === 'cold_start') return 'No prior history on this client. Starting fresh — using neutral tone.';
    return 'Loading client and org context...';
  }
  if (entry.agent === 'strategist' && entry.output) {
    const o = entry.output as { positioning?: string; tone?: string; key_themes?: string[] };
    const parts: string[] = [];
    if (o.positioning) parts.push(o.positioning);
    if (o.tone) parts.push(`Tone: ${o.tone}.`);
    if (o.key_themes?.length) parts.push(`Key themes: ${o.key_themes.join(', ')}.`);
    return parts.join(' ') || 'Strategy locked.';
  }
  if (entry.agent === 'reviewer') {
    if (entry.gaps && entry.gaps.length > 0) {
      return `Found ${entry.gaps.length} gap${entry.gaps.length > 1 ? 's' : ''} to address.`;
    }
    return 'Proposal passed quality check.';
  }
  if (entry.agent === 'commit') return 'Proposal saved. Opening editor...';
  if (entry.note) return entry.note;
  return 'Working...';
}

export default function AgentConversationFeed({ entries }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    if (bottomRef.current && typeof bottomRef.current.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [entries.length]);

  if (!entries || entries.length === 0) return null;

  return (
    <div className="mt-2 space-y-2">
      <p className="text-[10px] font-semibold text-white/30 uppercase tracking-widest px-1 mb-3">
        Live Agent Feed
      </p>

      {entries.map((entry, index) => {
        const persona = AGENT_PERSONAS[entry.agent] ?? {
          Icon: Bot,
          name: entry.agent.toUpperCase(),
          color: '#9CA3AF',
          bg: 'rgba(156, 163, 175, 0.07)',
          border: 'rgba(156, 163, 175, 0.15)',
        };
        const message = getMessageText(entry);

        return (
          <div
            key={index}
            className="rounded-xl px-4 py-3"
            style={{
              backgroundColor: persona.bg,
              border: `1px solid ${persona.border}`,
            }}
          >
            {/* Agent name */}
            <div className="flex items-center gap-1.5 mb-1.5">
              <persona.Icon size={13} style={{ color: persona.color }} className="shrink-0" />
              <span
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: persona.color }}
              >
                {persona.name}
              </span>
            </div>

            {/* Message */}
            <p className="text-sm text-white/80 leading-relaxed">{message}</p>

            {/* Gaps (reviewer feedback) */}
            {entry.gaps && entry.gaps.length > 0 && (
              <ul className="mt-2 space-y-0.5">
                {entry.gaps.map((gap, i) => (
                  <li key={i} className="text-xs text-amber-300/70 flex items-start gap-1.5">
                    <span className="mt-0.5 shrink-0">·</span>
                    <span>{gap}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {/* Scroll anchor */}
      <div ref={bottomRef} />
    </div>
  );
}
