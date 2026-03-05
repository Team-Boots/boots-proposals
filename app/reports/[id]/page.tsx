'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ReportEditor from '@/components/ReportEditor';
import type { ReportRecord } from '@/lib/types';

export default function ReportEditorPage() {
  const params = useParams();
  const id = params.id as string;
  const isNew = id === 'new';

  const [report, setReport] = useState<ReportRecord | undefined>(undefined);
  const [loading, setLoading] = useState(!isNew);

  useEffect(() => {
    if (!isNew) {
      fetch(`/api/reports/${id}`)
        .then(res => res.json())
        .then(data => { setReport(data); setLoading(false); })
        .catch(() => setLoading(false));
    }
  }, [id, isNew]);

  if (loading) {
    return <div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center"><div className="text-gray-500">Loading...</div></div>;
  }

  return <ReportEditor initial={isNew ? undefined : report} />;
}
