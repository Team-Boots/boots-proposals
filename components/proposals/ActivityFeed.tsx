'use client';

// Right-rail timeline of activity for a single proposal. Merges three
// existing read-only API surfaces:
//   - /api/proposals/[id]/versions  → version snapshots
//   - /api/views?type=proposal&id   → aggregate buyer view stats
//   - /api/brain/status/[id]        → latest Boots Brain agent run
//
// PRD §5 forbids new API routes, so per-edit audit_log entries and per-step
// agent_runs.internal_log timeline are deferred — surfaced as a footer note,
// matching the defer-pattern PR 2b used for the RFP filter.

import { useEffect, useState } from 'react';
import { Eye, Pencil, Sparkles, Loader2 } from 'lucide-react';

interface VersionRow {
  id: string;
  version_number: number;
  save_type: 'auto' | 'manual' | 'publish';
  created_at: string;
}

interface ViewsResponse {
  total: number;
  last_viewed: string | null;
}

interface AgentRun {
  status: string;
  current_step: string | null;
  needs_human_review: boolean | null;
  failed_step: string | null;
  updated_at: string;
}

interface BrainStatusResponse {
  agent_run: AgentRun | null;
  brain_status: string | null;
}

type ActivityEntry =
  | { kind: 'version'; at: string; version: number; saveType: VersionRow['save_type'] }
  | { kind: 'view'; at: string; total: number }
  | { kind: 'brain'; at: string; status: string; failedStep: string | null };

export interface ActivityFeedProps {
  proposalId: string;
}

export function ActivityFeed({ proposalId }: ActivityFeedProps) {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const versionsP = fetch(`/api/proposals/${proposalId}/versions?limit=20`);
    const viewsP = fetch(`/api/views?type=proposal&id=${proposalId}`);
    const brainP = fetch(`/api/brain/status/${proposalId}`);

    Promise.allSettled([versionsP, viewsP, brainP])
      .then(async ([versionsRes, viewsRes, brainRes]) => {
        const merged: ActivityEntry[] = [];

        if (versionsRes.status === 'fulfilled' && versionsRes.value.ok) {
          const { versions } = (await versionsRes.value.json()) as {
            versions: VersionRow[];
          };
          for (const v of versions ?? []) {
            merged.push({
              kind: 'version',
              at: v.created_at,
              version: v.version_number,
              saveType: v.save_type,
            });
          }
        }

        if (viewsRes.status === 'fulfilled' && viewsRes.value.ok) {
          const v = (await viewsRes.value.json()) as ViewsResponse;
          if (v.total > 0 && v.last_viewed) {
            merged.push({ kind: 'view', at: v.last_viewed, total: v.total });
          }
        }

        if (brainRes.status === 'fulfilled' && brainRes.value.ok) {
          const b = (await brainRes.value.json()) as BrainStatusResponse;
          if (b.agent_run) {
            merged.push({
              kind: 'brain',
              at: b.agent_run.updated_at,
              status: b.agent_run.status,
              failedStep: b.agent_run.failed_step,
            });
          }
        }

        merged.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

        if (!cancelled) {
          setEntries(merged);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [proposalId]);

  return (
    <div className="rounded-xl bg-white border border-gray-200">
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-gray-200">
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-[var(--navy)]">
          Activity
        </h3>
        {!loading && entries.length > 0 && (
          <span className="text-[11px] font-semibold text-gray-500 bg-white border border-gray-200 px-2 py-0.5 rounded-full">
            {entries.length}
          </span>
        )}
      </header>

      <div className="max-h-[400px] overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-8 text-gray-400">
            <Loader2 size={16} className="animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <p className="px-4 py-6 text-center text-[12px] text-gray-400">
            No activity yet.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {entries.map((e, i) => (
              <ActivityRow key={`${e.kind}-${e.at}-${i}`} entry={e} />
            ))}
          </ul>
        )}
      </div>

      <p className="px-4 py-2 border-t border-gray-100 text-[10px] text-gray-400">
        Detailed edit history and per-step AI activity coming in phase 2.
      </p>
    </div>
  );
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  if (entry.kind === 'version') {
    return (
      <li className="px-4 py-2.5 flex items-start gap-2.5">
        <Pencil size={12} className="mt-0.5 text-gray-500 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] text-gray-900">
            Version {entry.version} saved
            <span className="text-gray-500"> · {entry.saveType}</span>
          </div>
          <div className="text-[11px] text-gray-400">{formatTimestamp(entry.at)}</div>
        </div>
      </li>
    );
  }

  if (entry.kind === 'view') {
    return (
      <li className="px-4 py-2.5 flex items-start gap-2.5">
        <Eye size={12} className="mt-0.5 text-blue-600 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] text-gray-900">
            Buyer viewed
            <span className="text-gray-500"> · {entry.total}× total</span>
          </div>
          <div className="text-[11px] text-gray-400">
            Last viewed {formatTimestamp(entry.at)}
          </div>
        </div>
      </li>
    );
  }

  // brain
  const failed = entry.status === 'failed' || !!entry.failedStep;
  return (
    <li className="px-4 py-2.5 flex items-start gap-2.5">
      <Sparkles
        size={12}
        className={`mt-0.5 shrink-0 ${failed ? 'text-amber-600' : 'text-emerald-600'}`}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <div className="text-[12px] text-gray-900">
          Boots Brain {failed ? 'halted' : 'ran'}
          <span className="text-gray-500"> · {entry.status}</span>
        </div>
        <div className="text-[11px] text-gray-400">{formatTimestamp(entry.at)}</div>
      </div>
    </li>
  );
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
