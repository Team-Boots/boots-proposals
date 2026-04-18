import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase';
import Stripe from 'stripe';
import { writeAuditLog } from '@/lib/audit-log';

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
  }

  const secrets = [
    process.env.STRIPE_WEBHOOK_SECRET,
    process.env.STRIPE_WEBHOOK_SECRET_TEST,
  ].filter((s): s is string => Boolean(s));

  if (secrets.length === 0) {
    return NextResponse.json({ error: 'No webhook secret configured' }, { status: 500 });
  }

  let event: Stripe.Event | null = null;
  for (const secret of secrets) {
    try {
      event = stripe().webhooks.constructEvent(body, signature, secret);
      break;
    } catch {
      // try next secret (live vs test have different signing secrets)
    }
  }

  if (!event) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const admin = supabaseAdmin();

  // Idempotency: skip if already processed
  const { data: existing } = await admin
    .from('stripe_webhook_events')
    .select('id')
    .eq('stripe_event_id', event.id)
    .single();

  if (existing) {
    return NextResponse.json({ received: true, skipped: true });
  }

  // Record event for dedup
  await admin.from('stripe_webhook_events').insert({
    stripe_event_id: event.id,
    event_type: event.type,
  });

  // Audit: log every webhook received
  await writeAuditLog({
    orgId: null, userId: null, action: 'stripe.webhook.received',
    actorScope: 'stripe', resourceType: 'stripe_event',
    metadata: { stripe_event_id: event.id, event_type: event.type }, request,
  });

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const orgId = session.metadata?.org_id;
      const plan = session.metadata?.plan;
      const customerId = session.customer as string | null;
      const subscriptionId = session.subscription as string | null;
      if (!orgId || !plan || !customerId || !subscriptionId) break;

      let subscriptionStatus: Stripe.Subscription.Status = 'incomplete';
      try {
        const subscription = await stripe().subscriptions.retrieve(subscriptionId);
        subscriptionStatus = subscription.status;
      } catch {
        // Keep safe fallback status if retrieval fails; later webhook updates can reconcile.
      }

      // Update org plan and Stripe IDs
      await admin
        .from('organizations')
        .update({
          plan,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
        })
        .eq('id', orgId);

      // Create subscription record
      await admin.from('subscriptions').insert({
        org_id: orgId,
        stripe_subscription_id: subscriptionId,
        plan,
        status: subscriptionStatus,
      });

      await writeAuditLog({
        orgId, userId: null, action: 'stripe.subscription.created',
        actorScope: 'stripe', resourceType: 'subscription',
        resourceId: subscriptionId,
        metadata: {
          stripe_event_id: event.id, plan,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          stripe_subscription_status: subscriptionStatus,
        }, request,
      });
      break;
    }

    case 'invoice.paid': {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;

      // Look up org by Stripe customer ID
      const { data: org } = await admin
        .from('organizations')
        .select('id')
        .eq('stripe_customer_id', customerId)
        .single();

      if (org) {
        await admin.from('invoices').insert({
          org_id: org.id,
          stripe_invoice_id: invoice.id,
          amount_cents: invoice.amount_paid,
          currency: invoice.currency,
          status: 'paid',
          invoice_url: invoice.hosted_invoice_url,
          period_start: invoice.period_start
            ? new Date(invoice.period_start * 1000).toISOString()
            : null,
          period_end: invoice.period_end
            ? new Date(invoice.period_end * 1000).toISOString()
            : null,
        });

        // Update subscription period
        const paidSubId = invoice.subscription;
        if (paidSubId) {
          const subIdStr = typeof paidSubId === 'string' ? paidSubId : paidSubId.id;
          await admin
            .from('subscriptions')
            .update({
              current_period_end: invoice.period_end
                ? new Date(invoice.period_end * 1000).toISOString()
                : null,
            })
            .eq('stripe_subscription_id', subIdStr);
        }

        await writeAuditLog({
          orgId: org.id, userId: null, action: 'stripe.payment.succeeded',
          actorScope: 'stripe', resourceType: 'invoice',
          metadata: {
            stripe_event_id: event.id,
            amount_cents: invoice.amount_paid,
            currency: invoice.currency,
            stripe_invoice_id: invoice.id,
          }, request,
        });
      }
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const failedSubId = invoice.subscription;
      const failedCustomerId = invoice.customer as string;

      // Look up org for audit context
      const { data: failedOrg } = await admin
        .from('organizations')
        .select('id')
        .eq('stripe_customer_id', failedCustomerId)
        .single();

      if (failedSubId) {
        const subIdStr = typeof failedSubId === 'string' ? failedSubId : failedSubId.id;
        await admin
          .from('subscriptions')
          .update({ status: 'past_due' })
          .eq('stripe_subscription_id', subIdStr);
      }

      await writeAuditLog({
        orgId: failedOrg?.id ?? null, userId: null, action: 'stripe.payment.failed',
        actorScope: 'stripe', resourceType: 'invoice',
        metadata: {
          stripe_event_id: event.id,
          amount_cents: invoice.amount_due,
          currency: invoice.currency,
          attempt_count: invoice.attempt_count,
        }, request,
      });
      break;
    }

    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription;
      const plan = subscription.metadata?.plan;
      const updatedCustomerId = subscription.customer as string;

      // Look up org for audit context
      const { data: updatedOrg } = await admin
        .from('organizations')
        .select('id')
        .eq('stripe_customer_id', updatedCustomerId)
        .single();

      if (plan) {
        // Sync plan from Stripe metadata
        const statusMap: Record<Stripe.Subscription.Status, string> = {
          incomplete: 'incomplete',
          incomplete_expired: 'incomplete_expired',
          trialing: 'trialing',
          active: 'active',
          past_due: 'past_due',
          canceled: 'cancelled',
          unpaid: 'unpaid',
          paused: 'paused',
        };
        const mappedStatus = statusMap[subscription.status] ?? 'past_due';

        await admin
          .from('subscriptions')
          .update({ plan, status: mappedStatus })
          .eq('stripe_subscription_id', subscription.id);
      }

      await writeAuditLog({
        orgId: updatedOrg?.id ?? null, userId: null, action: 'stripe.subscription.updated',
        actorScope: 'stripe', resourceType: 'subscription',
        resourceId: subscription.id,
        metadata: {
          stripe_event_id: event.id,
          new_plan: plan ?? null,
          status: subscription.status,
        }, request,
      });
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      // Look up org for audit context (before downgrade)
      const { data: deletedOrg } = await admin
        .from('organizations')
        .select('id, plan')
        .eq('stripe_customer_id', customerId)
        .single();

      // Downgrade org to free
      await admin
        .from('organizations')
        .update({ plan: 'free', stripe_subscription_id: null })
        .eq('stripe_customer_id', customerId);

      // Mark subscription cancelled
      await admin
        .from('subscriptions')
        .update({ status: 'cancelled' })
        .eq('stripe_subscription_id', subscription.id);

      await writeAuditLog({
        orgId: deletedOrg?.id ?? null, userId: null, action: 'stripe.subscription.cancelled',
        actorScope: 'stripe', resourceType: 'subscription',
        resourceId: subscription.id,
        metadata: {
          stripe_event_id: event.id,
          plan_at_cancellation: deletedOrg?.plan ?? null,
          cancel_reason: subscription.cancellation_details?.reason ?? null,
        }, request,
      });
      break;
    }
  }

  return NextResponse.json({ received: true });
}
