'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import BootsChatPanel from '@/components/BootsChatPanel';
import { createBrowserClient } from '@/lib/supabase';

export default function ContractChatPage() {
  const router = useRouter();
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = createBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      const name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || '';
      setUserName(name.split(' ')[0]);
    })();
  }, []);

  const handleGenerate = useCallback((compiledNotes: string) => {
    const params = new URLSearchParams({
      notes: compiledNotes,
      autoGenerate: 'true',
    });
    router.push(`/contracts/new?blank=true&${params.toString()}`);
  }, [router]);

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

        <div className="bg-white border border-gray-100 shadow-sm rounded-xl overflow-hidden">
          {userName === null ? (
            <div className="p-8 text-center text-gray-400 text-sm">Loading…</div>
          ) : (
            <BootsChatPanel
              mode="builder"
              documentType="contract"
              onGenerate={handleGenerate}
              onSwitchToNotes={() => router.push('/contracts/new/notes')}
              inline
              userName={userName}
            />
          )}
        </div>
      </main>
    </div>
  );
}
