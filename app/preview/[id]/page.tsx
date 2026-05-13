'use client';

import { useEffect, useState, use } from 'react';
import ProposalRendererSwitch from '@/components/ProposalRendererSwitch';
import ProposalToolbar from '@/components/ProposalToolbar';
import { recordToProposal } from '@/lib/types';
import type { ProposalRecord, OrgBranding } from '@/lib/types';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [proposal, setProposal] = useState<ProposalRecord | null>(null);
  const [orgBranding, setOrgBranding] = useState<OrgBranding | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    Promise.all([
      fetch(`/api/proposals/${id}`).then(res => {
        if (!res.ok) throw new Error('Failed to load');
        return res.json();
      }),
      fetch('/api/org').then(res => res.ok ? res.json() : null),
    ])
      .then(([data, org]) => {
        setProposal(data);
        if (org?.branding) setOrgBranding(org.branding);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center">
        <div className="text-gray-500">Proposal not found</div>
      </div>
    );
  }

  const proposalData = recordToProposal(proposal);

  return (
    <div>
      <div className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 px-6 py-3 z-50 flex items-center gap-4 print:hidden">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 text-sm">
          <ArrowLeft size={16} /> Back
        </button>
        <span className="text-gray-500 text-sm">Preview: {proposal.project_name}</span>
      </div>
      <ProposalToolbar projectName={proposalData.project_name} />
      <div className="pt-12 print:pt-0">
        <ProposalRendererSwitch proposal={proposal} orgBranding={orgBranding} />
      </div>
    </div>
  );
}
