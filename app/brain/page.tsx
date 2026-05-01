import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Brain, Check, Circle } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import { getSessionContext } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import {
  BRAIN_CONTENT_TYPES,
  getBrainReadiness,
  type BrainContentType,
} from '@/lib/brain-readiness';

export const dynamic = 'force-dynamic';

interface CardCopy {
  label: string;
  description: string;
  manual: boolean;
}

const CARD_COPY: Record<BrainContentType, CardCopy> = {
  service: {
    label: 'Services',
    description: 'What you offer and who it is for.',
    manual: true,
  },
  pricing: {
    label: 'Pricing',
    description: 'Your typical rates and packages.',
    manual: true,
  },
  voice: {
    label: 'Voice & Tone',
    description: 'How you write — formal, casual, plainspoken.',
    manual: true,
  },
  case_study: {
    label: 'Case Studies',
    description: 'Real results you have delivered.',
    manual: true,
  },
  proposal_pattern: {
    label: 'Proposal Patterns',
    description: 'The shape of proposals that win for you.',
    manual: true,
  },
  company_profile: {
    label: 'Company Profile',
    description: 'Who you are. Set automatically by the brain pipeline.',
    manual: false,
  },
};

export default async function BrainPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect('/login');

  const supabase = await createSupabaseServer();
  const { pct, breakdown } = await getBrainReadiness(supabase, ctx.orgId);

  return (
    <div className="min-h-screen bg-white">
      <PortalHeader activeTab="brain" brainPct={pct} />

      <main className="max-w-6xl mx-auto px-8 py-10">
        <div className="flex items-center gap-3 mb-2">
          <Brain size={28} className="text-[var(--navy)]" />
          <h1 className="text-3xl font-bold text-[var(--navy)]">Operations Brain</h1>
        </div>
        <p className="text-gray-600 mb-8">
          The knowledge your AI uses to write proposals in your voice. Add the
          missing pieces below to lift readiness.
        </p>

        <div
          className="bg-[var(--navy)] border border-white/10 rounded-xl p-6 mb-8"
          data-testid="brain-readiness-summary"
        >
          <div className="flex items-baseline justify-between mb-3">
            <span className="text-sm font-semibold text-white/70 uppercase tracking-wider">
              Readiness
            </span>
            <span className="text-3xl font-bold text-[var(--gold)]" data-testid="brain-readiness-pct">
              {pct}%
            </span>
          </div>
          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--gold)] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {BRAIN_CONTENT_TYPES.map((type) => {
            const present = breakdown[type];
            const copy = CARD_COPY[type];
            return (
              <div
                key={type}
                data-testid={`brain-card-${type}`}
                data-present={present ? 'true' : 'false'}
                className={`rounded-xl p-5 border transition-colors ${
                  present
                    ? 'bg-[var(--navy)] border-[var(--gold)]/40'
                    : 'bg-[var(--navy)] border-white/10'
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <h2 className="text-lg font-semibold text-white">
                    {copy.label}
                  </h2>
                  {present ? (
                    <span
                      className="flex items-center gap-1 text-xs font-semibold text-[var(--gold)]"
                      data-testid={`brain-status-${type}`}
                    >
                      <Check size={14} /> Saved
                    </span>
                  ) : (
                    <span
                      className="flex items-center gap-1 text-xs font-semibold text-white/50"
                      data-testid={`brain-status-${type}`}
                    >
                      <Circle size={14} /> Missing
                    </span>
                  )}
                </div>
                <p className="text-sm text-white/60 mb-4">{copy.description}</p>
                {copy.manual ? (
                  <Link
                    href="/settings/brain"
                    className="text-sm font-semibold text-[var(--gold)] hover:underline"
                  >
                    {present ? 'Edit' : 'Add'} →
                  </Link>
                ) : (
                  <span className="text-xs text-white/40 italic">
                    Auto-managed
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
