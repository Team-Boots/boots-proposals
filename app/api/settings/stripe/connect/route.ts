import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { stripe } from '@/lib/stripe';
import { writeAuditLog } from '@/lib/audit-log';

// POST /api/settings/stripe/connect
//
// Starts (or resumes) Stripe Connect onboarding for the active org. Creates a
// v2 Connect account on first call, persists stripe_account_id, and returns a
// fresh Account Link URL the browser can navigate to. The actual KYC happens
// on Stripe's hosted onboarding screens; status is reconciled by the
// /api/settings/stripe/return GET handler and the account.updated webhook.
//
// Controller properties (intentional, see docs/architecture/stripe-connect-platform-setup-runbook.md):
// - dashboard: 'full'                            → sellers get their own Stripe dashboard for
//                                                  payouts, disputes, refunds, and tax docs.
//                                                  Matches Stripe's recommended platform default
//                                                  and the original UI mockup's "View dashboard" link.
// - defaults.responsibilities.fees_collector:    → 'stripe' = Stripe debits the connected account
//                                                  for processing fees (legacy "fees.payer = account").
// - defaults.responsibilities.losses_collector:  → 'stripe' = Stripe takes fraud/chargeback risk;
//                                                  Boots is not on the hook for negative balances.
// - requirements_collector is auto-derived from the two above and is NOT settable in the API.
export async function POST(request: NextRequest) {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  const { data: org, error: orgErr } = await supabase
    .from('organizations')
    .select('id, name, stripe_account_id, stripe_account_status')
    .eq('id', ctx.orgId)
    .single();

  if (orgErr || !org) {
    return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
  }

  let accountId = org.stripe_account_id;

  if (!accountId) {
    try {
      // Create v2 account via stripe.v2.core.accounts.create.
      // Metadata carries org_id so the account.updated webhook can join back
      // by either stripe_account_id (preferred) or metadata.org_id (fallback).
      const account = await stripe().v2.core.accounts.create({
        dashboard: 'full',
        defaults: {
          responsibilities: {
            fees_collector: 'stripe',
            losses_collector: 'stripe',
          },
        },
        // Stripe requires identity.country before configuration.merchant so it
        // can apply country-specific regulations to the requested capabilities.
        // Hardcoded 'US' for the pilot — pricing is USD-only and orgs have no
        // country column today. International support is a future PR.
        identity: { country: 'US' },
        configuration: {
          // merchant: capabilities for COLLECTING money from buyers (card / ACH debits).
          merchant: {
            capabilities: {
              card_payments: { requested: true },
              ach_debit_payments: { requested: true },
            },
          },
          // recipient: capabilities for RECEIVING transfers from the platform.
          // Required for destination charges (PR D's deposit flow uses
          // transfer_data.destination on the platform-side PaymentIntent).
          // Without this, Stripe returns insufficient_capabilities_for_transfer.
          recipient: {
            capabilities: {
              stripe_balance: {
                stripe_transfers: { requested: true },
              },
            },
          },
        },
        metadata: { org_id: org.id },
        include: ['configuration.merchant', 'configuration.recipient', 'identity', 'requirements'],
      });

      accountId = account.id;

      const { error: updateErr } = await supabaseAdmin()
        .from('organizations')
        .update({ stripe_account_id: accountId, stripe_account_status: 'pending' })
        .eq('id', org.id);

      if (updateErr) {
        console.error('[stripe/connect] Failed to persist stripe_account_id:', updateErr.message);
        return NextResponse.json(
          { error: 'Account created but could not be saved. Contact support with this error.' },
          { status: 500 },
        );
      }

      await writeAuditLog({
        orgId: org.id,
        userId: ctx.userId,
        action: 'stripe.connect.account_created',
        actorScope: 'user',
        resourceType: 'stripe_account',
        resourceId: accountId,
        metadata: { stripe_account_id: accountId },
        request,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Stripe error';
      console.error('[stripe/connect] v2.core.accounts.create failed:', message);
      return NextResponse.json(
        { error: `Stripe Connect is not configured. ${message}` },
        { status: 502 },
      );
    }
  }

  // Always create a fresh Account Link — they expire after a few minutes and
  // are single-use. Both URLs land on /api/settings/stripe/return; the type
  // query param tells the return handler whether to refresh or finalize.
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

  let link: Stripe.AccountLink;
  try {
    link = await stripe().accountLinks.create({
      account: accountId,
      type: 'account_onboarding',
      return_url: `${baseUrl}/api/settings/stripe/return?type=return`,
      refresh_url: `${baseUrl}/api/settings/stripe/return?type=refresh`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Stripe error';
    console.error('[stripe/connect] accountLinks.create failed:', message);
    return NextResponse.json(
      { error: `Could not start onboarding. ${message}` },
      { status: 502 },
    );
  }

  return NextResponse.json({ url: link.url });
}
