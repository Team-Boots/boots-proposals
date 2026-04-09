'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  HelpCircle,
  Sparkles,
  Search,
  Lightbulb,
  UserCheck,
  Pencil,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';

// Pre-generate screen for Agent-to-Proposal.
// This is the Guide tab surface users land on when they click the
// "Agent to Proposal" card on /proposals/new. The runtime (dark-navy
// HITL pipeline) lives at /generate/run. This file is purely
// presentational — it does NOT start any agent run on its own.
function GenerateIntroContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'guide' | 'agent'>('guide');

  function startRuntime() {
    // Forward any query params the caller passed (clientId, templateId, etc.)
    // so the runtime boots with the correct context.
    const qs = searchParams.toString();
    router.push(qs ? `/generate/run?${qs}` : '/generate/run');
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="proposals" />
      <main className="max-w-3xl mx-auto px-8 py-8">
        <button
          onClick={() => router.push('/proposals/new')}
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-gray-900 transition-colors mb-6"
        >
          <ArrowLeft size={14} /> Back to selector
        </button>

        {/* Tab Toggle (Guide ↔ Boots AI) — defaults to Guide so users see
            the menu before they order. McDonald's discipline at the entry boundary. */}
        <div className="flex items-center justify-center gap-2 mb-6">
          <button
            onClick={() => setActiveTab('guide')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              activeTab === 'guide'
                ? 'bg-[var(--navy)] text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <HelpCircle size={14} /> Guide
          </button>
          <button
            onClick={() => setActiveTab('agent')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-colors ${
              activeTab === 'agent'
                ? 'bg-[var(--gold)] text-[var(--navy)] shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Sparkles size={14} /> Boots AI
          </button>
        </div>

        {/* Content */}
        {activeTab === 'guide' ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
            <h2 className="text-xl font-bold text-gray-900 mb-2">How Agent-to-Proposal works</h2>
            <p className="text-sm text-gray-500 mb-6">
              A multi-agent pipeline that researches, strategizes, drafts, and reviews your proposal
              end-to-end. There&apos;s a human pause point in the middle — Boots will wait for you.
            </p>

            {/* Pipeline stages — labels match the runtime stepper exactly */}
            <div className="space-y-4">
              <StageRow
                icon={Search}
                label="Research"
                badge="Automatic"
                description="Boots reads your client context and researches the prospect's website if you provided one. No input needed from you."
              />
              <StageRow
                icon={Lightbulb}
                label="Strategy"
                badge="Automatic"
                description="Boots drafts the positioning angle — the problem you're solving, what makes you different, and the win themes the proposal should lean into."
              />
              <StageRow
                icon={UserCheck}
                label="Your Review"
                badge="Human pause"
                highlight
                description="Boots stops here and waits for you. A chat panel opens on the right with the strategy laid out — you approve it, or you ask for changes. Nothing moves until you click approve. This is the 60-second wait you felt in earlier versions — it&apos;s not a hang, it&apos;s waiting for you."
              />
              <StageRow
                icon={Pencil}
                label="Drafting"
                badge="Automatic"
                description="Once you approve the strategy, the Writer agent drafts every section of the proposal using your business brain for voice and context."
              />
              <StageRow
                icon={ShieldCheck}
                label="Review"
                badge="Automatic"
                description="A Reviewer agent audits the draft for tone, accuracy, and completeness before handing it off to you."
              />
              <StageRow
                icon={CheckCircle2}
                label="Done"
                badge="Ready to edit"
                description="The proposal lands in your editor. You own it from here — edit, publish, send."
              />
            </div>

            <div className="pt-6 mt-6 border-t border-gray-100">
              <p className="text-xs text-gray-500 mb-3">
                Typical end-to-end time: 60–90 seconds, depending on how fast you approve the strategy.
              </p>
              <button
                onClick={startRuntime}
                className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
              >
                Got it — start generation
              </button>
            </div>
          </div>
        ) : (
          /* Agent tab — just a launch card. The real runtime lives at /generate/run. */
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
            <Sparkles size={32} className="text-[var(--gold)] mx-auto mb-3" />
            <h2 className="text-xl font-bold text-gray-900 mb-2">Ready to go</h2>
            <p className="text-sm text-gray-500 mb-6 max-w-md mx-auto">
              Click start and Boots will walk through Research → Strategy → Your Review → Drafting →
              Review → Done. You&apos;ll see the pipeline live on the next screen.
            </p>
            <button
              onClick={startRuntime}
              className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
            >
              Start generation
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

interface StageRowProps {
  icon: typeof Search;
  label: string;
  badge: string;
  description: string;
  highlight?: boolean;
}

function StageRow({ icon: Icon, label, badge, description, highlight = false }: StageRowProps) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border p-4 ${
        highlight ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-gray-100 bg-white'
      }`}
    >
      <div
        className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${
          highlight ? 'bg-[var(--gold)] text-[var(--navy)]' : 'bg-gray-100 text-gray-600'
        }`}
      >
        <Icon size={16} />
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-bold text-gray-900 text-sm">{label}</span>
          <span
            className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
              highlight ? 'bg-[var(--gold)] text-[var(--navy)]' : 'bg-gray-100 text-gray-500'
            }`}
          >
            {badge}
          </span>
        </div>
        <p className="text-sm text-gray-600 leading-snug">{description}</p>
      </div>
    </div>
  );
}

export default function GenerateIntroPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center">
          <div className="text-gray-500">Loading…</div>
        </div>
      }
    >
      <GenerateIntroContent />
    </Suspense>
  );
}
