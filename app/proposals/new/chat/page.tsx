'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, HelpCircle, Sparkles } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import BootsChatPanel from '@/components/BootsChatPanel';
import { createBrowserClient } from '@/lib/supabase';

function ProposalChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const _initialQuery = searchParams.get('q') || '';
  const [userName, setUserName] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'guide' | 'chat'>('guide');

  useEffect(() => {
    (async () => {
      const supabase = createBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      const name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || '';
      setUserName(name.split(' ')[0]);
    })();
  }, []);

  const handleGenerate = useCallback((compiledNotes: string, projectType: string) => {
    // Store in sessionStorage (same pattern as Notes flow) — ProposalEditor reads from here
    sessionStorage.setItem('boots_proposal_notes', compiledNotes);
    sessionStorage.setItem('boots_proposal_project_type', projectType);
    sessionStorage.setItem('boots_proposal_context', JSON.stringify({ problemStatement: compiledNotes, deliverables: projectType }));
    router.push('/new');
  }, [router]);

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="proposals" />
      <main className="max-w-4xl mx-auto px-8 py-8">
        <button
          onClick={() => router.push('/proposals/new')}
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-gray-900 transition-colors mb-6"
        >
          <ArrowLeft size={14} /> Back to selector
        </button>

        {/* Tab Toggle (Guide ↔ Boots AI) — defaults to Guide so users see the
            menu before they order. McDonald's discipline at the entry boundary. */}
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
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-colors ${
              activeTab === 'chat'
                ? 'bg-[var(--gold)] text-[var(--navy)] shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Sparkles size={14} /> Boots AI
          </button>
        </div>

        {/* Content */}
        {activeTab === 'guide' ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 max-w-2xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-4">How proposal generation works</h2>

            <div className="space-y-6">
              <div>
                <h3 className="font-bold text-gray-900 mb-1">What Boots is going to build</h3>
                <p className="text-sm text-gray-600">
                  A complete client-ready proposal with executive summary, problem statement, solution breakdown, timeline, pricing, and next steps — written in your business&apos;s actual voice and grounded in your services and pricing history.
                </p>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">How it works in 3 phases</h3>
                <ul className="text-sm text-gray-600 space-y-2 ml-4">
                  <li className="flex items-start gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 mt-0.5">1. Chat</span>
                    <span>Boots asks a few quick questions to gather the essentials — client, industry, project type, budget, timeline. If you have it all, dump it in one message and Boots will skip ahead.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 mt-0.5">2. Confirm</span>
                    <span>Before Boots writes anything, you&apos;ll see a recap card with everything gathered and a Generate button. Nothing happens until you click it.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 mt-0.5">3. Build</span>
                    <span>The agent pipeline runs: Researcher pulls client context, Strategist builds the angle, you approve the strategy, then Writer drafts the full proposal and Reviewer checks it.</span>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">You stay in control the whole time</h3>
                <p className="text-sm text-gray-600">
                  Boots pauses twice for your approval — once before generation starts (the recap card), and once mid-pipeline after the Strategist drafts the angle. No 60-second wait for something you didn&apos;t ask for. Every commit is your call.
                </p>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">Industry intelligence built in</h3>
                <p className="text-sm text-gray-600">
                  Boots reads your business brain to tailor the questions and suggestions to your actual services. Healthcare clients see different sections than construction clients. Returning clients trigger pricing memory from past deals. The more proposals you ship, the smarter Boots gets.
                </p>
              </div>

              <div className="pt-4 border-t border-gray-100">
                <button
                  onClick={() => setActiveTab('chat')}
                  className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
                >
                  Got it — let&apos;s build a proposal
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-gray-100 shadow-sm rounded-xl overflow-hidden max-w-2xl mx-auto">
            {userName === null ? (
              <div className="p-8 text-center text-gray-400 text-sm">Loading…</div>
            ) : (
              <BootsChatPanel
                mode="builder"
                documentType="proposal"
                onGenerate={handleGenerate}
                onSwitchToNotes={() => router.push('/proposals/new/notes')}
                inline
                userName={userName}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ProposalChatPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center"><div className="text-gray-500">Loading...</div></div>}>
      <ProposalChatContent />
    </Suspense>
  );
}
