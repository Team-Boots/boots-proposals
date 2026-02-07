'use client';

import { useEffect, useState, use } from 'react';
import ProposalRenderer from '@/components/ProposalRenderer';
import ProposalToolbar from '@/components/ProposalToolbar';
import { recordToProposal } from '@/lib/types';
import type { ProposalRecord } from '@/lib/types';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [proposal, setProposal] = useState<ProposalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch(`/api/proposals/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setProposal(data);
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

  if (!proposal) {
    return (
      <div className="min-h-screen bg-[var(--navy)] flex items-center justify-center">
        <div className="text-white/40">Proposal not found</div>
      </div>
    );
  }

  const proposalData = recordToProposal(proposal);

  return (
    <div>
      <div className="fixed top-0 left-0 right-0 bg-[var(--navy)] border-b border-white/10 px-6 py-3 z-50 flex items-center gap-4 print:hidden">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-white/60 hover:text-white text-sm">
          <ArrowLeft size={16} /> Back
        </button>
        <span className="text-white/30 text-sm">Preview: {proposal.project_name}</span>
      </div>
      <ProposalToolbar projectName={proposalData.project_name} />
      <div className="pt-12 print:pt-0">
        <ProposalRenderer data={proposalData} />
      </div>
    </div>
  );
}
