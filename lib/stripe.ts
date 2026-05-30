import Stripe from 'stripe';
import { supabaseAdmin } from '@/lib/supabase';

export type StripeAccountStatus = 'pending' | 'restricted' | 'enabled' | 'disabled';

// Maps a Stripe Account object's lifecycle flags to a single status string we
// store in organizations.stripe_account_status. Used by the Connect return
// route, the KPIs route, and the account.updated webhook handler. Accepts
// either v1 Stripe.Account or v2 Stripe.V2.Core.Account via a structural type.
//
// Order matters: `disabled` and `enabled` are terminal states and beat
// `restricted`/`pending`. An account with no requirements due AND both
// charges_enabled + payouts_enabled is `enabled`. An account with currently_due
// requirements is `restricted` (payouts may still work, but onboarding is
// incomplete). Otherwise we treat it as `pending`.
interface AccountStatusFields {
  charges_enabled?: boolean | null;
  payouts_enabled?: boolean | null;
  requirements?: {
    disabled_reason?: string | null;
    currently_due?: string[] | null;
  } | null;
}

export function deriveStripeAccountStatus(account: AccountStatusFields): StripeAccountStatus {
  if (account.requirements?.disabled_reason) return 'disabled';
  if (account.charges_enabled && account.payouts_enabled) return 'enabled';
  if ((account.requirements?.currently_due?.length ?? 0) > 0) return 'restricted';
  return 'pending';
}

let _stripe: Stripe | null = null;

export function stripe(): Stripe {
  if (!_stripe) {
    const raw = process.env.STRIPE_SECRET_KEY;
    if (!raw) throw new Error('STRIPE_SECRET_KEY is not set');
    const key = raw.trim();
    if (!/^sk_(test|live)_[A-Za-z0-9]+$/.test(key)) {
      throw new Error(
        'STRIPE_SECRET_KEY is malformed (expected a Stripe secret key with no whitespace or wrapping quotes)',
      );
    }
    _stripe = new Stripe(key, { apiVersion: '2026-01-28.clover' });
  }
  return _stripe;
}

const PLAN_ENV_KEYS: Record<string, string> = {
  starter: 'STRIPE_STARTER_PRICE_ID',
  professional: 'STRIPE_PRO_PRICE_ID',
};

/**
 * Map a plan name to its Stripe price ID.
 * Throws for "free" or unknown plans (no checkout for free tier).
 */
export function getStripePriceId(plan: string): string {
  const envKey = PLAN_ENV_KEYS[plan];
  if (!envKey) {
    throw new Error(`No Stripe price for plan: ${plan}`);
  }
  const raw = process.env[envKey];
  if (!raw) {
    throw new Error(`Missing env var ${envKey} for plan: ${plan}`);
  }
  const priceId = raw.trim();
  if (!/^price_[A-Za-z0-9]+$/.test(priceId)) {
    throw new Error(
      `${envKey} is malformed (expected price_... with no whitespace or quotes)`,
    );
  }
  return priceId;
}

/**
 * Get the existing Stripe customer for an org, or create one.
 * Saves the new customer ID back to the org row.
 */
export async function createOrGetStripeCustomer(org: {
  id: string;
  name: string;
  stripe_customer_id: string | null;
}): Promise<string> {
  if (org.stripe_customer_id) {
    return org.stripe_customer_id;
  }

  const customer = await stripe().customers.create({
    name: org.name,
    metadata: { org_id: org.id },
  });

  const admin = supabaseAdmin();
  await admin
    .from('organizations')
    .update({ stripe_customer_id: customer.id })
    .eq('id', org.id);

  return customer.id;
}

// ---- Deposit capture (PR D) ------------------------------------------------

interface OrgDepositPolicy {
  deposit_policy_type: string; // 'percentage' | 'fixed' | 'milestone' | 'none'
  deposit_default_percent: number | null;
  deposit_default_fixed_cents: number | null;
}

/**
 * Compute the deposit amount in cents from the org's deposit policy and the
 * proposal's total in cents. Called at proposal publish time so the value is
 * frozen onto `proposals.deposit_amount_cents` and the buyer pays exactly what
 * they saw, even if the seller later changes their default deposit %.
 *
 * Returns 0 for `none` and `milestone` (milestone schedules aren't billed at
 * signature — they're billed per phase later).
 */
export function deriveDepositCents(org: OrgDepositPolicy, totalCents: number): number {
  if (totalCents <= 0) return 0;
  switch (org.deposit_policy_type) {
    case 'percentage': {
      const pct = org.deposit_default_percent ?? 0;
      if (pct <= 0) return 0;
      return Math.round((totalCents * pct) / 100);
    }
    case 'fixed': {
      const fixed = org.deposit_default_fixed_cents ?? 0;
      return Math.min(fixed, totalCents);
    }
    case 'milestone':
    case 'none':
    default:
      return 0;
  }
}

const RESUMABLE_PI_STATUSES = new Set([
  'requires_payment_method',
  'requires_confirmation',
  'requires_action',
  'processing',
]);

export type DepositIntentResult =
  | { kind: 'created' | 'resumed'; clientSecret: string; paymentIntentId: string }
  | { kind: 'already_paid' };

/**
 * Idempotent PaymentIntent setup for a proposal's deposit.
 *
 * Strategy (DB-keyed primary, Stripe idempotency key as belt-and-suspenders):
 *   1. Look up existing deposits row by proposal_id.
 *   2. No row → create PI with idempotency key `deposit_${proposal.id}`,
 *      INSERT a deposits row, return its clientSecret (kind: 'created').
 *   3. Row exists → retrieve the PI from Stripe and branch on status:
 *        - succeeded → return { kind: 'already_paid' } (caller responds 409)
 *        - in-flight (requires_payment_method/confirmation/action, processing)
 *          → return its existing clientSecret (kind: 'resumed'). Never create
 *          a second PI for an in-flight one — `processing` is multi-day for
 *          ACH, the highest-risk double-charge vector.
 *        - terminal failure (payment_failed, canceled) → create a fresh PI,
 *          UPDATE the row's stripe_payment_intent_id in place.
 */
export async function createOrResumeDepositIntent(input: {
  proposal: { id: string; deposit_amount_cents: number };
  org: { id: string; stripe_account_id: string };
  buyerEmail: string;
}): Promise<DepositIntentResult> {
  const { proposal, org, buyerEmail } = input;
  const admin = supabaseAdmin();

  const { data: existingDeposit } = await admin
    .from('deposits')
    .select('id, stripe_payment_intent_id, status')
    .eq('proposal_id', proposal.id)
    .maybeSingle();

  if (existingDeposit) {
    const pi = await stripe().paymentIntents.retrieve(
      existingDeposit.stripe_payment_intent_id,
    );

    if (pi.status === 'succeeded') {
      return { kind: 'already_paid' };
    }

    if (RESUMABLE_PI_STATUSES.has(pi.status) && pi.client_secret) {
      return { kind: 'resumed', clientSecret: pi.client_secret, paymentIntentId: pi.id };
    }

    // Terminal failure or unexpected state → create a fresh PI and replace
    // the row's PI id in place. The old PI lingers in its terminal state on
    // Stripe and can't accidentally settle.
    const freshPi = await createDepositPaymentIntent({ proposal, org, buyerEmail });
    await admin
      .from('deposits')
      .update({
        stripe_payment_intent_id: freshPi.id,
        amount_cents: proposal.deposit_amount_cents,
        status: 'pending',
        buyer_email: buyerEmail,
        failure_code: null,
        failure_message: null,
      })
      .eq('id', existingDeposit.id);

    if (!freshPi.client_secret) {
      throw new Error('Stripe returned a PaymentIntent with no client_secret');
    }
    return { kind: 'created', clientSecret: freshPi.client_secret, paymentIntentId: freshPi.id };
  }

  // No existing row — first attempt.
  const pi = await createDepositPaymentIntent({ proposal, org, buyerEmail });

  await admin.from('deposits').insert({
    org_id: org.id,
    proposal_id: proposal.id,
    stripe_payment_intent_id: pi.id,
    amount_cents: proposal.deposit_amount_cents,
    currency: 'usd',
    status: 'pending',
    buyer_email: buyerEmail,
  });

  if (!pi.client_secret) {
    throw new Error('Stripe returned a PaymentIntent with no client_secret');
  }
  return { kind: 'created', clientSecret: pi.client_secret, paymentIntentId: pi.id };
}

/**
 * Internal: create a destination-charge PaymentIntent for a deposit.
 *
 * `transfer_data.destination` routes the funds to the seller's connected
 * account. `on_behalf_of` makes the connected account the merchant of record
 * for regulatory/tax/chargeback purposes. `application_fee_amount` is omitted
 * (no Boots platform fee in PR D — see `04-deposit-capture-prd.md`).
 *
 * Idempotency key is `deposit_${proposal_id}` so concurrent double-clicks
 * within Stripe's 24h idempotency window collapse to the same PI server-side.
 * Multi-day abandonment is covered by the DB-keyed lookup in the caller.
 */
async function createDepositPaymentIntent(input: {
  proposal: { id: string; deposit_amount_cents: number };
  org: { id: string; stripe_account_id: string };
  buyerEmail: string;
}) {
  const { proposal, org, buyerEmail } = input;
  return stripe().paymentIntents.create(
    {
      amount: proposal.deposit_amount_cents,
      currency: 'usd',
      automatic_payment_methods: { enabled: true },
      transfer_data: { destination: org.stripe_account_id },
      on_behalf_of: org.stripe_account_id,
      statement_descriptor_suffix: 'BOOTS DEPOSIT',
      receipt_email: buyerEmail,
      metadata: {
        proposal_id: proposal.id,
        org_id: org.id,
        buyer_email: buyerEmail,
      },
    },
    { idempotencyKey: `deposit_${proposal.id}` },
  );
}
