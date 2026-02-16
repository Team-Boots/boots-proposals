# Phase 6 PRD — Stripe Integration, Limit Enforcement & Bug Fixes

> **Project:** boots-proposal-system
> **Author:** Claude + Boots
> **Created:** February 16, 2026
> **Status:** Draft — Pending Review
> **Production:** https://boots-proposals.vercel.app

---

## Executive Summary

Phase 5 shipped token tracking, error classification, admin cost dashboard, retry logic, and UX bug fixes. The billing infrastructure (Stripe checkout, webhooks, portal, usage tracking, tier limits) was built during Phases 3-5 but **never wired to a real Stripe account**. The result: users can sign up and use the product, but the upgrade path is completely broken.

Phase 6 addresses three priorities:
1. **Stripe Integration** — Connect the existing billing code to a real Stripe account (test mode first), fix the broken checkout flow, create products/prices
2. **Limit Enforcement** — Wire `checkLimit()` (currently dead code) into all creation routes so free tier limits are actually enforced
3. **Bug Fixes** — BUG-012 (track PATCH), BUG-013 (privacy/terms middleware), 1 failing test

### Business Impact

Without Phase 6, the product is **free for everyone forever**. No revenue path exists. Users cannot:
- Upgrade from free to paid (pricing CTAs redirect to wrong pages)
- Hit any usage limits (enforcement code exists but is not called)
- Access privacy/terms pages without being logged in (middleware blocks them)

### Bug Tracker Cross-Reference

This phase directly resolves: **BUG-012** (P2), **BUG-013** (P1)
Regression fix: `claim_next_job()` integration test

### Pre-Conditions

- Stripe account created in test mode (confirmed: `Boots-Stripe-Acco...`)
- Stripe API keys available: `pk_test_51T0jMfDR0DE...`, `sk_test_51T0jMfDR0DE...`
- No Stripe products/prices exist yet — must be created

---

## Current State Audit

### What's Built (Working Code, Not Wired)

| Component | File | Status |
|-----------|------|--------|
| Stripe client singleton | `lib/stripe.ts` | Built, needs env vars |
| Price ID lookup | `lib/stripe.ts` `getStripePriceId()` | Built, needs `STRIPE_STARTER_PRICE_ID` + `STRIPE_PRO_PRICE_ID` |
| Customer create/get | `lib/stripe.ts` `createOrGetStripeCustomer()` | Built |
| Checkout session | `app/api/billing/checkout/route.ts` | Built, needs env vars |
| Billing data API | `app/api/billing/route.ts` | Built |
| Customer portal | `app/api/billing/portal/route.ts` | Built |
| Webhook handler | `app/api/webhooks/stripe/route.ts` | Built (5 events, idempotent), needs `STRIPE_WEBHOOK_SECRET` |
| Billing page UI | `app/settings/billing/page.tsx` | Built |
| Pricing page | `app/(public)/pricing/page.tsx` | Built, CTAs broken |
| Tier limits config | `lib/tier-limits.ts` | Built (free/starter/professional/enterprise) |
| Usage counting | `lib/usage.ts` | Built (query-time counts) |
| Limit check function | `lib/check-limit.ts` | Built, **never called by any route** |
| Webhook dedup table | `supabase/migrations/011_stripe_webhook_events.sql` | Applied |
| Webhook middleware exempt | `middleware.ts` line 22 | Working |

### What's Broken

| # | Issue | Root Cause | Impact |
|---|-------|-----------|--------|
| 1 | Pricing page CTAs redirect logged-in users to `/proposals` | CTAs link to `/signup?plan=X`; middleware redirects authenticated users from `/signup` to `/proposals` | **Blocker**: No upgrade path for existing users |
| 2 | No Stripe env vars set | Never configured in `.env.local` or Vercel | **Blocker**: All Stripe API calls would throw |
| 3 | No Stripe products/prices | Fresh Stripe account, no products created | **Blocker**: `getStripePriceId()` would fail |
| 4 | **RESOLVED during audit**: Limit enforcement is ALREADY wired | `checkLimit()` is called in all 6 creation routes with 11 tests | N/A — already working |
| 4b | No frontend handling of limit_reached response | ProposalWizard shows generic error, not an upgrade prompt | **P1**: Users don't know they can upgrade |
| 5 | `/privacy` and `/terms` blocked by middleware (BUG-013) | Not in `PUBLIC_PATHS` set | **P1**: Legal pages inaccessible to unauthenticated users |
| 6 | Track PATCH never 404s (BUG-012) | Supabase `.update().eq()` silently succeeds with 0 rows | **P2**: Masks errors |
| 7 | `claim_next_job()` integration test failing | DB state issue in test | **P2**: 1 failing test |

### Existing Tests (22 billing-related)

| File | Tests | Coverage |
|------|-------|----------|
| `__tests__/api/webhooks/stripe.test.ts` | 8 | All 5 webhook events + signature + dedup + unknown event |
| `__tests__/api/billing/checkout.test.ts` | 4 | Valid checkout, invalid plan, unauth, already-subscribed |
| `__tests__/lib/stripe.test.ts` | 6 | Price ID lookup (4) + customer create/get (2) |
| `__tests__/lib/check-limit.test.ts` | ? | Limit check logic |
| `__tests__/api/enforce-limits.test.ts` | ? | Limit enforcement |

---

## Sub-Phase 6A: Stripe Setup + Checkout Flow Fix

**Goal:** Wire the existing billing code to a real Stripe account in test mode. Fix the broken checkout flow so users can actually upgrade.

### 6A-1: Stripe Dashboard Setup (Manual Steps)

These steps are performed by the operator in the Stripe Dashboard (test mode):

1. **Create Product: "Starter Plan"**
   - Name: `Starter Plan`
   - Description: `25 AI proposals/month, 100 proposals, 50 contracts, 3 team members`
   - Pricing: $29.00/month recurring
   - Note the resulting Price ID (format: `price_xxx`)

2. **Create Product: "Professional Plan"**
   - Name: `Professional Plan`
   - Description: `Unlimited AI proposals, unlimited proposals, unlimited contracts, 10 team members`
   - Pricing: $79.00/month recurring
   - Note the resulting Price ID (format: `price_xxx`)

3. **Create Webhook Endpoint** (for production — Stripe CLI handles local):
   - URL: `https://boots-proposals.vercel.app/api/webhooks/stripe`
   - Events: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`
   - Note the Webhook Signing Secret (format: `whsec_xxx`)

### 6A-2: Environment Variables

**Local (`.env.local`):**
```
STRIPE_SECRET_KEY=sk_test_51T0jMfDR0DE...
STRIPE_WEBHOOK_SECRET=whsec_... (from Stripe CLI for local, from Dashboard for production)
STRIPE_STARTER_PRICE_ID=price_... (from step 1)
STRIPE_PRO_PRICE_ID=price_... (from step 2)
```

**Vercel:**
```bash
vercel env add STRIPE_SECRET_KEY
vercel env add STRIPE_WEBHOOK_SECRET
vercel env add STRIPE_STARTER_PRICE_ID
vercel env add STRIPE_PRO_PRICE_ID
```

**Note:** `NEXT_PUBLIC_APP_URL` should already be set. Verify it equals `https://boots-proposals.vercel.app`.

### 6A-3: Stripe CLI Setup (Local Webhook Testing)

```bash
brew install stripe/stripe-cli/stripe
stripe login
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

The `stripe listen` command outputs a webhook signing secret for local use. Use this as `STRIPE_WEBHOOK_SECRET` in `.env.local`.

### 6A-4: Fix Pricing Page CTAs

**File:** `app/(public)/pricing/page.tsx`

**Current behavior:** All tier CTAs are static `<Link>` tags pointing to `/signup?plan=X`.

**New behavior:** The pricing page must detect auth state:
- **Unauthenticated user:** Link to `/signup?plan=X` (current behavior, correct for new users)
- **Authenticated user on free plan:** Button that POSTs to `/api/billing/checkout` with `{ plan: 'starter' }` or `{ plan: 'professional' }`, then redirects to Stripe Checkout URL
- **Authenticated user on paid plan:** Button that POSTs to `/api/billing/portal`, then redirects to Stripe Customer Portal
- **Enterprise:** Always `mailto:` link (unchanged)

**Implementation:** Convert to client component (`'use client'`). Check auth state via lightweight fetch (e.g., `/api/billing` which already returns org plan) or use Supabase browser client to check session. Show different CTA per state.

**Changes:**

| # | File | Change |
|---|------|--------|
| 1 | `app/(public)/pricing/page.tsx` | Convert to client component. Detect auth state. Authenticated free users get checkout button. Authenticated paid users get "Manage Plan" portal button. Unauthenticated get signup link. |

### 6A-5: Fix Middleware for Public Pages (BUG-013)

**File:** `middleware.ts`

**Change:** Add `/privacy` and `/terms` to `PUBLIC_PATHS`:

```typescript
const PUBLIC_PATHS = new Set([
  '/',
  '/pricing',
  '/signup',
  '/verify-email',
  '/login',
  '/forgot-password',
  '/privacy',   // <-- ADD
  '/terms',     // <-- ADD
]);
```

### 6A-6: Billing Page Success Handling

**File:** `app/settings/billing/page.tsx`

**Change:** Check for `?success=true` query param on mount. Show a green success banner: "Plan upgraded successfully!" that auto-dismisses after 5 seconds. Also re-fetch billing data to reflect the new plan (webhook may have already fired by the time user returns from Stripe).

### 6A Tests (10 tests across 3 files)

**`__tests__/components/PricingPage.test.tsx`** (NEW — 4 tests)

| # | Test Case | Type |
|---|-----------|------|
| 1 | Unauthenticated user sees CTA linking to `/signup?plan=starter` | component |
| 2 | Authenticated free user sees "Upgrade" button that triggers checkout | component |
| 3 | Authenticated paid user sees "Manage Plan" button | component |
| 4 | Enterprise tier always shows "Contact Us" mailto link | component |

**`__tests__/middleware.test.ts`** (MODIFY — 2 new tests)

| # | Test Case | Type |
|---|-----------|------|
| 5 | Unauthenticated request to `/privacy` passes through (not redirected) | unit |
| 6 | Unauthenticated request to `/terms` passes through (not redirected) | unit |

**`__tests__/pages/billing.test.tsx`** (MODIFY — 4 new tests)

| # | Test Case | Type |
|---|-----------|------|
| 7 | Billing page shows success banner when `?success=true` is present | component |
| 8 | Success banner auto-dismisses after timeout | component |
| 9 | Billing page fetches fresh data on mount (reflects plan change) | component |
| 10 | Billing page "Manage Subscription" button calls portal API | component |

### 6A Exit Criteria

- [ ] Stripe products created (Starter $29/mo, Professional $79/mo) with Price IDs
- [ ] Env vars set in `.env.local` and Vercel
- [ ] Stripe CLI installed and `stripe listen` forwards webhooks locally
- [ ] Pricing page: authenticated free user can click "Upgrade" → reaches Stripe Checkout
- [ ] Pricing page: unauthenticated user CTA links to `/signup?plan=X`
- [ ] `/privacy` and `/terms` accessible without login (BUG-013 fixed)
- [ ] Billing page shows success banner after checkout return
- [ ] Full checkout flow tested with Stripe test card (`4242 4242 4242 4242`)
- [ ] Webhook fires on checkout → org plan updated in DB
- [ ] 10 new tests pass
- [ ] All existing tests still pass (regression)

---

## Sub-Phase 6B: Upgrade Prompts (Frontend)

**Goal:** Show friendly upgrade prompts when users hit tier limits. The backend limit enforcement is ALREADY wired into all 6 routes with 11 tests passing.

**NOTE — AUDIT DISCOVERY:** During plan writing, we confirmed that `checkLimit()` from `lib/check-limit.ts` is already imported and called in all 6 creation routes: `generate-proposal`, `generate-contract`, `proposals POST`, `contracts POST`, `reports POST`, `clients POST`. There are 6 route enforcement tests + 5 check-limit unit tests already passing. The 403 response shape `{ error: 'limit_reached', limit, current, max, upgrade_url }` is already implemented. The ONLY gap is that the frontend doesn't detect this response and show a user-friendly upgrade nudge.

### 6B-1: Upgrade Prompt Component

**File:** `components/UpgradePrompt.tsx` (NEW)

Inline card (NOT a modal wall) that appears when a 403 `limit_reached` response is received:

```
┌──────────────────────────────────────────┐
│  You've used 3/3 AI proposals this month │
│                                          │
│  Upgrade to Starter for 25 proposals/mo  │
│                                          │
│  [View Plans]                            │
└──────────────────────────────────────────┘
```

Design principles:
- Friendly nudge, not a punishment
- Shows what they've used and what they'd get
- Links to `/pricing` (which now handles auth state correctly from 6A)
- Can be dismissed
- Uses existing brand colors (gold CTA on navy)

### 6B-4: Wire Upgrade Prompt into Creation Flows

| # | File | Where |
|---|------|-------|
| 1 | `components/ProposalWizard.tsx` | Show UpgradePrompt when generate-proposal returns 403 |
| 2 | `app/proposals/page.tsx` | Show UpgradePrompt when proposals POST returns 403 |
| 3 | `app/contracts/page.tsx` or contract creation flow | Show UpgradePrompt when contracts POST returns 403 |
| 4 | `app/reports/page.tsx` or report creation flow | Show UpgradePrompt when reports POST returns 403 |
| 5 | `app/clients/page.tsx` or client creation flow | Show UpgradePrompt when clients POST returns 403 |

### 6B Tests (12 tests across 3 files)

**`__tests__/api/enforce-limits.test.ts`** (MODIFY — 8 new tests)

| # | Test Case | Type |
|---|-----------|------|
| 1 | `POST /api/generate-proposal` returns 403 when AI proposals at monthly limit | unit |
| 2 | `POST /api/generate-proposal` succeeds when under AI proposal limit | unit |
| 3 | `POST /api/proposals` returns 403 when at max_proposals | unit |
| 4 | `POST /api/contracts` returns 403 when at max_contracts | unit |
| 5 | `POST /api/reports` returns 403 when at max_reports | unit |
| 6 | `POST /api/clients` returns 403 when at max_clients | unit |
| 7 | 403 response body includes `{ error: 'limit_reached', resource, current, max, upgrade_url }` | unit |
| 8 | Starter plan user can create more than free limit (e.g., 4th AI proposal succeeds) | unit |

**`__tests__/components/UpgradePrompt.test.tsx`** (NEW — 4 tests)

| # | Test Case | Type |
|---|-----------|------|
| 9 | Renders with correct resource name and usage counts | component |
| 10 | "View Plans" links to `/pricing` | component |
| 11 | Can be dismissed | component |
| 12 | Shows correct upgrade tier suggestion based on current plan | component |

### 6B Exit Criteria

- [ ] All 6 creation routes enforce tier limits
- [ ] Free tier user cannot exceed limits (3 AI proposals/mo, 10 total proposals, etc.)
- [ ] 403 response includes structured `limit_reached` payload
- [ ] UpgradePrompt renders inline (not modal) when limit hit
- [ ] Starter/Professional plans allow higher limits
- [ ] 12 new tests pass
- [ ] All existing tests still pass (regression)

---

## Sub-Phase 6C: Bug Fixes + E2E Verification

**Goal:** Fix remaining bugs, fix the failing test, document the Stripe deployment procedure, and run end-to-end verification.

### 6C-1: Fix Track PATCH 404 (BUG-012)

**File:** `app/api/track/[id]/route.ts`

**Current:** Supabase `.update().eq()` returns `{ count: 0, error: null }` when no rows match — the route returns `{ ok: true }` regardless.

**Fix:** Check the returned count or use `.select()` after update to verify a row was actually updated. Return 404 when 0 rows matched:

```typescript
const { data, error } = await supabase
  .from('page_views')
  .update({ duration_ms, scroll_depth })
  .eq('id', id)
  .select('id');

if (!data || data.length === 0) {
  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}
```

### 6C-2: Fix Failing Integration Test

**File:** `__tests__/integration/job-pipeline.test.ts`

**Issue:** `claim_next_job()` RPC test expects a specific job ID but gets `null`. Likely a DB state issue — previous test may not be cleaning up, or the RPC's `FOR UPDATE SKIP LOCKED` is locking rows from a concurrent test.

**Investigation:** Read the test, check for proper cleanup, ensure test isolation.

### 6C-3: Stripe E2E Test Document

**File:** `__tests__/smoke/stripe-e2e.test.ts` (NEW)

Documented end-to-end verification procedures that can be run manually against test mode or automated with Playwright later:

1. **Free → Paid upgrade flow:**
   - Log in as test account (free plan)
   - Navigate to `/pricing`
   - Click "Upgrade" on Starter plan
   - Complete Stripe Checkout with test card `4242 4242 4242 4242`
   - Verify redirect to `/settings/billing?success=true`
   - Verify org plan updated to `starter` in DB
   - Verify subscription record created
   - Verify invoice record created

2. **Paid → Cancel flow:**
   - Log in as subscribed user
   - Navigate to `/settings/billing`
   - Click "Manage Subscription" → Stripe Portal
   - Cancel subscription in portal
   - Verify webhook fires `customer.subscription.deleted`
   - Verify org plan reverted to `free`
   - Verify subscription status = `cancelled`

3. **Limit enforcement flow:**
   - Log in as free user
   - Generate 3 AI proposals (should succeed)
   - Attempt 4th AI proposal
   - Verify 403 `limit_reached` response
   - Verify UpgradePrompt shown

4. **Webhook reliability:**
   - Trigger each webhook event via Stripe CLI
   - Verify idempotency (re-send same event, verify no duplicate records)

### 6C-4: Stripe Deployment Checklist

**File:** `docs/STRIPE_DEPLOYMENT.md` (NEW)

Checklist for switching from test mode to production:

1. [ ] Activate Stripe account (verify business)
2. [ ] Create production products/prices (same names, production prices)
3. [ ] Create production webhook endpoint in Stripe Dashboard
4. [ ] Update Vercel env vars with production keys (`sk_live_...`, `whsec_...`, `price_...`)
5. [ ] Deploy to Vercel (auto-deploys from main)
6. [ ] Test with real card (small amount, refund immediately)
7. [ ] Verify webhook fires and updates DB
8. [ ] Monitor Stripe Dashboard for errors

### 6C Tests (8 tests across 3 files)

**`__tests__/unit/api/track.test.ts`** (MODIFY — 2 new tests)

| # | Test Case | Type |
|---|-----------|------|
| 1 | PATCH returns 404 for non-existent page view ID | unit |
| 2 | PATCH returns 200 and updates existing page view | unit |

**`__tests__/integration/job-pipeline.test.ts`** (FIX — 1 test)

| # | Test Case | Type |
|---|-----------|------|
| 3 | `claim_next_job()` claims oldest queued job first (fix existing failing test) | integration |

**`__tests__/smoke/stripe-e2e.test.ts`** (NEW — 5 documented procedures)

| # | Test Case | Type |
|---|-----------|------|
| 4 | Free user upgrades to Starter via Stripe Checkout | smoke/manual |
| 5 | Webhook: `checkout.session.completed` updates org plan | smoke/manual |
| 6 | Paid user cancels via Stripe Portal → downgraded to free | smoke/manual |
| 7 | Free user hits AI proposal limit → sees upgrade prompt | smoke/manual |
| 8 | Webhook idempotency: duplicate event does not create duplicate records | smoke/manual |

### 6C Exit Criteria

- [ ] BUG-012 fixed: track PATCH returns 404 for missing page views
- [ ] BUG-013 verified fixed (from 6A middleware change)
- [ ] `claim_next_job()` integration test passing
- [ ] Stripe E2E procedures documented and verified in test mode
- [ ] Deployment checklist written for test→production switch
- [ ] 8 new tests pass
- [ ] All existing tests pass (zero regressions)
- [ ] Full test suite: 0 failures

---

## Test Summary

| Sub-Phase | New Tests | New Test Files | Modified Test Files |
|-----------|-----------|----------------|---------------------|
| 6A | 10 | 1 | 2 |
| 6B | 12 | 1 | 1 |
| 6C | 8 | 1 | 2 |
| **Total** | **30** | **3** | **5** |

**Total test inventory after Phase 6:** 372 (existing, minus 1 failing) + 30 (new) + 1 (fixed) = **~402 tests**

---

## Files Summary

### Modified Files

| File | Sub-Phase | Customer-Facing? |
|------|-----------|------------------|
| `app/(public)/pricing/page.tsx` | 6A | Yes (CTA fix) |
| `middleware.ts` | 6A | Yes (BUG-013 fix) |
| `app/settings/billing/page.tsx` | 6A | Yes (success banner) |
| `app/api/generate-proposal/route.ts` | 6B | No (limit enforcement) |
| `app/api/generate-contract/route.ts` | 6B | No (limit enforcement) |
| `app/api/proposals/route.ts` | 6B | No (limit enforcement) |
| `app/api/contracts/route.ts` | 6B | No (limit enforcement) |
| `app/api/reports/route.ts` | 6B | No (limit enforcement) |
| `app/api/clients/route.ts` | 6B | No (limit enforcement) |
| `components/ProposalWizard.tsx` | 6B | Yes (upgrade prompt) |
| `app/api/track/[id]/route.ts` | 6C | No (BUG-012 fix) |

### New Files

| File | Sub-Phase | Customer-Facing? |
|------|-----------|------------------|
| `components/UpgradePrompt.tsx` | 6B | Yes (upgrade nudge) |
| `__tests__/components/PricingPage.test.tsx` | 6A | No |
| `__tests__/components/UpgradePrompt.test.tsx` | 6B | No |
| `__tests__/smoke/stripe-e2e.test.ts` | 6C | No |
| `docs/STRIPE_DEPLOYMENT.md` | 6C | No (ops doc) |

---

## Environment Variables Required

| Variable | Source | Local | Vercel |
|----------|--------|-------|--------|
| `STRIPE_SECRET_KEY` | Stripe Dashboard → API keys | `.env.local` | `vercel env add` |
| `STRIPE_WEBHOOK_SECRET` | Stripe CLI (local) / Dashboard (prod) | `.env.local` | `vercel env add` |
| `STRIPE_STARTER_PRICE_ID` | Stripe Dashboard → Product → Price ID | `.env.local` | `vercel env add` |
| `STRIPE_PRO_PRICE_ID` | Stripe Dashboard → Product → Price ID | `.env.local` | `vercel env add` |
| `NEXT_PUBLIC_APP_URL` | Already set | Verify | Verify |

---

## Out of Scope (Future Phases)

| Item | Why Out of Scope | Future Phase |
|------|-----------------|--------------|
| Usage-based billing (per-proposal pricing) | Current model is flat monthly subscription | Phase 7+ |
| Annual billing discounts | Start with monthly only, add annual later | Phase 7 |
| Proration on mid-cycle plan changes | Stripe handles this automatically in Customer Portal | N/A (free) |
| Free trial period | Start with freemium (free tier), not free trials | Phase 7 |
| Coupon/promo codes | Nice-to-have for marketing, not launch-critical | Phase 7 |
| Tax collection (Stripe Tax) | Requires business verification, can enable later | Phase 7 |
| Revenue analytics dashboard | Use Stripe Dashboard for now | Phase 7+ |
| Team member invite limits | `max_members` exists in tier-limits but invite flow not built | Phase 7 |
| Template limits | `max_templates` exists but templates are low priority | Phase 7 |
| Playwright E2E automation | Smoke tests documented as procedures; automate later | Phase 7 |

---

## Existing Code to Reuse

| What | Where | How |
|------|-------|-----|
| `checkLimit()` | `lib/check-limit.ts` | Already built, just import and call in routes |
| `getStripePriceId()` | `lib/stripe.ts` | Already built, needs env vars |
| `createOrGetStripeCustomer()` | `lib/stripe.ts` | Already built |
| Checkout session creation | `app/api/billing/checkout/route.ts` | Already built, working |
| Webhook handler (5 events) | `app/api/webhooks/stripe/route.ts` | Already built with idempotency |
| Customer Portal session | `app/api/billing/portal/route.ts` | Already built |
| Billing data API | `app/api/billing/route.ts` | Already built (plan, subscription, invoices, usage, limits) |
| Billing page UI | `app/settings/billing/page.tsx` | Already built (plan card, usage widget, invoices table) |
| Tier limits config | `lib/tier-limits.ts` | Already built (all 4 tiers) |
| Usage counting | `lib/usage.ts` | Already built (7 metrics) |
| UsageWidget component | `components/UsageWidget.tsx` | Already built for billing page |
| 22 billing tests | Various test files | Already passing |

---

## Execution Order

1. **Phase 6A**: Stripe Dashboard setup (manual) → env vars → Stripe CLI → fix pricing CTAs → fix middleware → test checkout flow
2. **Phase 6B**: Wire `checkLimit()` into 6 routes → UpgradePrompt component → wire into creation flows
3. **Phase 6C**: BUG-012 fix → failing test fix → E2E verification → deployment doc
4. Update `BUG_TRACKER.md` after each sub-phase
5. User signoff before commit/push (per process rules)

## Definition of Done

- [ ] All 30 new Phase 6 tests pass
- [ ] All existing tests pass (zero regressions, including the fixed `claim_next_job()` test)
- [ ] Stripe test mode checkout works end-to-end (test card → webhook → plan updated)
- [ ] Stripe test mode cancellation works end-to-end (portal → webhook → downgraded)
- [ ] Free tier limits enforced on all 6 creation routes
- [ ] UpgradePrompt shown when limits hit
- [ ] `/privacy` and `/terms` accessible without login
- [ ] BUG-012 fixed (track PATCH returns 404)
- [ ] BUG-013 fixed (privacy/terms middleware)
- [ ] `BUG_TRACKER.md` updated
- [ ] `MEMORY.md` updated with Phase 6 history
- [ ] `__tests__/TESTING_STRATEGY.md` updated with new test inventory
- [ ] `docs/STRIPE_DEPLOYMENT.md` written (test→production switch checklist)
- [ ] User signoff obtained

---

## Claude Code Execution Prompts

Each sub-phase can be kicked off with these prompts:

**Phase 6A:** "Implement Phase 6A from PHASE6_PRD.md: Fix pricing page CTAs for authenticated vs unauthenticated users (authenticated free → checkout, authenticated paid → portal, unauthenticated → signup). Fix middleware to allow /privacy and /terms without auth. Add success banner to billing page. Write 10 tests first (TDD). Files: app/(public)/pricing/page.tsx, middleware.ts, app/settings/billing/page.tsx."

**Phase 6B:** "Implement Phase 6B from PHASE6_PRD.md: Wire checkLimit() from lib/check-limit.ts into all 6 creation routes (generate-proposal, generate-contract, proposals POST, contracts POST, reports POST, clients POST). Create UpgradePrompt component. Wire upgrade prompt into ProposalWizard and creation flows. Write 12 tests first (TDD)."

**Phase 6C:** "Implement Phase 6C from PHASE6_PRD.md: Fix BUG-012 (track PATCH 404). Fix failing claim_next_job() integration test. Create Stripe E2E smoke test document. Write deployment checklist. Write 8 tests. Update BUG_TRACKER.md."
