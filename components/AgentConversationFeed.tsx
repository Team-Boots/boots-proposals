'use client';

export interface InternalLogEntry {
  agent: string;
  output: Record<string, unknown>;
  note?: string;
  gaps?: string[] | null;
  timestamp?: string;
}

interface Props {
  entries: InternalLogEntry[];
}

function AgentHeader({ label }: { label: string }) {
  return (
    <div className="bg-[var(--navy)] px-4 py-2 rounded-t-xl">
      <span className="text-white text-xs font-semibold">{label}</span>
    </div>
  );
}

function ContextCard({ entry, index }: { entry: InternalLogEntry; index: number }) {
  const intel = entry.output.client_intel as Record<string, unknown> | undefined;
  const hasIntel = intel && Object.keys(intel).length > 0;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <AgentHeader label={`#${index + 1} — Context Agent`} />
      <div className="px-4 py-3 text-sm text-gray-700">
        {hasIntel ? (
          <ul className="space-y-1">
            {Object.keys(intel).map((k) => (
              <li key={k} className="text-xs text-gray-600">
                <span className="font-medium text-gray-800">{k}</span>: loaded
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-gray-400 italic text-xs">Loading context...</p>
        )}
        {entry.note && <p className="mt-2 text-xs text-gray-500">{entry.note}</p>}
      </div>
    </div>
  );
}

function StrategistCard({ entry, index }: { entry: InternalLogEntry; index: number }) {
  const positioning = entry.output.positioning as string | undefined;
  const tone = entry.output.tone as string | undefined;
  const key_themes = entry.output.key_themes as string[] | undefined;
  const pricing_strategy = entry.output.pricing_strategy as string | undefined;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <AgentHeader label={`#${index + 1} — Strategist`} />
      <div className="px-4 py-3 space-y-2 text-sm">
        {positioning && (
          <div>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Positioning</span>
            <p className="text-gray-800 text-sm mt-0.5">{positioning}</p>
          </div>
        )}
        {tone && (
          <div>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Tone</span>
            <p className="text-gray-800 text-sm mt-0.5">{tone}</p>
          </div>
        )}
        {key_themes && key_themes.length > 0 && (
          <div>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Key Themes</span>
            <p className="text-gray-800 text-sm mt-0.5">{key_themes.join(', ')}</p>
          </div>
        )}
        {pricing_strategy && (
          <div>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Pricing Strategy</span>
            <p className="text-gray-800 text-sm mt-0.5">{pricing_strategy}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function WriterCard({ entry, index }: { entry: InternalLogEntry; index: number }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <AgentHeader label={`#${index + 1} — Writer`} />
      <div className="px-4 py-3 text-sm text-gray-700">
        <p className="text-gray-600 italic">Drafting proposal...</p>
        {entry.note && <p className="mt-2 text-xs text-gray-500">{entry.note}</p>}
      </div>
    </div>
  );
}

function ReviewerCard({ entry, index }: { entry: InternalLogEntry; index: number }) {
  const pass = entry.output.pass as boolean | undefined;
  const gaps = entry.gaps;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <AgentHeader label={`#${index + 1} — Reviewer`} />
      <div className="px-4 py-3 text-sm text-gray-700">
        <p className={`text-xs font-semibold ${pass === true ? 'text-emerald-600' : pass === false ? 'text-amber-600' : 'text-gray-500'}`}>
          {pass === true ? 'Passed review' : pass === false ? 'Flagged for review' : 'Reviewing...'}
        </p>
        {gaps && gaps.length > 0 && (
          <ul className="mt-2 space-y-1">
            {gaps.map((gap, i) => (
              <li key={i} className="text-xs text-amber-700 flex items-start gap-1">
                <span className="mt-0.5">•</span>
                <span>{gap}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function CommitCard({ index }: { index: number }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-emerald-100 overflow-hidden">
      <AgentHeader label={`#${index + 1} — Complete`} />
      <div className="px-4 py-3 text-sm text-emerald-700 font-medium">
        Proposal saved successfully.
      </div>
    </div>
  );
}

function FallbackCard({ entry, index }: { entry: InternalLogEntry; index: number }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <AgentHeader label={`#${index + 1} — ${entry.agent}`} />
      <div className="px-4 py-3 text-sm text-gray-600">
        {entry.note && <p>{entry.note}</p>}
      </div>
    </div>
  );
}

export default function AgentConversationFeed({ entries }: Props) {
  if (!entries || entries.length === 0) return null;

  return (
    <div className="mt-4 space-y-3">
      <p className="text-xs font-semibold text-white/50 uppercase tracking-widest px-1">Agent Feed</p>
      {entries.map((entry, index) => {
        switch (entry.agent) {
          case 'context':
            return <ContextCard key={index} entry={entry} index={index} />;
          case 'strategist':
            return <StrategistCard key={index} entry={entry} index={index} />;
          case 'writer':
            return <WriterCard key={index} entry={entry} index={index} />;
          case 'reviewer':
            return <ReviewerCard key={index} entry={entry} index={index} />;
          case 'commit':
            return <CommitCard key={index} index={index} />;
          default:
            return <FallbackCard key={index} entry={entry} index={index} />;
        }
      })}
    </div>
  );
}
