import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { stripe, getStripePriceId, createOrGetStripeCustomer } from '@/lib/stripe';

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const { plan } = body;

  // Validate plan
  let priceId: string;
  try {
    priceId = getStripePriceId(plan);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('Missing env var')) {
      return NextResponse.json(
        { error: 'Billing is not configured yet. Please contact support.' },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: `Invalid plan: ${plan}` }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Get org details
  const { data: org } = await supabase
    .from('organizations')
    .select('id, name, plan, stripe_customer_id, stripe_subscription_id')
    .eq('id', ctx.orgId)
    .single();

  if (!org) {
    return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
  }

  // Block if already has active subscription
  if (org.stripe_subscription_id) {
    return NextResponse.json(
      { error: 'Organization already has an active subscription. Use the billing portal to change plans.' },
      { status: 409 },
    );
  }

  // Get or create Stripe customer
  const customerId = await createOrGetStripeCustomer(org);

  const planLabel = plan.charAt(0).toUpperCase() + plan.slice(1);

  const session = await stripe().checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings/billing?success=true`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings/billing`,
    metadata: { org_id: org.id, plan },
    subscription_data: {
      description: `Boots Proposals — ${planLabel} Plan`,
      metadata: { org_id: org.id, plan },
    },
  });

  return NextResponse.json({ url: session.url });
}
