'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ReportRenderer from '@/components/ReportRenderer';
import ProposalToolbar from '@/components/ProposalToolbar';
import type { ReportRecord, OrgBranding } from '@/lib/types';
import { recordToReport } from '@/lib/types';

export default function ReportPreviewPage() {
  const params = useParams();
  const id = params.id as string;
  const [report, setReport] = useState<ReportRecord | null>(null);
  const [orgBranding, setOrgBranding] = useState<OrgBranding | undefined>(undefined);

  useEffect(() => {
    Promise.all([
      fetch(`/api/reports/${id}`).then(res => res.json()),
      fetch('/api/org').then(res => res.ok ? res.json() : null),
    ])
      .then(([data, org]) => {
        setReport(data);
        if (org?.branding) setOrgBranding(org.branding);
      })
      .catch(() => {});
  }, [id]);

  if (!report) {
    return <div className="min-h-screen bg-white flex items-center justify-center"><div className="text-gray-400">Loading...</div></div>;
  }

  const data = recordToReport(report);

  return (
    <>
      <ProposalToolbar projectName={report.title} />
      <ReportRenderer data={data} orgBranding={orgBranding} />
    </>
  );
}
