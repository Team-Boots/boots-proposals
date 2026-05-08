# Handoff — PR D (Deposit Capture) shipped, next is PR E (Onboarding Handoff)

**Date:** 2026-05-07
**Branch:** `feat/deposit-capture`
**Author:** Claude (handoff bundled into same commit as implementation, per `feedback_handoff_no_separate_ci.md`)
**Redesign track:** `docs/architecture/ui-redesign.md` + `docs/architecture/proposal-to-signature-revenue-workflow-prd.md`

## Where we are

- PR 1–5 (lifecycle stepper → RFP matrix), Data PR A (RFP requirements + buyer sign), PR B (Pricing & Payments settings), and PR B-prime (Stripe Connect onboarding) all merged: #293 / #294 / #296 / #298 / #299 / #300 / #301 / #302 / #303.
- **PR D (this PR) — Deposit capture via Stripe Connect destination charges.** Buyer-side `/p/[slug]` Pay step is now real: PaymentElement, destination charge, idempotent retry, ACH support. Money moves end-to-end.
- **PR E ← NEXT** — Onboarding handoff per `docs/architecture/05-onboarding-handoff-prd.md`. The "We're on, Greg. Welcome to Boots." closed-won screen from `docs/architecture/review-pay-step-deposit-capture.png`. Replaces the minimal Done step in `components/buyer/SignBlock.tsx:213-261`.
- PR F — Matrix CTAs (Submit Response / Export CSV / ⋯). Regenerate stays open.
- PR G — Admin onboarding setup checklist.

## What just shipped this PR (D)

### Migration `20260512000000_add_deposit_capture.sql`

Three changes in one migration:

- **New `public.deposits` table.** One row per proposal (`unique (proposal_id)` enforces it), tracks each Stripe PaymentIntent attempt. Columns include `stripe_payment_intent_id` (UNIQUE), `amount_cents` (CHECK ≥ 50, Stripe's USD minimum), `status` (unconstrained text mirroring Stripe's PI lifecycle: `pending`/`processing`/`succeeded`/`failed`/`cancelled`), `payment_method`, `application_fee_cents` (reserved for future platform fee), `buyer_email`, `paid_at`, `failure_code`/`failure_message`. RLS allows org members to read; INSERT/UPDATE/DELETE policies intentionally absent — only service role writes (pay-deposit route + webhook).
- **Four new columns on `public.proposals`:** `total_amount_cents` (publish-time frozen, parsed defensively from `pricing.total_amount` once), `deposit_amount_cents` (computed at publish from org's `deposit_policy_type` + percent/fixed), `deposit_paid_at` (set by webhook), `stripe_payment_intent_id` (latest PI for the proposal — canonical row lives in `deposits`).
- **Two backfill UPDATEs** for existing published proposals (Parts C + D of the migration). 34 proposals were live when PR D shipped; both columns populated for them in one pass. The conservative regex on `pricing.total_amount` leaves NULL on malformed strings (publish path now rejects publish if parse fails — better to surface to seller than ship a buyer-facing P0).

Schema playbook co-edited in same PR (CLAUDE.md mandate): new section for `deposits` table, four new columns documented on `proposals`.

### Stripe Connect capability addition

`/api/settings/stripe/connect/route.ts` now requests THREE capabilities at v2 account creation:

| Capability | Path | What it does |
|---|---|---|
| `card_payments` | `configuration.merchant.capabilities.card_payments` | Connected account can COLLECT card payments from buyers (already in B-prime) |
| `ach_debit_payments` | `configuration.merchant.capabilities.ach_debit_payments` | Connected account can COLLECT ACH from buyers |
| `stripe_transfers` | `configuration.recipient.capabilities.stripe_balance.stripe_transfers` | Connected account can RECEIVE platform-to-account transfers (REQUIRED for destination charges; without it Stripe returns `insufficient_capabilities_for_transfer`) |

The `recipient.stripe_balance.stripe_transfers` capability is the critical one for PR D's flow — it's separate from merchant capabilities (which control buyer-facing collection methods) and gates the platform's ability to push funds to the connected account at all. Caught during QA when destination charges failed against the existing pilot account; runbook updated with backfill steps for accounts created before this PR.

### Code

- **`app/api/public/proposals/[slug]/pay-deposit/route.ts` (new)** — POST. Public (no auth). JSON body: `{ buyer_email }`. Mirrors the sign route's pattern (`clientIp` helper, `RATE_LIMITS.proposalSign` shape, `actorScope: 'public'` audit log, `supabaseAdmin()` for unauthenticated DB access). Fail-closed gate runs in user-severity order: must-sign-first (412) → already-paid (409) → seller-not-configured (503 × 2) → bad-amount (400 × 2). Returns `{ clientSecret, depositCents, currency: 'usd' }`. The publishable key is intentionally NOT echoed back — `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is exposed to the client bundle by Next.js automatically; round-tripping it would be redundant and would mask missing-env-var errors.
- **`lib/stripe.ts` (extended)** — added `deriveDepositCents(org, totalCents)` (publish-path: percentage / fixed / milestone-or-none → 0) and `createOrResumeDepositIntent({ proposal, org, buyerEmail })`. The latter encapsulates the idempotency strategy: DB-keyed lookup primary (`deposits.proposal_id` UNIQUE), `idempotencyKey: deposit_${proposal.id}` on the Stripe call as belt-and-suspenders. Branch on PI status: `succeeded` → 409, in-flight (`requires_payment_method`/`confirmation`/`action`/`processing`) → return existing clientSecret, terminal failure → create fresh PI and UPDATE the row in place. The PaymentIntent shape uses `automatic_payment_methods: { enabled: true }` (Stripe surfaces every method the connected account has), `transfer_data.destination` + `on_behalf_of` (both — they're complementary, not alternatives), `statement_descriptor_suffix: 'BOOTS DEPOSIT'`, `receipt_email`. `application_fee_amount` is OMITTED (not 0) — Boots takes margin via subscription, not transaction fees, and setting 0 clutters reconciliation.
- **`app/api/webhooks/stripe/route.ts` (extended)** — three new switch cases. `payment_intent.succeeded` updates `deposits.status='succeeded'`, sets `paid_at`, captures `payment_method` from `pi.payment_method.type`, and ALSO updates `proposals.deposit_paid_at` + `stripe_payment_intent_id`. `payment_intent.processing` is the ACH 3-5 day window — updates `deposits.status='processing'` ONLY, deliberately not touching `proposals.deposit_paid_at` until `succeeded` fires. `payment_intent.payment_failed` captures `failure_code` + `failure_message` from `pi.last_payment_error`. Routing for all three is via `metadata.proposal_id` (NOT `event.account` — destination-charge PIs live on the platform, so `event.account` is undefined for them). Existing `stripe_webhook_events` dedup table covers double-delivery before the switch runs.
- **`app/api/proposals/[id]/publish/route.ts` (extended)** — reads `pricing` from the proposal and `deposit_policy_type`/`deposit_default_percent`/`deposit_default_fixed_cents` from the org. Defensively parses the formatted `pricing.total_amount` string into `total_amount_cents` (the only place this happens at runtime — once, at publish). Computes `deposit_amount_cents` via `deriveDepositCents`. Rejects publish with 400 if the format is malformed. Both columns become canonical sources for the buyer flow.
- **`components/buyer/PayBlock.tsx` (new)** — extracted from the inline pay-step block at `SignBlock.tsx:160-210`. `loadStripe(NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)` is hoisted to module scope (Stripe React's recommended pattern). Three render branches: (1) "payments unavailable" if env var missing (fail-loud, points buyer at "I'll pay later"); (2) email gate showing the deposit amount upfront; (3) Elements provider with PaymentElement using Stripe's Appearance API in Boots gold/navy. `confirmPayment` uses `redirect: 'if_required'` — keeps card 3DS inline (Stripe modal), only redirects for payment methods that genuinely need it. ACH `processing` state surfaces a "your project starts once funds arrive" copy that respects the 3-5 day window.
- **`components/buyer/SignBlock.tsx` (rewired)** — inline pay block replaced with `<PayBlock />`. State machine extended: initial step is now derived from `(initialSignedAt, initialDepositPaidAt, depositCents)` so a buyer who already paid lands on Done, a buyer with no deposit configured (`depositCents <= 0`) skips Pay entirely, and the sign-success transition picks the right next step.
- **`app/p/[slug]/page.tsx` (extended)** — passes `depositCents`, `initialSignedAt`, `initialDepositPaidAt` through to SignBlock. The `totalAmount` formatted-string prop is gone (PayBlock displays the cents-typed deposit instead).
- **`lib/database.types.ts` (extended)** — `deposits` table block inserted alphabetically; four new columns added to proposals Row/Insert/Update; `claim_next_brain_proposal` Returns shape updated (it returns a proposal row, must match).
- **`docs/architecture/stripe-connect-platform-setup-runbook.md` (extended)** — capability section rewritten to explain merchant vs recipient roots, with backfill paths (dashboard + API) for accounts created before PR D.
- **`package.json` (added)** — `@stripe/stripe-js@5.5.0` and `@stripe/react-stripe-js@3.1.1`, both exact-pinned per CLAUDE.md.
- **`.env.example` (extended)** — `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` documented (must be set in Vercel for prod).

### Decisions baked into PR D (don't re-litigate)

- **DB-keyed idempotency primary, Stripe idempotency key secondary.** The DB row covers multi-day buyer abandonment (Stripe's idempotency key window is 24h). The Stripe key collapses concurrent double-clicks within that window. Both layers needed for the "ACH `processing` for 3-5 days" worst case. Plan-agent stress-test confirmed.
- **`on_behalf_of` IS set alongside `transfer_data.destination`.** They're complementary, not alternatives. `on_behalf_of` makes the connected account the merchant of record (regulatory/tax/chargeback routing). For US-only first ship with `losses_collector='stripe'`, omitting it works; setting it is the more-correct shape.
- **`application_fee_amount` is OMITTED, not set to 0.** Boots takes margin via subscription, not transaction fees, in PR D. Setting `0` creates an empty `application_fee` object on the charge that clutters reconciliation. Future PR adds a fee policy.
- **Deposit amount frozen at publish, not derived at pay time.** `total_amount_cents` and `deposit_amount_cents` are written to `proposals` by the publish route. The Pay route reads them directly — never re-parses the formatted `pricing.total_amount` string at runtime. Frozen-at-publish also means a seller changing their default deposit % later doesn't change what already-published proposals charge buyers.
- **No `application_fee_amount` UI.** Same rationale as above. Platform fee policy is a future PR; today's omission keeps the deposit capture flow plain.
- **Refund flow is via Stripe dashboard, not the Boots app.** `losses_collector='stripe'` (PR B-prime decision) means Stripe handles disputes; `dashboard='full'` means sellers manage refunds at `dashboard.stripe.com` directly. No in-app refund UI in PR D. The webhook can be extended with `charge.refunded` if reconciliation needs grow.
- **PaymentElement with `automatic_payment_methods: { enabled: true }`.** Stripe surfaces whatever methods the connected account has enabled (Card, ACH, Affirm, Klarna, Link, Cash App in test mode for the pilot). No hardcoded `payment_method_types`. Custom Card / ACH tabs from the design mockup are deferred — Stripe's native tabs styled via the Appearance API ship the same UX with less code.
- **`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is read by the client directly, not echoed from the server.** Next.js exposes `NEXT_PUBLIC_*` env vars to the browser bundle automatically. Server-side echo would mask missing-env-var errors. Module-scope `loadStripe()` is the canonical Stripe React pattern.
- **Email is captured BEFORE the PI is created (the email gate).** Stripe's `receipt_email` on the PI is sticky — set once at create. Capturing email at the gate means the PI gets the right receipt address immediately. Could be moved into PaymentElement's billing details in a future polish PR (would skip the gate); not worth the receipt-routing complexity now.
- **`unique (proposal_id)` on `deposits`.** One active deposit row per proposal; the retry path UPDATEs in place. The old PI is left in its terminal state on Stripe (can't accidentally settle).
- **Webhook routes by `metadata.proposal_id`, not `event.account`.** For destination charges, `event.account` is undefined because the PI lives on the platform side. The metadata we set at creation is the canonical join key.
- **Single webhook endpoint extended (no separate "deposits" endpoint).** Existing `/api/webhooks/stripe` already handles platform + Connect events; PR D adds three more cases to the same switch. One signing secret, one dedup table, one audit surface — same rationale as B-prime's single-endpoint decision.

### Out-of-scope items NOT touched in PR D

- **Stripe Invoice email** for the "I'll pay later" path. Today's stub just transitions to Done. Stripe Invoice path is its own future PR.
- **Refund UI** in the Boots app. Sellers refund via Stripe dashboard.
- **Custom Card / ACH method-tab UI** matching the design mockup pixel-for-pixel. PaymentElement renders Stripe's tabs natively; Appearance API styles them in Boots gold/navy. Polish PR if pixel-perfect fidelity matters.
- **Platform fee** (`application_fee_amount`). Field omitted. Future PR adds policy.
- **Multi-signer deposit attribution.** PRD calls out "primary signer only"; PR A's signing already enforces this.
- **PR E** — Onboarding handoff (the "We're on, Greg" closed-won screen). Per the redesign track, that's its own PR. PR D's Done state is the existing minimal stub at `SignBlock.tsx:213-261`.
- **`is_rfp` editor toggle** — carry-forward from PR B; not blocking PR D. Could fold into PR E or a separate cleanup PR.
- **Settings → Activity surface** for new `payment.deposit.*` audit log entries.
- **API version bump to `2026-03-25.dahlia`** — its own PR per `feedback_dep_bump_regressions.md`.
- **Embedded Components** for in-app seller dashboard. `dashboard='full'` means sellers go to `dashboard.stripe.com` directly. Not planned.

## What's next — PR E (Onboarding Handoff)

**Branch:** `feat/onboarding-handoff` (off fresh `main` after PR D merges).
**PRD:** `docs/architecture/05-onboarding-handoff-prd.md`.
**Mockup:** `docs/architecture/review-pay-step-deposit-capture.png` (the "Closed-won · onboarding handoff" panel — the rich version of the Done step).

### Code shape (preview only — implement in PR E)

- Replace the Done step inline block in `components/buyer/SignBlock.tsx:213-261` with a new `components/buyer/DoneStep.tsx`. Renders the "We're on, [Buyer]. Welcome to Boots." headline, deposit-cleared confirmation, "What happens next" timeline (Within 1 hour, Today, Day 1, Week 1), Download signed PDF + Open client portal CTAs.
- Surface signed PDF download — likely needs a server-side route that generates a static rendering of the proposal at signature time.
- Decide whether the "Open client portal" CTA is a placeholder (stub link) or actually wires into a buyer-side portal (which would be its own PR scope).

### Open questions for Damara before PR E

- **Buyer name source.** The Done step says "We're on, Greg." — that's `signer_name` from the sign API. PR A persists it but the proposal page doesn't currently read it back. Surface via `signature_path → object metadata`, or denormalize `signer_name` to a column on proposals?
- **Signed PDF rendering.** Re-render the proposal as PDF at signature time and store it, vs. render-on-demand?
- **What's the "Open client portal" link target today?** Likely a placeholder until a buyer portal exists.

## Standing rules respected

- `feedback_apply_migration_before_qa.md` — migration SQL surfaced and applied by Damara BEFORE I wrote code that read the new columns. Confirmed mid-session.
- `feedback_handoff_no_separate_ci.md` — this handoff bundled into the implementation commit.
- `feedback_test_before_pr.md` — agent ran `npm run lint && npm run typecheck && npm test && npm run build` before commit (all four green; 983 tests passing). PR not opened until Damara walked the dev server end-to-end through Pay step with test card.
- `feedback_dep_bump_regressions.md` — Stripe API version pin (`2026-01-28.clover`) unchanged. Two NEW packages (`@stripe/stripe-js`, `@stripe/react-stripe-js`) added with explicit Damara approval; both exact-pinned.
- `feedback_cost_aware_bundling.md` — Stripe Invoice "pay later" path and PR E onboarding handoff explicitly deferred to their own PRs. PR D contains exactly what its plan said it would.
- `feedback_exercise_expertise.md` — three "open questions" from the plan (platform fee, refund handling, idempotency) all decided by engineering judgment with rationale documented.
- `feedback_verify_no_waste.md` — verified `transfer_data.destination` field name in the SDK before drafting; verified `pricing.total_amount` is a string (not a number) before deciding on cents-typed columns; verified `set_updated_at()` trigger function exists before referencing it; verified the v2 capability path (`ach_debit_payments` not `us_bank_account_payments`) by reading the SDK type definitions.
- CLAUDE.md "schema source of truth" — playbook co-edit landed in same PR.
- CLAUDE.md "Always check for existing patterns" — Stripe webhook extension follows the existing `switch (event.type)` pattern; pay-deposit route mirrors the sign route's public-route pattern; types updated via targeted edits (not wholesale regen).
- CLAUDE.md "Never install new packages without asking" — Stripe React SDK addition surfaced for explicit approval before `npm install` ran.

## Carry-forwards from PR D to flag in PR E / future

- **Existing connected accounts created under PR B-prime** lack `transfers` and `ach_debit_payments` capabilities. The pilot org's account `acct_1TUZGeDRODH29i2L` was backfilled during this session (one-shot v2 API call). Any future connected accounts onboarded between B-prime merging and PR D shipping would need the same backfill — runbook covers it.
- **Damara's `acct_1T0jMfDRODEXrmSW` is the PLATFORM**, not a connected account. Easy to confuse since the project memory `project_stripe_live.md` says "Stripe live on acct_1T0jMfDRODEXrmSW" — accurate (the platform LIVES there) but misleading at first glance. Saved a new memory `project_stripe_account_ids.md` to lock this in for future sessions.
- **Stripe v2 update endpoint requires `Stripe-Version` header explicitly** (unlike v1 which has a default). When debugging Connect capability issues, the curl shape is `POST https://api.stripe.com/v2/core/accounts/<id>` with `Stripe-Version: 2026-01-28.clover` header. Easy to miss.
- **The publish path now writes cents-typed columns** but doesn't validate that `pricing.total_amount` is well-formed BEFORE the seller hits publish. Bad format → 400 on publish click. A future polish: surface validation in the editor so the seller sees the issue earlier.
- **No automated tests for the pay-deposit route or PaymentElement integration.** The full QA loop ran via dev-server walkthrough. A future PR could add Playwright e2e for the buyer flow + Vitest unit tests for `createOrResumeDepositIntent`'s status-branching logic.
- **Schema playbook drift on the existing four columns** (`public_links_enabled`, `signing_enabled`, `require_signing_email_verification`, `rfp_requires_human_approval`) carried forward from PR B and PR B-prime — still not fixed. Could fold into PR E's playbook co-edit or do a docs-only cleanup.
- **Vercel `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`** must be set in production env. Local dev was missing it during QA — surfaced via the new "Online payments are temporarily unavailable" fallback. Verify in Vercel before merging.
- **Buyer email capture is currently a separate gate step.** Future polish: collect via PaymentElement billing details and skip the gate.
- **Schema playbook describes `proposals.stripe_payment_intent_id` as a "convenience pointer"** to the canonical row in `deposits`. If the deposits row is the canonical source, the proposals column may eventually be removable in favor of a JOIN. Defer to a cleanup PR if the dual-write becomes painful.
