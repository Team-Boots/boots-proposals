'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import BootsChatPanel from '@/components/BootsChatPanel';
import { createBrowserClient } from '@/lib/supabase';

function ProposalChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const _initialQuery = searchParams.get('q') || '';
  const [userName, setUserName] = useState<string | null>(null);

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
    router.push('/new');
  }, [router]);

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

        <div className="bg-white border border-gray-100 shadow-sm rounded-xl overflow-hidden">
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
