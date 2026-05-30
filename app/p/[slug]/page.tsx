import { supabaseAdmin } from '@/lib/supabase';
import { recordToProposal } from '@/lib/types';
import type { ProposalRecord, OrgBranding } from '@/lib/types';
import { BRAND } from '@/config/brand';
import ProposalRendererSwitch from '@/components/ProposalRendererSwitch';
import ViewTracker from '@/components/ViewTracker';
import { BuyerHeader, BuyerLifecycle, SignBlock } from '@/components/buyer';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = supabaseAdmin();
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
  const supabase = supabaseAdmin();

  const { data, error } = await supabase
    .from('proposals')
    .select('*, organizations!inner(branding), clients(company)')
    .eq('slug', slug)
    .eq('status', 'published')
    .single();

  if (error || !data) {
    notFound();
  }

  const proposal = data as unknown as ProposalRecord & {
    deposit_amount_cents?: number | null;
    deposit_paid_at?: string | null;
    published_branding?: OrgBranding;
    organizations?: { branding?: OrgBranding };
    clients?: { company?: string | null } | null;
  };

  const proposalData = recordToProposal(proposal);
  const orgBranding = (proposal.published_branding || proposal.organizations?.branding) as OrgBranding | undefined;
  const sellerName = orgBranding?.companyName || BRAND.companyShort;
  const buyerCompanyName =
    proposal.clients?.company?.trim() ||
    (proposal.client_name ?? '').trim() ||
    (proposal.prepared_for ?? '').trim() ||
    'your team';

  return (
    <main className="min-h-screen" style={{ background: 'var(--apple-gray)' }}>
      <ViewTracker documentType="proposal" documentId={proposal.id} slug={slug} />
      <BuyerHeader
        projectName={proposalData.project_name}
        orgName={sellerName}
        orgBranding={orgBranding}
      />
      <div className="mx-auto max-w-[960px] px-4 sm:px-6 py-8 space-y-6">
        <BuyerLifecycle currentStage={proposal.signed_at ? 'signed' : 'viewed'} />
        <ProposalRendererSwitch proposal={proposal} orgBranding={orgBranding} />
        <SignBlock
          slug={slug}
          projectName={proposalData.project_name}
          sellerName={sellerName}
          buyerCompanyName={buyerCompanyName}
          depositCents={proposal.deposit_amount_cents ?? 0}
          initialSignedAt={proposal.signed_at ?? null}
          initialDepositPaidAt={proposal.deposit_paid_at ?? null}
        />
      </div>
    </main>
  );
}
