'use client';

import { useEffect, useState } from 'react';
import { Brain, Sparkles, History, Globe, AlertCircle, Loader2 } from 'lucide-react';
import type {
  IntelligenceResponse,
  ClientIntelligencePayload,
  ProspectIntelligencePayload,
} from '@/app/api/clients/[id]/intelligence/route';

interface Props {
  clientId: string;
}

const OUTCOME_STYLE: Record<string, string> = {
  WON: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  LOST: 'bg-red-50 text-red-700 border-red-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
};

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderValue(value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function ClientIntelSection({ clientId }: Props) {
  const [data, setData] = useState<IntelligenceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/clients/${clientId}/intelligence`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as IntelligenceResponse;
      })
      .then((body) => {
        if (!cancelled) setData(body);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  return (
    <section
      className="bg-white border border-gray-200 rounded-lg"
      data-testid="client-intel-section"
    >
      <header className="flex items-center gap-2 px-5 py-3 border-b border-gray-200">
        <div className="w-7 h-7 rounded-md bg-[var(--gold)]/15 flex items-center justify-center">
          <Brain size={14} className="text-[var(--gold-dark)]" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-[var(--navy)]">
            What Boots Knows About This Client
          </h3>
          <p className="text-[11px] text-gray-600">
            Sourced from research runs and past deals. Read-only for now.
          </p>
        </div>
      </header>

      <div className="px-5 py-4">
        {loading ? (
          <div className="flex items-center gap-2 text-gray-500 text-sm py-4">
            <Loader2 size={14} className="animate-spin" />
            Loading intelligence…
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 text-amber-700 text-sm py-2">
            <AlertCircle size={14} />
            Could not load intelligence ({error}).
          </div>
        ) : (
          <IntelBody data={data} />
        )}
      </div>
    </section>
  );
}

function IntelBody({ data }: { data: IntelligenceResponse | null }) {
  const intel = data?.client_intelligence ?? null;
  const prospect = data?.prospect_intelligence ?? null;

  if (!intel && !prospect) {
    return (
      <div className="text-center py-6">
        <p className="text-sm text-gray-700 mb-1">
          Boots hasn&apos;t researched this client yet.
        </p>
        <p className="text-[12px] text-gray-500">
          Once research runs, company background, decision drivers, and deal history will land here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {intel && <PsychographicsCard intel={intel} />}
      {intel && <DealHistoryCard intel={intel} />}
      {!intel && prospect && <ProspectCard prospect={prospect} />}
      {intel && (
        <p className="text-[11px] text-gray-500">
          Last updated {formatDate(intel.updated_at) ?? 'unknown'}.
        </p>
      )}
    </div>
  );
}

function PsychographicsCard({ intel }: { intel: ClientIntelligencePayload }) {
  const entries = intel.psychographics
    ? Object.entries(intel.psychographics)
    : [];

  return (
    <div data-testid="intel-psychographics">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles size={13} className="text-[var(--gold-dark)]" />
        <h4 className="text-[12px] font-semibold uppercase tracking-wider text-gray-700">
          What Boots learned
        </h4>
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-gray-500">No insights captured yet.</p>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {entries.map(([key, value]) => (
            <div key={key} className="flex flex-col">
              <dt className="text-[11px] font-medium text-gray-500">{humanizeKey(key)}</dt>
              <dd className="text-gray-900 leading-snug">{renderValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

interface DealHistoryEntry {
  date?: string;
  proposal_id?: string;
  pitch_angle?: string;
  outcome?: string;
  reasoning?: string;
}

function DealHistoryCard({ intel }: { intel: ClientIntelligencePayload }) {
  const history = (intel.deal_history ?? []) as DealHistoryEntry[];

  return (
    <div data-testid="intel-deal-history">
      <div className="flex items-center gap-2 mb-2">
        <History size={13} className="text-[var(--gold-dark)]" />
        <h4 className="text-[12px] font-semibold uppercase tracking-wider text-gray-700">
          Deal history
        </h4>
      </div>
      {history.length === 0 ? (
        <p className="text-sm text-gray-500">No prior deals on file.</p>
      ) : (
        <ul className="space-y-2">
          {history.map((entry, i) => {
            const outcome = (entry.outcome ?? '').toUpperCase();
            const pillClass = OUTCOME_STYLE[outcome] || 'bg-gray-50 text-gray-700 border-gray-200';
            const dateLabel = formatDate(entry.date ?? null);
            return (
              <li
                key={`${entry.proposal_id ?? 'deal'}-${i}`}
                className="flex flex-col gap-1 px-3 py-2 bg-gray-50 rounded-md border border-gray-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-gray-900 font-medium truncate">
                    {entry.pitch_angle || 'Untitled pitch'}
                  </span>
                  {outcome && (
                    <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold border ${pillClass}`}>
                      {outcome}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-gray-600">
                  {dateLabel && <span>{dateLabel}</span>}
                  {entry.reasoning && <span className="truncate">— {entry.reasoning}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ProspectCard({ prospect }: { prospect: ProspectIntelligencePayload }) {
  const entries = prospect.profile ? Object.entries(prospect.profile) : [];
  const cached = formatDate(prospect.cached_at);

  return (
    <div data-testid="intel-prospect">
      <div className="flex items-center gap-2 mb-2">
        <Globe size={13} className="text-[var(--gold-dark)]" />
        <h4 className="text-[12px] font-semibold uppercase tracking-wider text-gray-700">
          Pre-research profile
        </h4>
      </div>
      {prospect.website_url && (
        <p className="text-[12px] text-gray-600 mb-2">
          <a
            href={prospect.website_url}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:underline"
          >
            {prospect.website_url}
          </a>
        </p>
      )}
      {entries.length === 0 ? (
        <p className="text-sm text-gray-500">Profile is empty.</p>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {entries.map(([key, value]) => (
            <div key={key} className="flex flex-col">
              <dt className="text-[11px] font-medium text-gray-500">{humanizeKey(key)}</dt>
              <dd className="text-gray-900 leading-snug">{renderValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {cached && (
        <p className="text-[11px] text-gray-500 mt-2">Cached {cached}.</p>
      )}
    </div>
  );
}
