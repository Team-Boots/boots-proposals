import Link from 'next/link';
import { ChevronRight, FileSearch } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';

import PortalHeader from '@/components/PortalHeader';
import { getSessionContext } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { ComplianceMatrix } from '@/components/rfp';
import { loadRfpRequirements } from '@/lib/rfp';

export const metadata: Metadata = {
  title: 'Compliance matrix · Boots',
};

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CompliancePage({ params }: Props) {
  const { id } = await params;

  const ctx = await getSessionContext();
  if (!ctx) redirect('/login');

  const supabase = await createSupabaseServer();
  const { data: proposal } = await supabase
    .from('proposals')
    .select('id, project_name, client_name, is_rfp')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (!proposal) notFound();

  const requirements = await loadRfpRequirements(id, ctx.orgId);

  return (
    <div className="min-h-screen bg-[var(--apple-gray)] flex flex-col">
      <PortalHeader activeTab="proposals" />

      <nav aria-label="Breadcrumb" className="bg-white border-b border-gray-200">
        <div className="max-w-[1200px] mx-auto px-6 py-3 flex items-center gap-2 text-[12px]">
          <Link
            href="/proposals"
            className="text-[var(--navy)]/70 hover:text-[var(--navy)] hover:underline transition-colors"
          >
            Pipeline
          </Link>
          {proposal.client_name && (
            <>
              <ChevronRight size={12} className="text-gray-300" />
              <span className="text-[var(--navy)]/60">{proposal.client_name}</span>
            </>
          )}
          <ChevronRight size={12} className="text-gray-300" />
          <Link
            href={`/proposals/${id}`}
            className="font-bold text-[var(--navy)] hover:underline"
          >
            {proposal.project_name}
          </Link>
        </div>
      </nav>

      <main className="flex-1 px-6 py-6">
        <div className="max-w-[1200px] mx-auto">
          {requirements.length === 0 ? (
            <EmptyState isRfp={!!proposal.is_rfp} />
          ) : (
            <ComplianceMatrix
              proposalId={id}
              buyerName={proposal.client_name ?? undefined}
              requirements={requirements}
            />
          )}
        </div>
      </main>
    </div>
  );
}

function EmptyState({ isRfp }: { isRfp: boolean }) {
  return (
    <div className="rounded-xl bg-white border border-gray-200 px-8 py-12 text-center">
      <div className="inline-grid place-items-center w-12 h-12 rounded-full bg-[var(--gray-100)] text-[var(--navy)]">
        <FileSearch size={20} strokeWidth={2} />
      </div>
      <h2 className="text-lg font-bold text-[var(--navy)] mt-4">
        No requirements extracted yet
      </h2>
      <p className="text-[13px] text-gray-600 mt-2 max-w-md mx-auto">
        {isRfp
          ? 'Brain extraction will populate this matrix when the Regenerate action ships in the next data PR.'
          : 'This proposal isn’t flagged as an RFP response. Flip the is_rfp flag in the proposal record to enable Brain extraction.'}
      </p>
    </div>
  );
}
