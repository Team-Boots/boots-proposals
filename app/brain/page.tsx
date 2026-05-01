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
  const { data, error } = await supabase
    .from('org_brain')
    .select('id, content_type, content_text, created_at')
    .eq('org_id', ctx.orgId)
    .order('content_type')
    .order('created_at', { ascending: true });

  if (error) throw error;

  const entries: BrainEntry[] = (data ?? []).map((row) => ({
    id: row.id,
    content_type: row.content_type,
    content_text: row.content_text,
    created_at: row.created_at,
  }));
  const { pct } = readinessFromRows(entries);

  return (
    <>
      <PortalHeader activeTab="brain" brainPct={pct} />
      <BrainSurface initialEntries={entries} pct={pct} />
    </>
  );
}
