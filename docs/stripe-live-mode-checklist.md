# Stripe Live Mode Checklist

Step-by-step guide to switch from Stripe test mode to live mode.

## Pre-flight

- [ ] Stripe account is fully activated (identity verification complete)
- [ ] Live products and prices exist in Stripe Dashboard (or will be auto-created)

## 1. Swap API Keys

### Vercel (frontend + API routes)

In **Vercel Dashboard > Project Settings > Environment Variables**, update:

| Variable | From (test) | To (live) |
|----------|------------|-----------|
| `STRIPE_SECRET_KEY` | `sk_test_...` | `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (test) | `whsec_...` (live) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_test_...` | `pk_live_...` |

### Fly.io (worker)

```bash
fly secrets set STRIPE_SECRET_KEY=sk_live_... -a boots-proposal-worker
```

The worker only needs `STRIPE_SECRET_KEY` (no publishable key or webhook secret).

## 2. Create Live Webhook Endpoint

1. Go to **Stripe Dashboard > Developers > Webhooks** (make sure you're in **Live mode**).
2. Click **Add endpoint**.
3. URL: `https://boots-proposals.vercel.app/api/webhooks`
4. Select events:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
5. Copy the **Signing secret** (`whsec_...`) and update `STRIPE_WEBHOOK_SECRET` in Vercel.

## 3. Verify Live Prices

Ensure your Stripe price IDs in the codebase match live mode prices:

```bash
# Check what price IDs the app references
grep -r "price_" lib/ app/ --include="*.ts" --include="*.tsx"
```

If you used test-mode price IDs, create matching products/prices in live mode and update the IDs.

## 4. Test the Full Flow

1. **Redeploy** Vercel and Fly.io after updating env vars.
2. Sign up with an invite code.
3. Go to Settings > Billing > Upgrade to Starter.
4. Use a **real card** (your own) to complete checkout.
5. Verify:
   - [ ] Checkout redirects to Stripe, payment succeeds
   - [ ] Webhook fires and org plan updates to `starter`
   - [ ] Billing page shows active subscription
   - [ ] AI proposal limits increase to 25/month
6. Cancel the subscription from billing page to verify downgrade works.
7. Refund yourself in Stripe Dashboard.

## 5. Enable Webhook Failure Alerts

In Stripe Dashboard > Developers > Webhooks > your endpoint:
- Enable **Email notifications on failure**

## Post-launch

- [ ] Monitor Sentry for any Stripe-related errors
- [ ] Check Stripe Dashboard for failed payments in first 48 hours
- [ ] Verify webhook delivery success rate is 100%
