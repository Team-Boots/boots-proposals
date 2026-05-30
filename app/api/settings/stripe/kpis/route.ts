import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { stripe } from '@/lib/stripe';

// GET /api/settings/stripe/kpis
//
// Returns live month-to-date stats for the active org's connected Stripe
// account. Caller must be an org owner or admin. Returns null fields when the
// org has no stripe_account_id (Connect not yet onboarded).
//
// Returns:
//   {
//     connected: boolean,
//     volumeMtdCents: number | null,    // Sum of successful charge amounts MTD
//     pendingPayoutCents: number | null, // Available + pending balance
//     stripeFeesMtdCents: number | null, // Sum of charge fees MTD
//     currency: string | null,
//   }
export async function GET() {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();
  const { data: org } = await supabase
    .from('organizations')
    .select('stripe_account_id')
    .eq('id', ctx.orgId)
    .single();

  if (!org?.stripe_account_id) {
    return NextResponse.json({
      connected: false,
      volumeMtdCents: null,
      pendingPayoutCents: null,
      stripeFeesMtdCents: null,
      currency: null,
    });
  }

  const accountId = org.stripe_account_id;
  const monthStart = startOfMonthUnix();

  try {
    // All Stripe calls scoped to the connected account via stripeAccount option.
    const [balance, charges] = await Promise.all([
      stripe().balance.retrieve(undefined, { stripeAccount: accountId }),
      stripe().charges.list(
        { created: { gte: monthStart }, limit: 100 },
        { stripeAccount: accountId },
      ),
    ]);

    const successfulCharges = charges.data.filter((c) => c.status === 'succeeded');
    const volumeMtdCents = successfulCharges.reduce((sum, c) => sum + c.amount, 0);
    // application_fee_amount is the platform fee (Boots' cut, set on the
    // PaymentIntent). Stripe's processing fee comes from balance_transaction
    // which we don't expand here for cost reasons — surface it in a follow-up.
    const stripeFeesMtdCents = successfulCharges.reduce(
      (sum, c) => sum + (c.application_fee_amount ?? 0),
      0,
    );

    const pendingPayoutCents = sumBalances(balance);
    const currency = successfulCharges[0]?.currency ?? balance.available[0]?.currency ?? 'usd';

    return NextResponse.json({
      connected: true,
      volumeMtdCents,
      pendingPayoutCents,
      stripeFeesMtdCents,
      currency,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Stripe error';
    console.error('[stripe/kpis] fetch failed for account', accountId, ':', message);
    return NextResponse.json(
      { error: 'Could not load Stripe stats. Try again in a moment.' },
      { status: 502 },
    );
  }
}

function startOfMonthUnix(): number {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0));
  return Math.floor(monthStart.getTime() / 1000);
}

function sumBalances(balance: { available: Array<{ amount: number }>; pending: Array<{ amount: number }> }): number {
  const available = balance.available.reduce((sum, b) => sum + b.amount, 0);
  const pending = balance.pending.reduce((sum, b) => sum + b.amount, 0);
  return available + pending;
}
