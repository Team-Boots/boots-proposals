import Link from 'next/link';
import { Brain, Eye, FileText, Sparkles } from 'lucide-react';
import type { BrainReadiness } from '@/lib/brain-readiness';

export interface RecentProposal {
  id: string;
  slug: string | null;
  project_name: string;
  client_name: string;
  status: string;
  updated_at: string | null;
  view_count: number;
}

interface Props {
  readiness: BrainReadiness | null;
  recentProposals: RecentProposal[];
}

function formatRelative(iso: string | null): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diffSec = Math.max(0, Math.floor((now - then) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ProposalReadinessRail({ readiness, recentProposals }: Props) {
  const pct = readiness?.pct ?? 0;
  const fullyTrained = pct === 100;

  return (
    <aside
      data-testid="proposal-readiness-rail"
      className="space-y-4"
    >
      <section className="bg-white border border-gray-100 shadow-sm rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={16} className="text-[var(--gold)]" />
          <h2 className="text-gray-900 font-bold text-sm">Proposal readiness</h2>
        </div>
        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-3xl font-bold text-gray-900">{pct}%</span>
          <span className="text-xs text-gray-500">of brain trained</span>
        </div>
        <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--gold)] transition-all"
            style={{ width: `${pct}%` }}
            data-testid="proposal-readiness-rail-bar"
          />
        </div>
        <p className="text-xs text-gray-500 mt-3 leading-relaxed">
          {fullyTrained
            ? 'Boots has the full picture of your business. Proposals will draft from real signal.'
            : 'Boots drafts from what it knows. The more trained it is, the sharper your proposals.'}
        </p>
      </section>

      <section className="bg-white border border-gray-100 shadow-sm rounded-xl p-5">
        <div className="flex items-center gap-2 mb-2">
          <Brain size={16} className="text-[var(--navy)]" />
          <h2 className="text-gray-900 font-bold text-sm">Train Boots Brain</h2>
        </div>
        <p className="text-xs text-gray-500 mb-3 leading-relaxed">
          {fullyTrained
            ? 'All six content types are populated. You can keep adding case studies and pricing as deals close.'
            : 'Add services, pricing, voice, case studies, proposal patterns, and your company profile.'}
        </p>
        <Link
          href="/brain"
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--gold)] hover:text-[var(--gold-dark)] transition-colors"
          data-testid="proposal-readiness-rail-train-link"
        >
          {fullyTrained ? 'Review brain' : 'Train brain'} →
        </Link>
      </section>

      <section className="bg-white border border-gray-100 shadow-sm rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <FileText size={16} className="text-[var(--navy)]" />
          <h2 className="text-gray-900 font-bold text-sm">Recent proposals</h2>
        </div>

        {recentProposals.length === 0 ? (
          <p className="text-xs text-gray-500 leading-relaxed">
            No proposals yet. Pick an entry above and ship your first one.
          </p>
        ) : (
          <ul className="space-y-3">
            {recentProposals.map((p) => {
              const href = p.slug ? `/p/${p.slug}` : `/proposals/${p.id}`;
              return (
                <li key={p.id} data-testid="proposal-readiness-rail-recent-item">
                  <Link
                    href={href}
                    className="block group"
                  >
                    <p className="text-xs font-bold text-gray-900 group-hover:text-[var(--gold)] transition-colors line-clamp-1">
                      {p.project_name || 'Untitled proposal'}
                    </p>
                    <p className="text-[11px] text-gray-500 line-clamp-1">
                      {p.client_name || '—'}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-gray-400">
                      <span className="capitalize">{p.status}</span>
                      <span className="inline-flex items-center gap-1">
                        <Eye size={10} />
                        {p.view_count}
                      </span>
                      <span>{formatRelative(p.updated_at)}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <Link
          href="/proposals"
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--gold)] hover:text-[var(--gold-dark)] transition-colors mt-4"
          data-testid="proposal-readiness-rail-all-link"
        >
          View all proposals →
        </Link>
      </section>
    </aside>
  );
}
