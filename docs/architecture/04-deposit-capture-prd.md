# PRD 04 — Pay Step / Deposit Capture
**Product:** Boots Proposals · **Surface:** Buyer flow (post-signature)
**Assigned to:** Ralphy 🤖
**Estimated Size:** Large (2–3 days — Stripe integration)
**Priority:** Critical
**Branch:** `feature/deposit-capture`

---

## What & Why

Today, signing and paying are completely decoupled — buyer signs in the portal, then gets a Stripe invoice email later, then maybe pays. ~22% of signed proposals never collect the deposit. This PRD inserts a mandatory payment step between Sign and Done when the proposal has a deposit clause, capturing the deposit at the highest moment of buyer commitment: signature.

---

## Success Criteria

- [ ] Deposit step appears between Sign and Done for proposals with `depositAmount > 0`
- [ ] Three payment methods available (Card, ACH, Apple/Google Pay) based on admin settings
- [ ] Method-aware copy explains fees and timing per method
- [ ] Surcharge logic: if `passSurchargeTobuyer === true`, show surcharge line item before payment
- [ ] Receipt step shows: what was signed, what was paid, balance owed + when
- [ ] Buyer name pre-filled from signature step — no re-typing
- [ ] Layout is mobile-first (portrait, no horizontal scroll)
- [ ] Failed payment: show retry UI with option to switch method or "send invoice for later"
- [ ] Stripe Payment Intent created server-side with 3DS handled automatically
- [ ] $0 deposit: skip step entirely, go straight to Done
- [ ] Webhook from Stripe updates proposal stage to `deposit_complete`
- [ ] Multi-signer: deposit captured from primary signer only

---

## User Flow

### Happy path (Card)
1. Buyer completes signature on Sign step → clicks "Continue to deposit →"
2. Pay step renders with deposit amount, payment method selector (Card pre-selected)
3. Buyer name is pre-filled from signature data
4. Buyer enters card details (card number, MM/YY, CVC, ZIP)
5. Buyer clicks "Pay $[X] & start project"
6. Loading spinner — Stripe Payment Intent confirmed server-side
7. 3DS modal appears if required by card issuer → buyer completes
8. Done step renders: success message, "What happens next" stepper, download PDF + Open portal

### ACH path
1. Same as above, buyer selects "ACH (no fee)"
2. Copy changes: "ACH takes 3–5 business days to clear. Your project starts once funds arrive."
3. Plaid bank link flow OR routing/account number entry (depending on Stripe ACH method configured)
4. On confirm: proposal moves to `deposit_pending` (not `deposit_complete`) until Stripe webhook fires

### Failed payment
1. Stripe returns payment failure
2. Error message appears above card fields: "Payment declined. [card issuer reason if available.] Try a different card or pay by ACH."
3. "Send invoice for later" link appears → sends Stripe invoice email → proposal stays at `signed` stage

### $0 deposit
1. Sign step completes → `depositAmount === 0` check fires → skip Pay step entirely → render Done step

---

## Technical Requirements

### Frontend

**Route:** `src/app/sign/[proposalId]/page.tsx` — existing buyer sign route (or equivalent — check actual route path)
**Flow controller:** `src/components/buyer/SignPayFlow.tsx` — manages `step: 'sign' | 'pay' | 'done'` state

**Components to create:**
- `src/components/buyer/PayStep.tsx` — main deposit payment UI
- `src/components/buyer/PayMethodSelector.tsx` — Card / ACH / Apple+Google Pay tabs
- `src/components/buyer/CardForm.tsx` — Stripe Elements card input fields
- `src/components/buyer/AchForm.tsx` — ACH account entry (routing + account number OR Plaid)
- `src/components/buyer/DepositSummaryCard.tsx` — navy card showing deposit amount + breakdown
- `src/components/buyer/SurchargeLineItem.tsx` — conditional surcharge row before Pay button
- `src/components/buyer/PaymentFailedBanner.tsx` — error state with retry + invoice-later link
- `src/components/buyer/DoneStep.tsx` — success state with signed+paid confirmation
- `src/components/buyer/WhatHappensNext.tsx` — ordered timeline of post-signing steps

**Stripe integration:**
- Use `@stripe/stripe-js` + `@stripe/react-stripe-js` (confirm these are already installed — do NOT install without asking)
- `Elements` provider wraps `PayStep` — load with `loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)`
- Use `PaymentElement` for card capture — handles 3DS automatically
- Do NOT use custom card number / expiry / CVC inputs — use Stripe's `PaymentElement` which renders a single composable input

**Payment method selector:**
```typescript
type PaymentMethod = 'card' | 'ach' | 'wallet'

// Show wallet (Apple Pay / Google Pay) only if:
// - Browser supports it (Stripe PaymentRequest API check)
// - Admin has enabled it: proposalSettings.enableWalletPay === true
```

**Surcharge display:**
```typescript
// If proposal.passSurchargeToBuyer === true AND selected method === 'card':
const surchargeAmount = Math.round(depositAmount * 0.029 + 30) // 2.9% + $0.30
// Show as line item:
// "Processing fee (2.9% + $0.30): $[surchargeAmount / 100]"
// Total line:
// "Total charged today: $[depositAmount + surchargeAmount / 100]"
```

**Styling (mobile-first):**
```
Container: max-width 560px, margin 0 auto, padding 16px (mobile) / 24px (desktop)
Modal card: background #ffffff, border-radius 16px, overflow hidden

Deposit summary card:
  background: #182848
  color: #ffffff
  border-radius: 10px
  padding: 18px
  deposit label: font-size 10px, color #F7B844, letter-spacing 0.08em, font-weight 700
  amount: font-size 32px, font-weight 800, color #F7B844

Method selector tabs:
  Each tab: flex 1, padding 14px, border 1px solid #e5e7eb, border-radius 8px
  Active tab: border-color #F7B844, background rgba(247,184,68,0.08)
  Tab font-size: 13px, font-weight 600

Stripe PaymentElement: rendered inside bordered container
  border: 1px solid #e5e7eb, border-radius 8px, padding 12px

CTA button: background #F7B844, color #182848, font-weight 700, border-radius 9999px
  Mobile: full-width
  Desktop: right-aligned, auto width

Step progress bars (top right of modal):
  Each bar: 32px wide, 4px tall, border-radius 2px
  Step 1 done: background #F7B844
  Step 2 active: background #F7B844
  Step 2 future: background #e5e7eb

Done step background: linear-gradient(135deg, #182848 0%, #1a2942 100%)
Done checkmark circle: 80px, background #F7B844, color #182848, font-size 36px
  box-shadow: 0 0 0 8px rgba(247,184,68,0.2)
```

---

### Backend

**New API routes:**

#### `POST /api/payments/intent`
```typescript
// Creates Stripe Payment Intent server-side
// Called when buyer lands on Pay step

type CreatePaymentIntentBody = {
  proposalId: string
  paymentMethod: 'card' | 'ach' | 'wallet'
}

// Server-side steps:
// 1. Validate proposalId belongs to a signed proposal in seller's org
// 2. Look up proposal.depositAmount and proposal.passSurchargeToBuyer
// 3. Compute amount: depositAmount + (surcharge if passSurchargeToBuyer && method === 'card')
// 4. Create Stripe Customer if none exists for this buyer email
// 5. Create PaymentIntent with:
//    - amount (in cents)
//    - currency: 'usd'
//    - payment_method_types: ['card'] or ['us_bank_account'] or ['card','link']
//    - metadata: { proposalId, orgId, buyerEmail }
//    - automatic_payment_methods: { enabled: true } (handles 3DS)
// 6. Return clientSecret — NEVER return Stripe secret key to client

type CreatePaymentIntentResponse = {
  success: true
  data: {
    clientSecret: string
    depositAmount: number        // in cents
    surchargeAmount: number      // in cents (0 if not applicable)
    totalAmount: number          // in cents
    passSurchargeToBuyer: boolean
  }
}
```

#### `POST /api/payments/invoice-later`
```typescript
// Buyer chose to pay later — sends Stripe invoice email
type InvoiceLaterBody = {
  proposalId: string
  buyerEmail: string
}

// Server-side:
// 1. Create Stripe Invoice for depositAmount
// 2. Email invoice to buyerEmail
// 3. Do NOT change proposal stage — stays at 'signed'
// 4. Log event in proposal activity

// Response: { success: true }
```

#### `POST /api/webhooks/stripe`
```typescript
// Handles Stripe webhook events
// Must be at: /api/webhooks/stripe
// MUST verify Stripe signature using STRIPE_WEBHOOK_SECRET env var
// Process these events:

// payment_intent.succeeded:
//   → update proposals set stage = 'deposit_complete', deposited_at = now()
//   → create deposit record in deposits table
//   → log activity event

// payment_intent.payment_failed:
//   → log payment failure event
//   → do NOT change proposal stage

// payment_intent.requires_action:
//   → log that 3DS is required (handled client-side by Stripe SDK)
```

**Stripe webhook signature verification:**
```typescript
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-04-10' })

// In webhook route:
const sig = request.headers.get('stripe-signature')!
const body = await request.text()  // must be raw body, NOT parsed

let event: Stripe.Event
try {
  event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
} catch (err) {
  return Response.json({ error: 'Invalid signature' }, { status: 400 })
}
```

---

### Data Model

```typescript
// src/types/payments.ts

interface Deposit {
  id: string
  proposalId: string
  orgId: string
  amount: number              // in cents
  surchargeAmount: number     // in cents
  method: 'card' | 'ach' | 'wallet'
  stripePaymentIntentId: string
  stripeCustomerId: string
  status: 'pending' | 'succeeded' | 'failed' | 'refunded'
  capturedAt: string | null
  failureReason: string | null
  createdAt: string
}
```

```sql
-- Migration: add_deposits_table.sql
create table deposits (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references proposals(id),
  org_id uuid not null references orgs(id),
  amount integer not null,              -- in cents
  surcharge_amount integer not null default 0,
  method text not null check (method in ('card','ach','wallet')),
  stripe_payment_intent_id text not null unique,
  stripe_customer_id text,
  status text not null default 'pending'
    check (status in ('pending','succeeded','failed','refunded')),
  captured_at timestamptz,
  failure_reason text,
  created_at timestamptz not null default now()
);

create index on deposits(proposal_id);
create index on deposits(org_id);
create index on deposits(stripe_payment_intent_id);

alter table deposits enable row level security;

-- Sellers can read their own org's deposits
create policy "org members can read deposits"
  on deposits for select
  using (org_id = active_org_id());

-- Only service role can insert/update deposits (via webhook)
-- No INSERT/UPDATE policies for authenticated users
```

Required additions to `proposals` table:
```sql
-- Add to proposals table if not present:
alter table proposals
  add column if not exists deposit_amount integer not null default 0,  -- in cents
  add column if not exists pass_surcharge_to_buyer boolean not null default false,
  add column if not exists deposited_at timestamptz,
  add column if not exists enable_wallet_pay boolean not null default false;
```

**Environment variables required:**
```
STRIPE_SECRET_KEY=sk_live_...            # server-side only, never expose
STRIPE_PUBLISHABLE_KEY=pk_live_...       # OK to expose as NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
STRIPE_WEBHOOK_SECRET=whsec_...         # server-side only
```

---

## Edge Cases & Error Handling

| Scenario | Behavior |
|---|---|
| `depositAmount === 0` | Skip Pay step, jump directly to Done step |
| Multi-signer proposal | Deposit captured from primary signer only; secondary signers see Done step without Pay step |
| Card declined | Show: "Payment declined. [reason if available.] Try a different card or switch to ACH." |
| 3DS required | Stripe SDK handles natively — modal appears automatically, no custom code needed |
| Buyer requests changes after sign but before pay | Block payment UI, show: "Payment is on hold — [Seller name] has flagged a change. You'll receive an updated link." Route back to seller |
| ACH initiated | Proposal moves to `deposit_pending` — show buyer: "ACH payment initiated. Your project starts once it clears (3–5 business days)." |
| Stripe API down | Show: "Payment processing is temporarily unavailable. [Send invoice instead] or try again in a few minutes." |
| `STRIPE_WEBHOOK_SECRET` mismatch | Return 400, log to Sentry — do not process event |
| Duplicate webhook event | Check if `deposits` row already exists for `stripe_payment_intent_id` — skip silently if so |
| Browser doesn't support Apple/Google Pay | Hide wallet option from method selector |

---

## Files to Modify / Create

**Create:**
- `src/components/buyer/PayStep.tsx`
- `src/components/buyer/PayMethodSelector.tsx`
- `src/components/buyer/CardForm.tsx`
- `src/components/buyer/AchForm.tsx`
- `src/components/buyer/DepositSummaryCard.tsx`
- `src/components/buyer/SurchargeLineItem.tsx`
- `src/components/buyer/PaymentFailedBanner.tsx`
- `src/components/buyer/DoneStep.tsx`
- `src/components/buyer/WhatHappensNext.tsx`
- `src/app/api/payments/intent/route.ts`
- `src/app/api/payments/invoice-later/route.ts`
- `src/app/api/webhooks/stripe/route.ts`
- `src/types/payments.ts`
- `supabase/migrations/[timestamp]_add_deposits_table.sql`

**Modify:**
- `src/components/buyer/SignPayFlow.tsx` (or equivalent) — add `pay` step between `sign` and `done`
- `src/app/sign/[proposalId]/page.tsx` — integrate PayStep into flow

---

## Design Specs

```
Mobile-first breakpoints:
  Base styles target: 375px (iPhone SE)
  No horizontal scroll in portrait mode — all widths use max-width or 100%
  Desktop enhancement at: min-width 640px

Step indicator (top right):
  2 bars for 2-step flow
  Bar size: 32x4px, gap 4px

Deposit amount typography:
  "DEPOSIT TODAY" label: 10px, color #F7B844, font-weight 700, letter-spacing 0.08em
  Amount: 32px, font-weight 800, color #F7B844

Stripe PaymentElement appearance config:
  theme: 'stripe'  -- or match brand if Stripe Appearance API used
  variables:
    colorPrimary: '#F7B844'
    colorBackground: '#ffffff'
    colorText: '#182848'
    borderRadius: '8px'

Security lock icon + "Encrypted via Stripe" copy:
  font-size: 11px, color #9ca3af
  lock icon: 11px, same color

Done step:
  Confirmation circle: 80px, gold (#F7B844) background, navy checkmark
  Headline: 38px, font-weight 800, color #ffffff
  "SIGNED · PAID · KICKING OFF" eyebrow: gold, 11px, letter-spacing 0.08em
  "What happens next" card: background rgba(255,255,255,0.06), border rgba(255,255,255,0.12)
  Timeline item: gold timestamp label (min-width 100px) + white description text
```

---

## Dependencies

Confirm existing before assuming installed:
- `@stripe/stripe-js` — confirm in `package.json`
- `@stripe/react-stripe-js` — confirm in `package.json`
- `stripe` (server SDK) — confirm in `package.json`

If any are missing, flag to Damara before installing. Do NOT install without explicit approval.

---

## Security Checklist

- [ ] `STRIPE_SECRET_KEY` — server-side only, never in `NEXT_PUBLIC_*`
- [ ] Payment Intent created server-side — client only receives `clientSecret`
- [ ] Webhook signature verified with `stripe.webhooks.constructEvent` on raw body
- [ ] `proposalId` ownership validated before creating Payment Intent (RLS + org check)
- [ ] Deposits table: no INSERT policy for authenticated users — only service role via webhook
- [ ] No card details ever touch Boots servers — all handled by Stripe Elements
- [ ] `STRIPE_WEBHOOK_SECRET` rotated separately from `STRIPE_SECRET_KEY`
- [ ] Sentry error logging on webhook processing failures — no silent failures

---

## Testing Checklist

- [ ] `depositAmount === 0` → Pay step skipped, Done step renders
- [ ] Pay step renders with deposit amount in navy card
- [ ] Card method selected by default
- [ ] ACH method shows different copy about timing
- [ ] Wallet pay hidden if browser doesn't support it
- [ ] `passSurchargeToBuyer === true` → surcharge line item appears before Pay button
- [ ] Surcharge amount is correct (2.9% + $0.30)
- [ ] Stripe PaymentElement renders inside card form
- [ ] Clicking Pay triggers Payment Intent confirmation
- [ ] 3DS modal appears and completes successfully (use Stripe test card: 4000 0000 0000 3220)
- [ ] Successful payment → Done step renders
- [ ] Payment declined → error banner appears with retry + invoice-later option
- [ ] "Send invoice for later" sends Stripe invoice and shows confirmation
- [ ] Stripe webhook `payment_intent.succeeded` → proposal stage updates to `deposit_complete`
- [ ] Webhook with invalid signature returns 400
- [ ] Duplicate webhook event is idempotent
- [ ] Mobile portrait: no horizontal scroll on 375px viewport
- [ ] Buyer name pre-filled on Pay step from Sign step data

---

## Out of Scope

- Crypto payments
- International cards requiring currency conversion
- Recurring billing setup at sign (future — happens on kickoff)
- Buyer portal accounts
- Refund flow (manual via Stripe dashboard for now)
- Partial payment / payment plan
