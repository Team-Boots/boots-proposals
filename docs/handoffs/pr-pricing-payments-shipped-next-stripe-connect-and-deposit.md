# Handoff — PR B (Pricing & Payments settings page) shipped, next is PR B-prime (Stripe Connect) then PR C (Client Decision Page)

**Date:** 2026-05-07
**Author:** Claude (handoff for fresh session — token budget recycle)
**Redesign track:** `docs/architecture/ui-redesign.md`. Sequencing was reframed this session — see "Sequencing change" below.

## Where we are

- PR 1 — `LifecycleStepper` + `StagePill` + tokens audit → merged as **#293**.
- PR 2a — Lifecycle stage mapper → merged as **#294**.
- PR 2b — Pipeline page rebuild → merged as **#296**.
- PR 3 — Proposal detail redesign → merged as **#298**.
- PR 4 — Buyer public view + sign/pay/done flow → merged as **#299**.
- PR 5 — RFP compliance matrix → merged as **#300**.
- Data PR A — RFP requirements load + buyer sign persistence → merged as **#301**.
- **PR B (this session) — Pricing & Payments settings page (config layer) — opened on 2026-05-07.**
- **PR B-prime ← NEXT** — Stripe Connect OAuth + live KPI fetching.
- PR C — Client Decision Page (per `docs/architecture/review-design-client-decision-screen.png`).
- PR D — Deposit capture per `04-deposit-capture-prd.md`.
- PR E — Onboarding handoff per `05-onboarding-handoff-prd.md`.
- PR F — Matrix CTAs (Submit Response, Export CSV, ⋯ overflow menu). Regenerate stays an open scope question.
- PR G — Admin onboarding setup checklist (the OTHER half of the original ui-redesign PR 6).

## Sequencing change vs. the previous handoff

The previous session's handoff (`pr-rfp-data-a-shipped-next-deposit-and-matrix-ctas.md`) bundled "deposit (Stripe Checkout) + matrix CTAs" into PR B. After reading the two new PRDs Damara added (`04-deposit-capture-prd.md`, `05-onboarding-handoff-prd.md`) and the `review-pricing-and-payments-settings-page.png` mockup, that scope was wrong-shaped — it built the *transactional* layer before the *configuration* layer. Damara confirmed the new sequencing in this session via AskUserQuestion (option 1: "Settings first, then deposit"). Per the proposal-to-signature workflow PRD §30 ("First prove what was sent. Second prove who viewed it. Third prove what they signed. Fourth collect money. Fifth start delivery"), PR B sets the foundation under steps 4 and 5.

The previous handoff is now superseded but left in place as a historical record. Reference this handoff for the updated chain.

## What just shipped this session (PR B)

PR B is **config-only — moves no money**. Stripe Connect OAuth, live KPI fetching, deposit capture, and matrix CTAs are all explicitly deferred. The single review surface is the Pricing & Payments settings page + the org-level columns it persists.

### Migration `20260510000000_add_org_payment_settings.sql`

Seven additive columns on `public.organizations`, all with safe defaults so no backfill is required:

- `deposit_policy_type text NOT NULL DEFAULT 'percentage'` — IN (`percentage`, `fixed`, `milestone`, `none`).
- `deposit_default_percent integer DEFAULT 40` — nullable, 0–100. Used when policy is `percentage`.
- `deposit_default_fixed_cents integer` — nullable. Used when policy is `fixed`.
- `balance_due_trigger text NOT NULL DEFAULT 'project_launch'` — IN (`project_launch`, `on_signature`, `milestone`, `net_terms`).
- `accepted_payment_methods jsonb NOT NULL DEFAULT '["card","ach","wallet"]'` — allowed codes: `card`, `ach`, `wallet`, `wire`, `pay_in_4`.
- `pass_surcharge_to_buyer boolean NOT NULL DEFAULT false` — controls whether the 2.9% + 30¢ card surcharge is added as a buyer-facing line item or absorbed into payout.
- `tax_mode text NOT NULL DEFAULT 'stripe_tax'` — IN (`stripe_tax`, `manual`, `none`).

RLS: existing org-scoped policies cover the new columns. No new policies needed.

### Code

- `app/settings/payments/page.tsx` (new) — single client component, ~400 lines, mirrors the General settings file structure (each card has its own form + save button + `react-hot-toast` feedback). Sections: Stripe connection (placeholder), Deposit Policy (radio + conditional inputs + Balance Due dropdown), Accepted Payment Methods (5 toggles), Processing Fees (radio), Tax & Invoicing (dropdown). Uses existing `[var(--gold)]` / `[var(--navy)]` tokens.
- `app/settings/layout.tsx` — added `Wallet` icon import + one `NAV_ITEMS` entry (`/settings/payments` between Branding and Billing). No reorganization of existing items.
- `app/api/org/route.ts` — extended GET `select` to include the seven new columns; extended PATCH allowlist to accept all seven; added `writeAuditLog({ action: 'org.payment_settings.updated', actorScope: 'user', resourceType: 'organization', metadata: { changed_fields } })` when any payment field changes. Existing `requireRole('owner','admin')` gate already covers authorization.
- `lib/database.types.ts` — manually inserted the seven columns in alphabetical order across Row, Insert, and Update for `organizations`. `accepted_payment_methods` is `Json` (matches `branding`'s pattern).
- `docs/architecture/supabase-schema-playbook.md` — co-edited per CLAUDE.md schema-source-of-truth rule. Added the seven columns to the `organizations` table block + a header note explaining the migration provenance and downstream consumer (PR D).
- `docs/handoffs/pr-pricing-payments-shipped-next-stripe-connect-and-deposit.md` — this file. Bundled into the same commit per `feedback_handoff_no_separate_ci.md`.

### Decisions baked into PR B (don't re-litigate)

- **One client page, all sections inline.** Mirrors `app/settings/page.tsx` (5 sections in one file). Did NOT create per-card components in `components/settings/*`. Codebase consistency rule from CLAUDE.md.
- **Extended `/api/org` rather than creating `/api/settings/payments`.** The existing route already gates on `requireRole('owner','admin')` and uses an explicit field allowlist. Sibling endpoint would have duplicated the auth + supabase setup.
- **Per-card save buttons.** Matches General settings pattern. Trades minor user friction (multiple saves per session) for predictable atomicity and a clean audit log entry per change.
- **Audit log only for payment-field changes.** The existing PATCH did not audit-log. PR B adds a tight, focused audit-log call only when a payment-relevant field is in the update set. Keeps non-payment edits (name, branding, etc.) on the existing fire-and-forget path.
- **Stripe connection card is a placeholder.** Shows "Not connected" pill, disabled "Connect Stripe" button with tooltip "Stripe Connect lands in a follow-up PR (B-prime)", and `—` KPI placeholders with "Live data after connection" caption. Actual Connect OAuth + live API calls are deferred to PR B-prime per the sequencing decision.
- **`accepted_payment_methods` allows all 5 codes** but defaults to `["card","ach","wallet"]`. Wire and Pay-in-4 toggles render but default off — matches the mockup. PR D will respect whatever's enabled at deposit time.
- **No `react-hook-form` or new validation library.** Used vanilla `useState` + lightweight inline validation (e.g., 0–100 percent guard, "at least one method enabled") consistent with General settings.

### Out-of-scope items NOT touched in PR B

- Stripe Connect OAuth + `organizations.stripe_account_id` column → PR B-prime.
- Live KPI fetching (Volume MTD, Pending payout, fees) → PR B-prime.
- Per-proposal deposit override editor UI → future proposal-editor PR.
- Approve / Request Revision / Ask Question buyer actions → PR C (Client Decision Page).
- Real Stripe Elements Pay step + `deposits` table + `payment_intent.succeeded` webhook → PR D.
- Onboarding handoff page (kickoff / intake / assets) → PR E.
- Submit / Export / ⋯ overflow matrix CTAs → PR F.
- Regenerate worker handler + Brain endpoint → still open scope question, likely after PR F.

## What's next — PR B-prime (Stripe Connect)

**Branch:** `feat/stripe-connect-onboarding` (off fresh `main` after PR B merges).

### Schema (apply-migration-before-qa)

```sql
alter table public.organizations
  add column stripe_account_id text unique,
  add column stripe_account_status text;
```

`stripe_account_status` mirrors Stripe's `account.charges_enabled` / `payouts_enabled` flags (e.g., `pending`, `restricted`, `enabled`).

### Code

- **Stripe Connect OAuth flow:**
  - `app/api/settings/stripe/connect/route.ts` — POST creates an Account Link via `stripe.accountLinks.create({...})` and returns the redirect URL.
  - `app/api/settings/stripe/return/route.ts` — handles the OAuth return URL, fetches the account status, persists `stripe_account_id` + `stripe_account_status`.
  - Webhook extension at `app/api/webhooks/stripe/route.ts:64` — add `case 'account.updated'` that re-fetches the account and updates `stripe_account_status`.
- **Live KPIs:** Server-side fetch of `stripe.balance.retrieve()` + `stripe.charges.list({ created: { gte: startOfMonth } })`. Cache for 60s. Render real values in the Pricing & Payments page's KPI strip (delete the `—` placeholders).
- **Wire the disabled button:** Replace the "Coming soon" tooltip + disabled state on the Connect Stripe button with the OAuth flow handler.

### Open question for Damara

- **Standard vs Express Connect.** The mockup screenshot shows `acct_1NkX9bQ3eYZK9pAm` + "View dashboard" link, which suggests Standard Connect (the org has its own Stripe dashboard, gets its own 1099). Express Connect is faster onboarding but means Boots manages more of the surface. Pick before B-prime starts.
- **Connect platform configuration.** Requires Boots Stripe dashboard setup (Connect platform settings, branding, return URLs). Operational task that blocks PR B-prime.

## Standing rules respected

- `feedback_apply_migration_before_qa.md` — surface SQL before QA, do not auto-apply. **Damara: run `supabase/migrations/20260510000000_add_org_payment_settings.sql` in the Supabase editor BEFORE `npm run dev`.**
- `feedback_handoff_no_separate_ci.md` — handoff doc bundled into the same commit as implementation.
- `feedback_test_before_pr.md` — agent ran `npm run lint && npm run typecheck && npm test && npm run build` before commit. Damara walks dev server before PR opens.
- `feedback_dep_bump_regressions.md` — N/A. No deps changed.
- `feedback_cost_aware_bundling.md` — PR B is config-only, single review surface, tight blast radius. Stripe Connect / KPIs / deposit / matrix CTAs each get their own PR.
- CLAUDE.md "schema source of truth" — playbook co-edit landed in same PR.
- CLAUDE.md "Always check for existing patterns in the codebase before creating new ones" — page is one client component (mirrors General settings), not 6 fan-out card components as the original plan called for. `/api/org` extended rather than sibling endpoint created.
- Damara's `feedback_exercise_expertise.md` — when the existing pattern was obvious (extend `/api/org` vs new sibling), executed without ratifying.

## Carry-forwards from PR B to flag in PR B-prime / PR C

- **`is_rfp` editor toggle still missing.** The proposals editor has no UI to flip `is_rfp`. PR D's editor work (or PR G's onboarding checklist) is a good moment to surface it. Until then, RFP proposals must be flagged via direct DB edit.
- **Schema playbook drift.** While editing the `organizations` block I noticed several existing columns (`public_links_enabled`, `signing_enabled`, `require_signing_email_verification`, `rfp_requires_human_approval`) are NOT in the playbook but ARE in `lib/database.types.ts`. PR B did NOT fix this drift — out of scope. Consider a docs-only cleanup PR or fold into PR D's playbook co-edit.
- **`accepted_payment_methods` is a `text[]` semantically but stored as `jsonb`.** A future hardening pass could convert it to `text[]` with a CHECK constraint to enforce the 5 allowed codes. PR D should validate codes at the API boundary as a defense in depth.
- **Audit log entries for `org.payment_settings.updated`.** Damara may want a Settings → Activity surface eventually. The metadata.changed_fields shape is already discoverable.
- **The previous handoff** (`pr-rfp-data-a-shipped-next-deposit-and-matrix-ctas.md`) is now stale. Damara's call whether to mark it superseded with a top-of-file note or leave it.
