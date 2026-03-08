'use client';

import { useEffect, useState, use } from 'react';
import ContractRenderer from '@/components/ContractRenderer';
import ProposalToolbar from '@/components/ProposalToolbar';
import { recordToContract } from '@/lib/types';
import type { ContractRecord, OrgBranding } from '@/lib/types';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function ContractPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [contract, setContract] = useState<ContractRecord | null>(null);
  const [orgBranding, setOrgBranding] = useState<OrgBranding | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    Promise.all([
      fetch(`/api/contracts/${id}`).then(res => res.json()),
      fetch('/api/org').then(res => res.ok ? res.json() : null),
    ])
      .then(([data, org]) => {
        setContract(data);
        if (org?.branding) setOrgBranding(org.branding);
        setLoading(false);
      });
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center">
        <div className="text-gray-500">Contract not found</div>
      </div>
    );
  }

  const contractData = recordToContract(contract);

  return (
    <div>
      <div className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 px-6 py-3 z-50 flex items-center gap-4 print:hidden">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 text-sm">
          <ArrowLeft size={16} /> Back
        </button>
        <span className="text-gray-500 text-sm">Preview: {contract.title}</span>
      </div>
      <ProposalToolbar projectName={contract.title} />
      <div className="pt-12 print:pt-0">
        <ContractRenderer data={contractData} orgBranding={orgBranding} />
      </div>
    </div>
  );
}
