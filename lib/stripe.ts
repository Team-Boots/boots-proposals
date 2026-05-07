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
