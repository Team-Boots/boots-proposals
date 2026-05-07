# Handoff — PR B-prime (Stripe Connect onboarding) shipped, next is PR D (Deposit Capture)

**Date:** 2026-05-07
**Branch:** `feat/stripe-connect-onboarding`
**Author:** Claude (handoff bundled into same commit as implementation, per `feedback_handoff_no_separate_ci.md`)
**Redesign track:** `docs/architecture/ui-redesign.md` + `docs/architecture/proposal-to-signature-revenue-workflow-prd.md`.

## Where we are

- PR 1–5 (lifecycle stepper → RFP matrix), Data PR A (RFP requirements + buyer sign), and PR B (Pricing & Payments settings page) all merged: #293 / #294 / #296 / #298 / #299 / #300 / #301 / #302.
- **PR B-prime (this PR) — Stripe Connect onboarding + live KPIs.** Config layer from PR B is now wired to a real connected-account flow. **No money moves yet** — destination charges land in PR D.
- PR C — Client Decision Page (per `docs/architecture/review-design-client-decision-screen.png`).
- **PR D ← NEXT** — Deposit capture per `docs/architecture/04-deposit-capture-prd.md`. Uses `stripe_account_id` from this PR.
- PR E — Onboarding handoff per `docs/architecture/05-onboarding-handoff-prd.md`.
- PR F — Matrix CTAs (Submit Response / Export CSV / ⋯). Regenerate stays open.
- PR G — Admin onboarding setup checklist.

## What just shipped this PR (B-prime)

### Migration `20260511000000_add_org_stripe_connect.sql`

Two additive nullable columns on `public.organizations`:

- `stripe_account_id text UNIQUE` — the org's Stripe Connect account (`acct_*`). Distinct from `stripe_customer_id` (org-as-Boots-subscriber). UNIQUE on a nullable column allows multiple NULLs in Postgres.
- `stripe_account_status text` — lifecycle: `pending` | `restricted` | `enabled` | `disabled`. Mirrors Stripe-defined values; deliberately unconstrained (no CHECK) so a future Stripe-side status addition doesn't break webhook ingestion.

Schema playbook co-edited in same PR (CLAUDE.md mandate). Both columns also added to `lib/database.types.ts` Row/Insert/Update.

### Architectural decision: Accounts v2 + controller properties (NOT Standard/Express/Custom)

The Stripe skill at `.claude/skills/stripe-best-practices/references/connect.md:14` is unambiguous: legacy `type: 'standard'/'express'/'custom'` is deprecated for new platforms. Damara's controller property choices, expressed in the v2 API as:

| Damara's intent | v2 API field | Reason |
|---|---|---|
| `dashboard.type='full'` | `dashboard: 'full'` | Sellers get their own Stripe dashboard for payouts, disputes, refunds, tax docs. Damara picked this over `'none'` after seeing Stripe's platform-config dialog defaults; rationale: matches the original mockup's "View dashboard" link, defers Embedded Components work, Stripe handles ops complexity. |
| `losses.payments='stripe'` | `defaults.responsibilities.losses_collector: 'stripe'` | Stripe takes fraud/chargeback risk. Lowest Boots liability. |
| `fees.payer='account'` | `defaults.responsibilities.fees_collector: 'stripe'` | Stripe debits the connected account for processing fees (NOTE: legacy `'account'` payer ↔ v2 `'stripe'` collector — same behavior, opposite-sounding word). |
| `requirement_collection='stripe'` | *not settable* — auto-derived | `losses_collector='stripe'` + `dashboard='full'` → Stripe runs KYC automatically. |

Verified the v2 API request shape against the Stripe docs at `docs.stripe.com/api/v2/core/accounts/create.md` before writing the route — the skill table at `connect.md:22-25` is a *conceptual* mapping, not the literal API field names.

### Code

- **`app/api/settings/stripe/connect/route.ts` (new)** — POST. `requireRole('owner','admin')`. On first call: `stripe.v2.core.accounts.create({...})` with the controller properties above + `card_payments` capability requested + `metadata.org_id` for webhook fallback. Persists `stripe_account_id` immediately via `supabaseAdmin`. On every call (first or repeat): creates a fresh `stripe.accountLinks.create({ type: 'account_onboarding' })` and returns its `url`. Audit log entry on first creation.
- **`app/api/settings/stripe/return/route.ts` (new)** — GET. Handles both Stripe redirect targets via `?type=return|refresh`. `type=return`: re-fetches the account via v1 `accounts.retrieve()` (same ID space as v2; v1 shape matches the webhook handler so one helper covers both code paths), derives status, persists, redirects to `/settings/payments?stripe={connected|incomplete}`. `type=refresh`: mints a new Account Link and redirects back to Stripe.
- **`app/api/settings/stripe/kpis/route.ts` (new)** — GET. Server-side fetches the connected account's `balance.retrieve()` + month-to-date `charges.list()` (both scoped via `{ stripeAccount }` request option). Returns Volume MTD, pending payout, Stripe fees MTD, currency. No caching layer in this PR — Stripe rate limits are generous and traffic is low; revisit if it becomes a problem.
- **`app/api/webhooks/stripe/route.ts` (extended)** — added `case 'account.updated'`. Routes by `event.account` field (single endpoint covers both platform AND Connect events; no separate Connect webhook). Looks up org by `stripe_account_id`, falls back to `metadata.org_id` if our DB write failed in the Connect route (defense in depth). App-level idempotency: only writes if status actually changed. Audit log on every event.
- **`lib/stripe.ts` (extended)** — added `deriveStripeAccountStatus()` helper with a structural type that accepts either v1 `Stripe.Account` or v2 `Stripe.V2.Core.Account` (relevant fields: `charges_enabled`, `payouts_enabled`, `requirements.{disabled_reason, currently_due}`).
- **`app/api/org/route.ts` (extended)** — GET select extended to include `stripe_account_id` + `stripe_account_status`. PATCH allowlist NOT extended — those fields are server-only (Connect routes + webhook write via supabaseAdmin).
- **`app/settings/payments/page.tsx` (rewired)** — placeholder section replaced with a wired `StripeConnectionCard` component. Status pill (Not connected / Onboarding / Action needed / Connected / Disabled), button label adapts to state ("Connect Stripe" / "Continue onboarding" / "Reconnect Stripe" / "Manage Stripe"), KPI cells render live values when status is `enabled`. URL-param toast feedback on return (success / incomplete / error with reason).
- **`docs/architecture/stripe-connect-platform-setup-runbook.md` (new)** — operational runbook for Damara: enable Connect in dashboard, configure branding, add Connect events to existing webhook endpoint, capability config, surcharge legal note, troubleshooting table, rollback steps.

### Decisions baked into PR B-prime (don't re-litigate)

- **Single webhook endpoint, no separate Connect webhook.** Existing `/api/webhooks/stripe` handles platform AND Connect events, routed on `event.account`. One signing secret, one dedup table, one audit surface. Damara's runbook step 4 walks the dashboard config to enable Connect events on the existing endpoint.
- **Account Links (Stripe-hosted onboarding) for the *one-time* KYC.** Sellers get redirected to Stripe-hosted KYC during onboarding. Post-onboarding, with `dashboard='full'` they log into `dashboard.stripe.com` directly to manage payouts, disputes, refunds, and tax docs. The "Manage Stripe" button on the settings page opens that dashboard in a new tab when status is `enabled`.
- **v1 `accounts.retrieve()` in the return route, not v2.** v2 Account has a fundamentally different shape (no `charges_enabled`, no `requirements.currently_due`; uses `configuration.merchant.capabilities.card_payments.status` instead). Using v1 retrieve keeps both the return route and the webhook handler on the same v1 shape and lets one helper cover both. v1 retrieve works on v2-created accounts because they share the `acct_*` ID space.
- **`fees_collector: 'stripe'` (not `'application'`).** Stripe debits the connected account directly for processing fees. Boots doesn't front the fees and doesn't take a working-capital risk on slow/disputed payouts. The "pass surcharge to buyer" toggle from PR B is *separate* — it controls a buyer-visible line item, not who pays Stripe.
- **No `stripe_account_type` column.** The "future-proofing" suggestion to store `'v2'` as a string was rejected — it's a redundant denormalization since Stripe doesn't expose an account-side API version, and storing `'v2'` risks future-you treating it as Stripe-defined when it's just our label. The invariant ("all new connected accounts are v2") is enforced at code level in `app/api/settings/stripe/connect/route.ts`.
- **No API version bump.** `lib/stripe.ts:16` stays pinned to `'2026-01-28.clover'`. The `'2026-03-25.dahlia'` bump is its own PR (per `feedback_dep_bump_regressions.md`) since it can change webhook event shapes for the existing billing flow.
- **No RAK (Restricted API Key) yet.** PR B-prime ships with the existing `STRIPE_SECRET_KEY`. Hardening to a Connect-scoped RAK is a follow-up PR — debugging OAuth + webhooks is hard enough without also wondering if the key is missing a permission.

### Out-of-scope items NOT touched in PR B-prime

- Stripe Embedded Components (`@stripe/connect-js`, `@stripe/react-connect-js`) for in-app management UI → not planned. Damara chose `dashboard='full'`, so sellers manage at `dashboard.stripe.com` directly. Revisit only if a future product decision flips back to in-app management.
- Real PaymentIntent + destination charge for buyer deposit → **PR D** per `04-deposit-capture-prd.md`.
- `payment_intent.succeeded` webhook handler with `transfer_data` reconciliation → PR D.
- KPI server-side caching (60s) → defer until traffic warrants.
- RAK hardening → follow-up.
- API version bump to dahlia → its own PR.

## What's next — PR D (Deposit Capture)

**Branch:** `feat/deposit-capture` (off fresh `main` after PR B-prime merges).
**PRD:** `docs/architecture/04-deposit-capture-prd.md`.
**Mockup:** `docs/architecture/review-pay-step-deposit-capture.png`.

### Schema (apply-migration-before-qa)

```sql
-- Deposits table tracks each buyer-side deposit attempt for a proposal.
create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  stripe_payment_intent_id text unique,
  amount_cents integer not null,
  currency text not null default 'usd',
  status text not null default 'pending',  -- pending | succeeded | failed | cancelled
  application_fee_cents integer,            -- Boots' platform fee
  buyer_email text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- RLS: scoped via org_id like proposals/contracts.

-- Quick column on proposals to mark deposit-paid state for the buyer flow.
alter table public.proposals
  add column deposit_paid_at timestamptz,
  add column stripe_payment_intent_id text;
```

### Code shape (preview only — implement in PR D)

- `app/api/public/proposals/[slug]/pay-deposit/route.ts` — POST. Public route (no auth). Reads proposal + org, validates status (signed, deposit not yet paid, org has `stripe_account_status='enabled'`), creates a PaymentIntent with `transfer_data.destination = org.stripe_account_id` and `application_fee_amount` per Boots' platform fee policy. Returns `{ clientSecret }` for the Payment Element.
- `app/api/webhooks/stripe/route.ts` — extend with `case 'payment_intent.succeeded'` and `case 'payment_intent.payment_failed'`. Update `deposits.status`, set `proposals.deposit_paid_at`, write audit log.
- `components/buyer/PayBlock.tsx` (rewires PR 4's stub) — Stripe Payment Element with `clientSecret` from the POST above. Handles 3DS challenges, error recovery.
- Revenue-share config (Boots' platform fee per org or per plan) — open question for Damara: flat % or tiered by plan? Likely a new column on `organizations` or a `platform_fee_bps` field.

### Open questions for Damara before PR D

- **Platform fee model.** Flat 1.5% (covers Boots' own Stripe fees + margin)? Tiered by plan (Starter pays more, Pro pays less)? Per-org override? This is a pricing/business decision, not engineering.
- **Refund handling UX.** If a buyer disputes the deposit, who handles it — Stripe (since `losses_collector='stripe'`)? Or do we need a Boots-side refund flow?
- **Idempotency key for repeated PaymentIntent attempts.** If a buyer abandons the Pay step and comes back, we should reuse the existing PaymentIntent (or cancel + create new). Need to decide which.

## Standing rules respected

- `feedback_apply_migration_before_qa.md` — migration SQL surfaced and applied by Damara BEFORE I wrote any code that read the new columns. Confirmed "sql success" mid-session.
- `feedback_handoff_no_separate_ci.md` — this handoff bundled into the same commit as the implementation.
- `feedback_test_before_pr.md` — agent ran `npm run lint && npm run typecheck && npm test && npm run build` before commit (all four green, 988 tests passing). PR not opened until Damara walks the dev server.
- `feedback_dep_bump_regressions.md` — Stripe API version pin unchanged; dahlia bump deferred to its own PR.
- `feedback_cost_aware_bundling.md` — config layer (PR B) and onboarding layer (PR B-prime) deliberately split. Each is its own review surface with its own blast radius.
- CLAUDE.md "schema source of truth" — playbook co-edit landed in same PR.
- CLAUDE.md "Always check for existing patterns" — Stripe webhook extension follows the existing `switch (event.type)` pattern; `/api/org` GET extended (not duplicated); types updated via targeted edits (not wholesale regen).
- `feedback_exercise_expertise.md` — pushed back on three pieces of bad advice (`stripe_account_type` column, `requirement_collection: 'stripe_managed'` value, API version bump bundling) without ratifying.
- `feedback_verify_no_waste.md` — verified Stripe SDK exposes `v2.core.accounts` typing (`grep node_modules/stripe/types/index.d.ts:494`), verified the v2 API request shape against the docs (`docs.stripe.com/api/v2/core/accounts/create.md`), verified the column landed in Supabase before writing code that reads it.

## Carry-forwards from PR B-prime to flag in PR D / future

- **`is_rfp` editor toggle still missing.** Carry-forward from PR B. PR D's editor work might be a good moment.
- **Schema playbook drift on the existing four columns** (`public_links_enabled`, `signing_enabled`, `require_signing_email_verification`, `rfp_requires_human_approval` — present in `lib/database.types.ts` but not the playbook). PR B flagged this; PR B-prime did NOT fix. Fold into PR D's playbook co-edit or do a docs-only cleanup.
- **Settings → Activity surface** for `stripe.connect.account_*` audit log entries. Damara may want this eventually.
- **Embedded Components are NOT planned.** Damara picked `dashboard='full'` so sellers go to `dashboard.stripe.com` directly. The original `'none'` plan from earlier in the session was reversed after seeing Stripe's platform dialog defaults — kept here as a record for anyone wondering why the handoff text earlier in the chain talked about Embedded Components.
- **Stripe Connect platform setup runbook lives at `docs/architecture/stripe-connect-platform-setup-runbook.md`** because `docs/runbooks/` is gitignored. Future runbooks should also land in `docs/architecture/` until the gitignore policy changes.
- **Seller troubleshooting UX is missing.** Damara walked the production KYC herself during PR B-prime QA on 2026-05-07 and called it "brutal." Stripe's hosted onboarding surfaces verification errors in language that confuses non-technical sellers (e.g., "tax_id_verification_failed.identity_mismatch"). Real sellers hitting that wall will need either an in-app help panel that decodes Stripe error codes into plain-English next-steps, or a contextual "Talk to support" path on the settings page. Out of scope for PR B-prime; folder for a future onboarding-polish PR (likely after PR E or alongside Embedded Components if that ever comes back).
