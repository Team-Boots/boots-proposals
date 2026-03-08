import { createBrowserClient } from '@/lib/supabase';
import { recordToContract } from '@/lib/types';
import type { ContractRecord, OrgBranding } from '@/lib/types';
import { BRAND } from '@/config/brand';
import ContractRenderer from '@/components/ContractRenderer';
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
    .from('contracts')
    .select('title, client_name')
    .eq('slug', slug)
    .eq('status', 'sent')
    .single();

  if (!data) return { title: 'Contract Not Found' };

  return {
    title: `${data.title} - ${BRAND.meta.contractSuffix}`,
    description: `Services Agreement for ${data.client_name}`,
    robots: 'noindex, nofollow',
  };
}

export default async function PublicContractPage({ params }: Props) {
  const { slug } = await params;
  const supabase = createBrowserClient();

  const { data, error } = await supabase
    .from('contracts')
    .select('*, organizations!inner(branding)')
    .eq('slug', slug)
    .eq('status', 'sent')
    .single();

  if (error || !data) {
    notFound();
  }

  const contract = data as ContractRecord & {
    published_branding?: OrgBranding;
    organizations?: { branding?: OrgBranding };
  };
  const contractData = recordToContract(contract);
  const orgBranding = (contract.published_branding || contract.organizations?.branding) as OrgBranding | undefined;

  return (
    <>
      <ViewTracker documentType="contract" documentId={contract.id} slug={slug} />
      <ProposalToolbar projectName={contract.title} />
      <ContractRenderer data={contractData} orgBranding={orgBranding} />
    </>
  );
}
