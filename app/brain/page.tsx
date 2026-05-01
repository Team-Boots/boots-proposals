import { redirect } from 'next/navigation';
import PortalHeader from '@/components/PortalHeader';
import BrainSurface, { type BrainEntry } from '@/components/brain/BrainSurface';
import { getSessionContext } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { readinessFromRows } from '@/lib/brain-readiness';

export const dynamic = 'force-dynamic';

export default async function BrainPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect('/login');

  const supabase = await createSupabaseServer();

  const [entriesRes, reviewsRes] = await Promise.allSettled([
    supabase
      .from('org_brain')
      .select('id, content_type, content_text, created_at')
      .eq('org_id', ctx.orgId)
      .order('content_type')
      .order('created_at', { ascending: true }),
    supabase
      .from('org_brain_section_reviews')
      .select('content_type')
      .eq('org_id', ctx.orgId),
  ]);

  if (entriesRes.status === 'rejected') throw entriesRes.reason;
  if (entriesRes.value.error) throw entriesRes.value.error;

  const entries: BrainEntry[] = (entriesRes.value.data ?? []).map((row) => ({
    id: row.id,
    content_type: row.content_type,
    content_text: row.content_text,
    created_at: row.created_at,
  }));
  const { pct } = readinessFromRows(entries);

  // Reviewed map is best-effort — if the table is missing (pre-migration env)
  // or RLS denies, we fall back to "no sections reviewed" rather than 500'ing the page.
  const initialReviewed: Record<string, true> = {};
  if (reviewsRes.status === 'fulfilled' && !reviewsRes.value.error) {
    for (const row of reviewsRes.value.data ?? []) {
      if (row.content_type) initialReviewed[row.content_type] = true;
    }
  }

  return (
    <>
      <PortalHeader activeTab="brain" brainPct={pct} />
      <BrainSurface
        initialEntries={entries}
        pct={pct}
        orgId={ctx.orgId}
        initialReviewed={initialReviewed}
      />
    </>
  );
}
