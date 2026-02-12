import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { getOrgUsage } from '@/lib/usage';
import { getTierLimits } from '@/lib/tier-limits';

export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  // Get org billing info
  const { data: org } = await supabase
    .from('organizations')
    .select('plan, stripe_customer_id, stripe_subscription_id')
    .eq('id', ctx.orgId)
    .single();

  // Get subscription
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('status, current_period_end')
    .eq('org_id', ctx.orgId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  // Get invoices
  const { data: invoices } = await supabase
    .from('invoices')
    .select('id, amount_cents, currency, status, invoice_url, created_at')
    .eq('org_id', ctx.orgId)
    .order('created_at', { ascending: false });

  const usage = await getOrgUsage(ctx.orgId);
  const limits = getTierLimits(org?.plan || 'free');

  return NextResponse.json({
    org: { plan: org?.plan || 'free', stripe_subscription_id: org?.stripe_subscription_id },
    subscription: subscription || null,
    invoices: invoices || [],
    usage,
    limits,
  });
}
