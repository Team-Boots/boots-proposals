'use client';

import { useEffect, useState, use } from 'react';
import ContractEditor from '@/components/ContractEditor';
import type { ContractRecord } from '@/lib/types';

export default function ContractEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  // New contract
  if (id === 'new') {
    return <ContractEditor />;
  }

  return <ContractEditorLoader id={id} />;
}

function ContractEditorLoader({ id }: { id: string }) {
  const [contract, setContract] = useState<ContractRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/contracts/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load');
        return res.json();
      })
      .then((data) => {
        setContract(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center">
        <div className="text-gray-500">Loading contract...</div>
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

  return <ContractEditor initial={contract} />;
}
