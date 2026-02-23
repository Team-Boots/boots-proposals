'use client';

import { useEffect, useState, use } from 'react';
import ProposalEditor from '@/components/ProposalEditor';
import type { ProposalRecord } from '@/lib/types';

export default function EditProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [proposal, setProposal] = useState<ProposalRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/proposals/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load');
        return res.json();
      })
      .then((data) => {
        setProposal(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center">
        <div className="text-gray-500">Loading proposal...</div>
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

  return <ProposalEditor initial={proposal} />;
}
