import { createBrowserClient } from '@/lib/supabase';
import { recordToReport } from '@/lib/types';
import type { ReportRecord, OrgBranding } from '@/lib/types';
import ReportRenderer from '@/components/ReportRenderer';
import ProposalToolbar from '@/components/ProposalToolbar';
import ViewTracker from '@/components/ViewTracker';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = createBrowserClient();
  const { data } = await supabase
    .from('reports')
    .select('title, client_name')
    .eq('slug', slug)
    .eq('status', 'published')
    .single();

  if (!data) return { title: 'Report Not Found' };

  return {
    title: `${data.title}`,
    description: `Report for ${data.client_name}`,
    robots: 'noindex, nofollow',
  };
}

export default async function PublicReportPage({ params }: Props) {
  const { slug } = await params;
  const supabase = createBrowserClient();

  const { data, error } = await supabase
    .from('reports')
    .select('*, organizations!inner(branding)')
    .eq('slug', slug)
    .eq('status', 'published')
    .single();

  if (error || !data) {
    notFound();
  }

  const report = data as unknown as ReportRecord & {
    organizations?: { branding?: OrgBranding };
  };
  const reportData = recordToReport(report);
  const orgBranding = report.organizations?.branding as OrgBranding | undefined;

  return (
    <>
      <ViewTracker documentType="report" documentId={report.id} slug={slug} />
      <ProposalToolbar projectName={report.title} />
      <ReportRenderer data={reportData} orgBranding={orgBranding} />
    </>
  );
}
