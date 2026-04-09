'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Send, HelpCircle, Sparkles } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import { BootsAvatarMark } from '@/components/BootsLogo';

export default function ProposalNotesPage() {
  const router = useRouter();
  const [notes, setNotes] = useState('');
  const [activeTab, setActiveTab] = useState<'guide' | 'notes'>('guide');

  function handleGenerate() {
    if (!notes.trim()) return;
    // Store notes in sessionStorage for ProposalEditor to pick up
    sessionStorage.setItem('boots_proposal_notes', notes.trim());
    router.push('/new');
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="proposals" />
      <main className="max-w-2xl mx-auto px-8 py-8">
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
            onClick={() => setActiveTab('notes')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-colors ${
              activeTab === 'notes'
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
            <h2 className="text-xl font-bold text-gray-900 mb-4">How Notes-to-Proposal works</h2>

            <div className="space-y-6">
              <div>
                <h3 className="font-bold text-gray-900 mb-1">What to paste</h3>
                <p className="text-sm text-gray-600">
                  Anything you already have about the project. Meeting notes, email threads, RFP text, bullet points,
                  a brain dump on a napkin — Boots will read through it and extract what matters. You don&apos;t need
                  to format or clean it up first.
                </p>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">What Boots is looking for</h3>
                <ul className="text-sm text-gray-600 space-y-1.5 ml-4 list-disc">
                  <li>Client name and industry</li>
                  <li>Project scope and deliverables</li>
                  <li>Timeline or deadline signals</li>
                  <li>Budget hints, even rough ones</li>
                  <li>Pain points and problems to solve</li>
                  <li>Tone signals (formal, casual, technical)</li>
                </ul>
                <p className="text-sm text-gray-600 mt-2">
                  None of these are required — Boots fills the gaps using your business brain and industry context.
                  But the more signal you give it, the sharper the output.
                </p>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">How much is too much?</h3>
                <p className="text-sm text-gray-600">
                  There&apos;s basically no upper limit. Paste a whole 50-page RFP if you have one — Boots handles long
                  documents fine. A single sentence also works, but the output quality scales with input richness.
                  When in doubt, paste more, not less.
                </p>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">Not sure if notes is the right surface?</h3>
                <p className="text-sm text-gray-600">
                  If you don&apos;t have written material and you&apos;d rather talk it through,{' '}
                  <button
                    type="button"
                    onClick={() => router.push('/proposals/new/chat')}
                    className="font-semibold text-[var(--gold)] hover:underline"
                  >
                    try Chat-to-Proposal
                  </button>{' '}
                  instead — Boots will ask you a few quick questions and pull the info out conversationally.
                </p>
              </div>

              <div className="pt-4 border-t border-gray-100">
                <button
                  onClick={() => setActiveTab('notes')}
                  className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
                >
                  Got it — let&apos;s paste notes
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-gray-100 shadow-sm rounded-xl p-6">
            {/* Greeting */}
            <div className="flex items-center gap-3 mb-6">
              <BootsAvatarMark size={36} />
              <div>
                <h2 className="text-gray-900 font-bold text-lg">Notes to Proposal</h2>
                <p className="text-gray-500 text-xs">Paste your meeting notes, brain dump, or project description. I&apos;ll find the details and build your proposal.</p>
              </div>
            </div>

            {/* Textarea */}
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={12}
              placeholder={"Paste your notes here...\n\nExamples:\n- Meeting notes from a client call\n- Email thread about a project\n- Bullet points about scope and deliverables\n- Brain dump of project ideas"}
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 resize-none focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30 transition-all"
            />

            {/* Action bar */}
            <div className="flex items-center justify-between mt-4">
              <p className="text-xs text-gray-400">
                {notes.trim().length > 0 ? `${notes.trim().split(/\s+/).length} words` : 'Paste or type your notes above'}
              </p>
              <button
                onClick={handleGenerate}
                disabled={!notes.trim()}
                className="flex items-center gap-2 px-5 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-40"
              >
                <Send size={16} />
                Generate Proposal
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
