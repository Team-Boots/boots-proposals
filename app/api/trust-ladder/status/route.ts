import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';

// GET /api/trust-ladder/status
// Returns a boolean for each of the 7 trust-ladder checkpoints for the
// authenticated user's active org. Uses Promise.allSettled so one failing
// query cannot knock out the whole response — failing items default to false.
export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();
  const orgId = ctx.orgId;

  const [orgRes, clientsRes, servicesRes, proposalsRes, templatesRes] = await Promise.allSettled([
    supabase
      .from('organizations')
      .select('completed_onboarding, branding, chatbot_instructions, plan')
      .eq('id', orgId)
      .single(),
    supabase.from('clients').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
    supabase.from('services').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
    supabase
      .from('proposals')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .neq('status', 'draft'),
    supabase.from('templates').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
  ]);

  const org =
    orgRes.status === 'fulfilled' && !orgRes.value.error ? orgRes.value.data : null;

  const branding = (org?.branding ?? {}) as { logoUrl?: string | null; primaryColor?: string | null };
  const hasBranding = Boolean(branding.logoUrl || branding.primaryColor);
  const hasChatFaq = Boolean(
    org?.chatbot_instructions && org.chatbot_instructions.trim().length > 0,
  );

  const countOk = (res: PromiseSettledResult<{ count: number | null; error: unknown }>): boolean => {
    if (res.status !== 'fulfilled') return false;
    if (res.value.error) return false;
    return (res.value.count ?? 0) > 0;
  };

  return NextResponse.json({
    brain: Boolean(org?.completed_onboarding),
    clients: countOk(clientsRes),
    branding: hasBranding,
    services: countOk(servicesRes),
    chatFaq: hasChatFaq,
    proposals: countOk(proposalsRes),
    templates: countOk(templatesRes),
    plan: (org?.plan as string) || 'free',
  });
}
