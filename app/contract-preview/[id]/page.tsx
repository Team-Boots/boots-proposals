'use client';

import { useEffect, useState, use } from 'react';
import ContractRenderer from '@/components/ContractRenderer';
import ProposalToolbar from '@/components/ProposalToolbar';
import { recordToContract } from '@/lib/types';
import type { ContractRecord } from '@/lib/types';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function ContractPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [contract, setContract] = useState<ContractRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch(`/api/contracts/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setContract(data);
        setLoading(false);
      });
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--navy)] flex items-center justify-center">
        <div className="text-white/40">Loading...</div>
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="min-h-screen bg-[var(--navy)] flex items-center justify-center">
        <div className="text-white/40">Contract not found</div>
      </div>
    );
  }

  const contractData = recordToContract(contract);

  return (
    <div>
      <div className="fixed top-0 left-0 right-0 bg-[var(--navy)] border-b border-white/10 px-6 py-3 z-50 flex items-center gap-4 print:hidden">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-white/60 hover:text-white text-sm">
          <ArrowLeft size={16} /> Back
        </button>
        <span className="text-white/30 text-sm">Preview: {contract.title}</span>
      </div>
      <ProposalToolbar projectName={contract.title} />
      <div className="pt-12 print:pt-0">
        <ContractRenderer data={contractData} />
      </div>
    </div>
  );
}
