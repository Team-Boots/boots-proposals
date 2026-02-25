'use client';

import { useEffect, useRef } from 'react';
import { Bot, CheckCircle2, Globe, PenLine, ScanSearch, Search, Target, type LucideIcon } from 'lucide-react';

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
    name: 'Researcher',
    color: '#2563EB',
    bg: '#FFFFFF',
    border: 'rgba(37, 99, 235, 0.25)',
  },
  research: {
    Icon: Globe,
    name: 'Scout',
    color: '#0891B2',
    bg: '#FFFFFF',
    border: 'rgba(8, 145, 178, 0.25)',
  },
  strategist: {
    Icon: Target,
    name: 'Strategist',
    color: '#7C3AED',
    bg: '#FFFFFF',
    border: 'rgba(124, 58, 237, 0.25)',
  },
  writer: {
    Icon: PenLine,
    name: 'Writer',
    color: '#059669',
    bg: '#FFFFFF',
    border: 'rgba(5, 150, 105, 0.25)',
  },
  reviewer: {
    Icon: ScanSearch,
    name: 'Reviewer',
    color: '#D97706',
    bg: '#FFFFFF',
    border: 'rgba(217, 119, 6, 0.25)',
  },
  commit: {
    Icon: CheckCircle2,
    name: 'Boots',
    color: '#059669',
    bg: '#FFFFFF',
    border: 'rgba(5, 150, 105, 0.30)',
  },
};

function getMessageText(entry: InternalLogEntry): string {
  if (entry.message) return entry.message;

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

  useEffect(() => {
    if (bottomRef.current && typeof bottomRef.current.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [entries.length]);

  if (!entries || entries.length === 0) return null;

  return (
    <div className="mt-2 space-y-2">
      <p className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1 mb-3">
        Live Agent Feed
      </p>

      {entries.map((entry, index) => {
        const persona = AGENT_PERSONAS[entry.agent] ?? {
          Icon: Bot,
          name: entry.agent.charAt(0).toUpperCase() + entry.agent.slice(1),
          color: '#6B7280',
          bg: 'rgba(107, 114, 128, 0.05)',
          border: 'rgba(107, 114, 128, 0.1)',
        };
        const message = getMessageText(entry);

        return (
          <div
            key={index}
            className="rounded-xl px-4 py-3.5 animate-fade-in-up shadow-sm"
            style={{
              backgroundColor: persona.bg,
              border: `1.5px solid ${persona.border}`,
            }}
          >
            {/* Agent name */}
            <div className="flex items-center gap-1.5 mb-1.5">
              <persona.Icon size={14} style={{ color: persona.color }} className="shrink-0" />
              <span
                className="text-[11px] font-extrabold tracking-wider uppercase"
                style={{ color: persona.color }}
              >
                {persona.name}
              </span>
            </div>

            {/* Message */}
            <p className="text-[15px] text-gray-800 leading-relaxed font-medium">{message}</p>

            {/* Gaps (reviewer feedback) */}
            {entry.gaps && entry.gaps.length > 0 && (
              <ul className="mt-2 space-y-0.5">
                {entry.gaps.map((gap, i) => (
                  <li key={i} className="text-xs text-amber-700 flex items-start gap-1.5">
                    <span className="mt-0.5 shrink-0">·</span>
                    <span>{gap}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      <div ref={bottomRef} />
    </div>
  );
}
