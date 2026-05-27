'use client';

import { useEffect, useRef } from 'react';
import { Bot, CheckCircle2, Globe, Loader2, PenLine, ScanSearch, Search, Target, type LucideIcon } from 'lucide-react';

export interface InternalLogEntry {
  agent: string;
  message?: string;
  output?: Record<string, unknown>;
  note?: string;
  gaps?: string[] | null;
  timestamp?: string;
  awaiting_approval?: boolean;
  /** Present on streaming writer progress entries — the proposal section key being written */
  section_key?: string;
  /** Present on streaming writer progress entries — count of sections started so far */
  sections_started?: number;
}

interface Props {
  entries: InternalLogEntry[];
  isActive?: boolean;
  // 'light' = white panel (proposal generation), 'dark' = navy panel (Upload Docs Step 2)
  surface?: 'light' | 'dark';
}

const AGENT_PERSONAS: Record<string, { Icon: LucideIcon; name: string; color: string }> = {
  context: { Icon: Search, name: 'Researcher', color: '#2563EB' },
  research: { Icon: Globe, name: 'Scout', color: '#0891B2' },
  strategist: { Icon: Target, name: 'Strategist', color: '#7C3AED' },
  writer: { Icon: PenLine, name: 'Writer', color: '#059669' },
  reviewer: { Icon: ScanSearch, name: 'Reviewer', color: '#D97706' },
  commit: { Icon: CheckCircle2, name: 'Boots', color: '#059669' },
  // Upload Docs Step 2 personas — gold Boots + extract-specific labels so they
  // can drift independently of the proposal-generation feed above.
  boots: { Icon: CheckCircle2, name: 'Boots', color: '#F7B844' },
  researcher_extract: { Icon: Search, name: 'Researcher', color: '#2563EB' },
  strategist_extract: { Icon: Target, name: 'Strategist', color: '#7C3AED' },
  reviewer_extract: { Icon: ScanSearch, name: 'Reviewer', color: '#D97706' },
};

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max).trimEnd() + '...';
}

function getCompactMessage(entry: InternalLogEntry): string {
  if (entry.message) return truncate(entry.message, 120);

  if (entry.agent === 'context') {
    if (entry.note === 'cold_start') return 'No prior history. Starting fresh.';
    return 'Loading client and org context...';
  }
  if (entry.agent === 'strategist' && entry.output) {
    const o = entry.output as { positioning?: string };
    return truncate(o.positioning || 'Strategy locked.', 120);
  }
  if (entry.agent === 'reviewer') {
    if (entry.gaps && entry.gaps.length > 0) {
      return `Found ${entry.gaps.length} gap${entry.gaps.length > 1 ? 's' : ''} to address.`;
    }
    return 'Proposal passed quality check.';
  }
  if (entry.agent === 'commit') return 'Proposal saved.';
  return 'Working...';
}

function deduplicateEntries(entries: InternalLogEntry[]): InternalLogEntry[] {
  const result: InternalLogEntry[] = [];
  for (const entry of entries) {
    const msg = getCompactMessage(entry);
    const prev = result.length > 0 ? getCompactMessage(result[result.length - 1]) : '';
    if (msg !== prev) {
      result.push(entry);
    }
  }
  return result;
}

export default function AgentConversationFeed({ entries, isActive = false, surface = 'light' }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bottomRef.current && typeof bottomRef.current.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [entries.length]);

  if (!entries || entries.length === 0) return null;

  const dedupedEntries = deduplicateEntries(entries);
  const rowHover = surface === 'dark' ? 'hover:bg-white/10' : 'hover:bg-gray-50';
  const messageColor = surface === 'dark' ? 'text-white/90' : 'text-gray-700';

  return (
    <div className="space-y-1">
      {dedupedEntries.map((entry, index) => {
        const persona = AGENT_PERSONAS[entry.agent] ?? {
          Icon: Bot,
          name: entry.agent.charAt(0).toUpperCase() + entry.agent.slice(1),
          color: '#6B7280',
        };
        const message = getCompactMessage(entry);
        const isLast = index === dedupedEntries.length - 1;
        const showSpinner = isLast && isActive && !entry.awaiting_approval;

        return (
          <div
            key={index}
            className={`flex items-start gap-2.5 py-2 px-3 rounded-lg ${rowHover} transition-colors animate-fade-in`}
          >
            {/* Status indicator */}
            <div className="mt-0.5 shrink-0">
              {showSpinner ? (
                <Loader2 size={14} style={{ color: persona.color }} className="animate-spin" />
              ) : (
                <persona.Icon size={14} style={{ color: persona.color }} />
              )}
            </div>

            {/* Content */}
            <div className="min-w-0 flex-1">
              <span
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: persona.color }}
              >
                {persona.name}
              </span>
              <p className={`text-[13px] ${messageColor} leading-snug`}>{message}</p>
            </div>
          </div>
        );
      })}

      <div ref={bottomRef} />
    </div>
  );
}
