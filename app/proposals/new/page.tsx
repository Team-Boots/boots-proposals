import { redirect } from 'next/navigation';
import PortalHeader from '@/components/PortalHeader';
import ProposalCommandCenter from '@/components/ProposalCommandCenter';
import ProposalReadinessRail, { type RecentProposal } from '@/components/ProposalReadinessRail';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { getBrainReadiness, type BrainReadiness } from '@/lib/brain-readiness';
import type { Skill } from '@/lib/skills/types';

export const dynamic = 'force-dynamic';

interface ProfileSlice {
  full_name: string | null;
  completed_welcome_tour: boolean | null;
}

interface ProposalRow {
  id: string;
  slug: string | null;
  project_name: string;
  client_name: string;
  status: string;
  updated_at: string | null;
}

interface PageViewRow {
  document_id: string;
}

const RECENT_PROPOSAL_LIMIT = 3;

export default async function ProposalsNewPage() {
  const ctx = await requireSession();
  if (ctx instanceof Response) {
    redirect('/login');
  }

  const supabase = await createSupabaseServer();

  const profilePromise = supabase
    .from('profiles')
    .select('full_name, completed_welcome_tour')
    .eq('id', ctx.userId)
    .maybeSingle()
    .then(({ data }) => data as ProfileSlice | null);

  const readinessPromise = getBrainReadiness(supabase, ctx.orgId);

  const recentProposalsPromise = supabase
    .from('proposals')
    .select('id, slug, project_name, client_name, status, updated_at')
    .eq('org_id', ctx.orgId)
    .order('updated_at', { ascending: false })
    .limit(RECENT_PROPOSAL_LIMIT)
    .then(({ data }) => (data as ProposalRow[] | null) ?? []);

  // Pinned + recent skills, capped at 8 — the chip strip would wrap awkwardly above that.
  const skillsPromise = supabase
    .from('user_skills')
    .select('*')
    .eq('org_id', ctx.orgId)
    .order('is_pinned', { ascending: false })
    .order('last_used_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(8)
    .then(({ data }) => (data as Skill[] | null) ?? []);

  const [profileSettled, readinessSettled, proposalsSettled, skillsSettled] = await Promise.allSettled([
    profilePromise,
    readinessPromise,
    recentProposalsPromise,
    skillsPromise,
  ]);

  const profile: ProfileSlice | null =
    profileSettled.status === 'fulfilled' ? profileSettled.value : null;

  const readiness: BrainReadiness | null =
    readinessSettled.status === 'fulfilled' ? readinessSettled.value : null;

  const proposals: ProposalRow[] =
    proposalsSettled.status === 'fulfilled' ? proposalsSettled.value : [];

  const initialSkills: Skill[] =
    skillsSettled.status === 'fulfilled' ? skillsSettled.value : [];

  // Page-views fan-out: only fetch counts for the proposals we just retrieved.
  let viewCounts: Record<string, number> = {};
  if (proposals.length > 0) {
    const ids = proposals.map((p) => p.id);
    const { data: viewRows } = await supabase
      .from('page_views')
      .select('document_id')
      .eq('org_id', ctx.orgId)
      .eq('document_type', 'proposal')
      .in('document_id', ids);
    viewCounts = ((viewRows as PageViewRow[] | null) ?? []).reduce<Record<string, number>>(
      (acc, row) => {
        acc[row.document_id] = (acc[row.document_id] ?? 0) + 1;
        return acc;
      },
      {},
    );
  }

  const recentProposals: RecentProposal[] = proposals.map((p) => ({
    id: p.id,
    slug: p.slug,
    project_name: p.project_name,
    client_name: p.client_name,
    status: p.status,
    updated_at: p.updated_at,
    view_count: viewCounts[p.id] ?? 0,
  }));

  const fullName = profile?.full_name ?? '';
  const firstName = fullName ? fullName.split(' ')[0] : '';
  const hasBrainData = (readiness?.pct ?? 0) > 0;
  const showWelcomeBannerInitial = profile?.completed_welcome_tour === false;
  const uploadDocsEnabled = process.env.NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED === 'true';
  const brainPct = readiness?.pct;

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="dashboard" userName={fullName || undefined} brainPct={brainPct} />

      <main className="max-w-6xl mx-auto px-6 sm:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <ProposalCommandCenter
              firstName={firstName}
              hasBrainData={hasBrainData}
              showWelcomeBannerInitial={showWelcomeBannerInitial}
              uploadDocsEnabled={uploadDocsEnabled}
              initialSkills={initialSkills}
            />
          </div>
          <div className="lg:col-span-1">
            <ProposalReadinessRail readiness={readiness} recentProposals={recentProposals} />
          </div>
        </div>
      </main>
    </div>
  );
}
