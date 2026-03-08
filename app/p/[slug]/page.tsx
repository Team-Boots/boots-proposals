import { createBrowserClient } from '@/lib/supabase';
import { recordToProposal } from '@/lib/types';
import type { ProposalRecord, OrgBranding } from '@/lib/types';
import { BRAND } from '@/config/brand';
import ProposalRenderer from '@/components/ProposalRenderer';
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
    .from('proposals')
    .select('project_name, subtitle')
    .eq('slug', slug)
    .eq('status', 'published')
    .single();

  if (!data) return { title: 'Proposal Not Found' };

  return {
    title: `${data.project_name} - ${BRAND.meta.proposalSuffix}`,
    description: data.subtitle,
    robots: 'noindex, nofollow',
  };
}

export default async function PublicProposalPage({ params }: Props) {
  const { slug } = await params;
  const supabase = createBrowserClient();

  const { data, error } = await supabase
    .from('proposals')
    .select('*, organizations!inner(branding)')
    .eq('slug', slug)
    .eq('status', 'published')
    .single();

  if (error || !data) {
    notFound();
  }

  const proposal = data as unknown as ProposalRecord & {
    published_branding?: OrgBranding;
    organizations?: { branding?: OrgBranding };
  };

  const proposalData = recordToProposal(proposal);
  const orgBranding = (proposal.published_branding || proposal.organizations?.branding) as OrgBranding | undefined;

  return (
    <>
      <ViewTracker documentType="proposal" documentId={proposal.id} slug={slug} />
      <ProposalToolbar projectName={proposalData.project_name} />
      <ProposalRenderer data={proposalData} orgBranding={orgBranding} />
    </>
  );
}
