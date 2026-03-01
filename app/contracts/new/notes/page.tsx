'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Send } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import { BootsAvatarMark } from '@/components/BootsLogo';

export default function ContractNotesPage() {
  const router = useRouter();
  const [notes, setNotes] = useState('');

  function handleGenerate() {
    if (!notes.trim()) return;
    // Store notes in sessionStorage for ContractEditor to pick up
    sessionStorage.setItem('boots_contract_notes', notes.trim());
    router.push('/contracts/new?blank=true');
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="contracts" />
      <main className="max-w-2xl mx-auto px-8 py-8">
        <button
          onClick={() => router.push('/contracts/new')}
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-gray-900 transition-colors mb-6"
        >
          <ArrowLeft size={14} /> Back to selector
        </button>

        <div className="bg-white border border-gray-100 shadow-sm rounded-xl p-6">
          {/* Greeting */}
          <div className="flex items-center gap-3 mb-6">
            <BootsAvatarMark size={36} />
            <div>
              <h2 className="text-gray-900 font-bold text-lg">Notes to Contract</h2>
              <p className="text-gray-500 text-xs">Paste your scope of work, meeting notes, or deal terms. I&apos;ll draft the agreement.</p>
            </div>
          </div>

          {/* Textarea */}
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={12}
            placeholder={"Paste your notes here...\n\nExamples:\n- Scope of work from a client call\n- Email thread with agreed terms\n- Bullet points about deliverables and payment\n- Deal terms and timeline"}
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
              Generate Contract
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
