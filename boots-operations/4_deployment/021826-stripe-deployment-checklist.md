# Stripe Deployment Checklist

## Test Mode -> Production Switch

### Pre-Flight
- [ ] All billing tests pass (`npx vitest run`)
- [ ] Smoke tests completed manually in test mode
- [ ] Stripe account verified (business details submitted)

### Stripe Dashboard (Production Mode)
- [ ] Toggle "Test mode" OFF in Stripe Dashboard
- [ ] Create "Starter Plan" product — $29/mo recurring
- [ ] Create "Professional Plan" product — $79/mo recurring
- [ ] Note production Price IDs
- [ ] Create webhook endpoint: `https://boots-proposals.vercel.app/api/webhooks/stripe`
- [ ] Select events: checkout.session.completed, invoice.paid, invoice.payment_failed, customer.subscription.updated, customer.subscription.deleted
- [ ] Note production Webhook Signing Secret

### Vercel Environment Variables
- [ ] `vercel env rm STRIPE_SECRET_KEY production` (remove test key)
- [ ] `vercel env add STRIPE_SECRET_KEY production` -> paste `sk_live_...`
- [ ] `vercel env rm STRIPE_WEBHOOK_SECRET production`
- [ ] `vercel env add STRIPE_WEBHOOK_SECRET production` -> paste production `whsec_...`
- [ ] `vercel env rm STRIPE_STARTER_PRICE_ID production`
- [ ] `vercel env add STRIPE_STARTER_PRICE_ID production` -> paste production price ID
- [ ] `vercel env rm STRIPE_PRO_PRICE_ID production`
- [ ] `vercel env add STRIPE_PRO_PRICE_ID production` -> paste production price ID

### Deploy
- [ ] Push to main (auto-deploys to Vercel)
- [ ] Verify deployment succeeds

### Verification
- [ ] Test upgrade with a real card (use a $1 test or refund immediately)
- [ ] Verify webhook fires in Stripe Dashboard -> Webhooks -> Recent events
- [ ] Verify org plan updated in Supabase
- [ ] Verify invoice created in Supabase
- [ ] Cancel subscription via Stripe Portal
- [ ] Verify downgrade to free in Supabase

### Rollback Plan
- [ ] If anything fails: revert Vercel env vars to test mode keys
- [ ] Vercel instant rollback: dashboard -> Deployments -> previous -> Promote
