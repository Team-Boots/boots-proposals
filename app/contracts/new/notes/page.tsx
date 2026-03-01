'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';

export default function ContractNotesPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="contracts" />
      <main className="max-w-2xl mx-auto px-8 py-20 text-center">
        <h2 className="text-gray-900 font-bold text-xl mb-2">Notes to Contract</h2>
        <p className="text-gray-500 text-sm mb-6">Coming soon. This experience is under construction.</p>
        <button
          onClick={() => router.push('/contracts/new')}
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft size={14} /> Back to selector
        </button>
      </main>
    </div>
  );
}
