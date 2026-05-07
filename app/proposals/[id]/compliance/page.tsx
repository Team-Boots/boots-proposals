import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';

import PortalHeader from '@/components/PortalHeader';
import { getSessionContext } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { ComplianceMatrix } from '@/components/rfp';
import type { RfpRequirement } from '@/components/rfp';

export const metadata: Metadata = {
  title: 'Compliance matrix · Boots',
};

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

// TODO(data PR): replace DEMO_REQUIREMENTS with `loadRfpRequirements(id)`
// reading from the rfp_requirements table. See docs/architecture/ui-redesign.md PR 5.
const DEMO_REQUIREMENTS: RfpRequirement[] = [
  {
    id: 'demo-1',
    code: 'R-01',
    category: 'Mandatory',
    requirement: 'Vendor must be registered to do business in Illinois.',
    evidence: 'IL Sec of State #74821',
    mappedSection: 'Cover · Vendor profile',
    status: 'met',
    brainConfidence: 100,
  },
  {
    id: 'demo-2',
    code: 'R-02',
    category: 'Mandatory',
    requirement: 'Minimum $2M general liability insurance.',
    evidence: 'Hiscox $5M',
    mappedSection: 'Appendix C · Insurance',
    status: 'met',
    brainConfidence: 100,
  },
  {
    id: 'demo-3',
    code: 'R-03',
    category: 'Mandatory',
    requirement: 'Three references from municipal clients (last 5 yrs).',
    evidence: 'Only 2 munis on record. Add Naperville Parks?',
    mappedSection: null,
    status: 'gap',
    brainConfidence: 87,
  },
  {
    id: 'demo-4',
    code: 'R-04',
    category: 'Technical',
    requirement: 'WCAG 2.1 AA accessibility commitment.',
    evidence: null,
    mappedSection: 'Scope · Accessibility',
    status: 'met',
    brainConfidence: null,
  },
  {
    id: 'demo-5',
    code: 'R-05',
    category: 'Technical',
    requirement: 'Section 508 compliance attestation.',
    evidence: null,
    mappedSection: 'Appendix A · Compliance',
    status: 'met',
    brainConfidence: null,
  },
  {
    id: 'demo-6',
    code: 'R-06',
    category: 'Technical',
    requirement: 'Hosting must be SOC 2 Type II certified.',
    evidence: 'Vercel SOC 2 — verify current cert date',
    mappedSection: 'Scope · Hosting',
    status: 'verify',
    brainConfidence: 100,
  },
  {
    id: 'demo-7',
    code: 'R-07',
    category: 'Pricing',
    requirement: 'Not-to-exceed pricing with optional renewals.',
    evidence: null,
    mappedSection: 'Pricing · NTE table',
    status: 'pending',
    brainConfidence: null,
  },
  {
    id: 'demo-8',
    code: 'R-08',
    category: 'Pricing',
    requirement: 'Volume discount tiers disclosed in proposal.',
    evidence: null,
    mappedSection: 'Pricing · Tiers',
    status: 'met',
    brainConfidence: null,
  },
  {
    id: 'demo-9',
    code: 'R-09',
    category: 'Operational',
    requirement: '24/7 support SLA with 1-hour P1 response.',
    evidence: 'Current SLA is business hours only.',
    mappedSection: null,
    status: 'gap',
    brainConfidence: 92,
  },
  {
    id: 'demo-10',
    code: 'R-10',
    category: 'Operational',
    requirement: 'Data residency restricted to US territory.',
    evidence: 'Vendor is US-only — clause not applicable.',
    mappedSection: null,
    status: 'na',
    brainConfidence: null,
  },
];

export default async function CompliancePage({ params }: Props) {
  const { id } = await params;

  const ctx = await getSessionContext();
  if (!ctx) redirect('/login');

  const supabase = await createSupabaseServer();
  const { data: proposal } = await supabase
    .from('proposals')
    .select('id, project_name, client_name')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (!proposal) notFound();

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
          <ComplianceMatrix
            proposalId={id}
            buyerName={proposal.client_name ?? undefined}
            requirements={DEMO_REQUIREMENTS}
          />
        </div>
      </main>
    </div>
  );
}
