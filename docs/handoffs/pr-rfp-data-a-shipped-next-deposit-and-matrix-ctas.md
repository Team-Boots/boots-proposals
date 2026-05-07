# Handoff — PR A (RFP load + sign persistence) shipped, next is PR B (deposit + matrix CTAs)

**Date:** 2026-05-07
**Author:** Claude (handoff for fresh session — token budget recycle)
**Redesign track:** `docs/architecture/ui-redesign.md` (6-PR seller/buyer/admin redesign).

## Where we are

- PR 1 — `LifecycleStepper` + `StagePill` + tokens audit → merged as **#293**.
- PR 2a — Lifecycle stage mapper → merged as **#294**.
- PR 2b — Pipeline page rebuild → merged as **#296**.
- PR 3 — Proposal detail redesign → merged as **#298**.
- PR 4 — Buyer public view + sign/pay/done flow → merged as **#299**.
- PR 5 — RFP compliance matrix → merged as **#300**.
- **Data PR A — RFP requirements load + buyer sign persistence → opened on 2026-05-07.**
- **Data PR B (follow-up) ← NEXT** — deposit (Stripe Checkout + webhook) + matrix CTAs (Regenerate, Submit, Export, ⋯ overflow menu).
- PR 6 — Admin onboarding + pricing/payments settings.

## What just shipped this session (PR A)

The originally-handoff-bundled scope was ~6 review surfaces (schema + 2 public endpoints + Stripe webhook + 3 deferred CTAs). Per `feedback_cost_aware_bundling.md`, Damara split it into PR A (sign + RFP load — no money moved) and PR B (deposit + matrix CTAs — Stripe surface). PR A is the smaller blast radius half.

### Migration `20260509000000_add_rfp_requirements_and_signing.sql`

- New table `public.rfp_requirements` — per-line-item RFP requirements backing the matrix UI. RLS via `active_org_id()` + `has_role('owner','admin','member')`. Indexed on `(proposal_id)` and `(org_id, proposal_id)`.
- New columns on `public.proposals`: `is_rfp boolean NOT NULL DEFAULT false`, `signed_at timestamptz`, `signature_path text`. Additive, no backfill.

### Code

- `lib/rfp.ts` (new) — `loadRfpRequirements(proposalId, orgId)` server function. Single Supabase query, RLS-scoped, maps snake_case → `RfpRequirement` shape from `components/rfp/types.ts`.
- `app/proposals/[id]/compliance/page.tsx` — deleted `DEMO_REQUIREMENTS` and the `TODO(data PR)` marker; calls `loadRfpRequirements(id, ctx.orgId)`. Empty-state card if zero rows.
- `app/proposals/[id]/page.tsx` — replaced unconditional sidebar render with `{proposal.is_rfp && ...}`; removed the "demo data" subtitle.
- `app/api/public/proposals/[slug]/sign/route.ts` (new) — POST. multipart/form-data accepting `signer_name` + `signature` (PNG, ≤2MB). Looks up published proposal by slug via service-role client, refuses 409 if `signed_at` already set, uploads to `client-assets/{org_id}/proposals/{id}/signatures/{uuid}.png`, persists `signed_at` + `signature_path`, audit logs `proposal.signed`.
- `components/buyer/SignBlock.tsx` — replaced the `console.warn('TODO: persist signature')` stub with a real `fetch`. Added `slug` (required) + `initialSignedAt?` props. Returning buyer with `signed_at` set lands on the `pay` step. Inline `aria-live` error if the POST fails. `signedAt` is now derived from the server response, not `new Date()`.
- `app/p/[slug]/page.tsx` — passes `slug` and `proposal.signed_at` into `SignBlock`.
- `lib/types.ts` — added `is_rfp?: boolean`, `signed_at?: string | null`, `signature_path?: string | null` to `ProposalRecord`.
- `lib/database.types.ts` — added the same three columns to the `proposals` table (Row/Insert/Update) and a full new `rfp_requirements` block. Manual edit (no codegen run) — regenerate via Supabase MCP if drift appears.
- `lib/audit-log.ts` — extended `actorScope` union with `'public'` for unauthenticated endpoint attribution.
- `lib/rate-limit.ts` — added `RATE_LIMITS.proposalSign = { max: 5, windowSeconds: 300 }`. Public sign endpoint keys on `${ip}:proposal-sign:${slug}` (per-IP-per-slug so a fat-fingering signer doesn’t lock out other buyers of the same proposal).
- `docs/architecture/supabase-schema-playbook.md` — co-edited per CLAUDE.md schema source-of-truth rule. Added the three columns to the `proposals` block + a new `## Table rfp_requirements` section.
- `lib/proposal-status.ts` — added `signed_at?: string | null` to `ProposalStatusInput`; `computeProposalStatus` now labels `'Signed ✓'` when either `deal_outcome === 'won'` OR `signed_at` is set. Caught during dev walkthrough — without this, a signed proposal still showed "Awaiting approval" on the seller pipeline.
- `lib/proposal-lifecycle.ts` — `resolveLifecycleStage` now graduates a proposal to `'signed'` when `signed_at` is set (independent of `deal_outcome`, which is the seller's manual disposition). Same dev-walkthrough catch — the buyer signing didn't move the proposal out of the "Viewed" pipeline bucket without this.
- `app/api/proposals/route.ts` — list endpoint now selects `signed_at` so the pipeline page can pass it to the resolver.
- `app/proposals/page.tsx` — `ProposalSummary` includes `signed_at`; pipeline bucketer threads it into `resolveLifecycleStage`.
- `app/proposals/[id]/page.tsx` — detail page resolver call now passes `proposal.signed_at`.
- `app/p/[slug]/page.tsx` — `<BuyerLifecycle>` `currentStage` is now `proposal.signed_at ? 'signed' : 'viewed'` (was hardcoded `"viewed"` from PR 4 chrome).
- `components/buyer/SignBlock.tsx` — calls `router.refresh()` after a successful sign so the server component re-renders with the new `signed_at`, advancing the lifecycle stepper without a manual page reload.

### Decisions baked into PR A (don't re-litigate)

- **Submit Response and Export Matrix stay disabled with "Coming soon" caption** — that's PR B's job. Don't un-disable until Damara confirms in PR B.
- **Pay deposit button stays disabled** in `SignBlock` — that's PR B's job. The "I'll pay later" branch already transitions to `done` purely client-side and writes nothing, so it works as-is.
- **`readinessPercent()` semantics unchanged** — N/A still excluded from the denominator. If PR B introduces a new status (`partial`, `waived`), update the helper deliberately.
- **`rfp_requirements` is per-row** — distinct from the existing `rfp_compliance_reviews` table (proposal-level metadata, JSONB blobs, no migration file, no code references). Don't try to shoehorn matrix data into `rfp_compliance_reviews`. See "Schema drift discovered" below.
- **Idempotency at the sign endpoint is server-enforced** — second POST with `signed_at` already set returns 409. Client never gets there because returning buyer lands on the `pay` step, but the server check is the canonical guard.
- **`signedAt` displayed in the `pay` step is derived from the server timestamp**, not `new Date()`. The Pay-step "Signed on …" date matches the persisted record.
- **Public endpoint uses service-role client** — slug + `status='published'` IS the auth boundary. Never look up by slug alone.

## Schema drift discovered (separate cleanup, not in this PR)

`lib/database.types.ts` line 2684 defined `rfp_compliance_reviews` (proposal-level RFP brief metadata: `mandatory_requirements`, `risk_flags`, `submission_deadline`, etc.). This table:

- Has **no migration file** in `supabase/migrations/`.
- Was **not in the schema playbook** before this PR.
- Is **never queried** anywhere in the repo (lib, app, worker, components — zero references).

This is real schema drift between live DB types and the playbook. PR A adds `rfp_requirements` (a NEW table with per-row granularity, what the matrix UI actually needs) and does NOT touch `rfp_compliance_reviews`. The cleanup options for the drift are separate scope:

- (a) Document `rfp_compliance_reviews` in the playbook so it's no longer hidden.
- (b) Drop it if confirmed dead. Requires a migration + a Supabase MCP check that no other surface (worker job handlers, edge functions, RPC) references it.
- (c) Leave alone for now, flag for next session.

Recommend (a) regardless of the eventual fate, so the playbook reflects DB reality. Spawn-able as its own task.

## What's next — PR B (deposit + matrix CTAs)

**Branch:** `feat/proposal-deposit-and-matrix-ctas` (off fresh `main` after PR A merges).

### Schema (apply-migration-before-qa)

Surface SQL FIRST. Single migration file:

```sql
alter table public.proposals add column deposit_amount_cents int4;
alter table public.proposals add column deposit_paid_at timestamptz;
alter table public.proposals add column stripe_payment_intent_id text;
```

`deposit_amount_cents` is NULL by default — Pay deposit button stays disabled until the seller editor UI sets it (separate later PR). The data PR just needs the column + a way to populate test rows by hand.

### Code

**Public checkout endpoint** — `app/api/public/proposals/[slug]/checkout/route.ts`:
- Service-role lookup by slug + `status='published'` + `deposit_amount_cents IS NOT NULL` + `signed_at IS NOT NULL` (must be signed before deposit).
- Idempotency: refuse 409 if `deposit_paid_at IS NOT NULL`.
- Create Stripe Checkout Session in `mode: 'payment'`, line_item built from `deposit_amount_cents`, `payment_intent_data.metadata: { proposal_id, purpose: 'deposit' }`.
- Return Checkout URL; client redirects.

**Stripe webhook extension** — extend the `switch` at `app/api/webhooks/stripe/route.ts:64` with `case 'payment_intent.succeeded'`:
- Read `metadata.purpose === 'deposit'` and `metadata.proposal_id`.
- Set `proposals.deposit_paid_at = now()` and `proposals.stripe_payment_intent_id = pi.id`.
- Audit log `action='proposal.deposit.paid', actorScope='stripe'`.

**Wire the disabled CTAs:**
- `SignBlock` Pay deposit button — replace `disabled` with a real `<form action={checkoutUrl} method="POST">` or `fetch` → `window.location = url`. Keep the "I'll pay later" branch intact.
- `ComplianceMatrix` Submit Response — Damara picked **audit_log entry** (`action='proposal.rfp.submitted'`). Remove `disabled`, drop "Coming soon" caption, restore gold styling. Wire to a new authenticated endpoint that writes the audit log + toasts.
- `ComplianceMatrix` Export Matrix — CSV (smaller scope than PDF). Server action that streams CSV from `loadRfpRequirements`. Same un-disable + caption-removal pattern.
- `ComplianceMatrix` Regenerate — wire to a new authenticated endpoint that enqueues a `extract_rfp_requirements` job (new worker handler — its own scope question; may need a Brain endpoint too).
- `ComplianceMatrix` ⋯ overflow column — re-add `<th>` + `<td>` + `<button>` with `MoreHorizontal`. Menu items: Re-map section, Change status, View source. Each calls a small server action against `rfp_requirements`.

### Verification

1. Migration applied cleanly to remote dev Supabase.
2. RLS spot check: deposit-related columns inherit existing `proposals` policies.
3. Set `deposit_amount_cents = 50000` (cents) on a signed proposal by hand → Pay deposit button enables → Stripe Checkout opens → success → `deposit_paid_at` and `stripe_payment_intent_id` populated by webhook.
4. Click Submit Response → `audit_log` row appears with `action='proposal.rfp.submitted'`.
5. Click Export Matrix → CSV downloads with correct header + rows.
6. Click Regenerate → Brain extraction enqueues, requirements appear in the matrix on next poll/load.
7. ⋯ menu actions persist to `rfp_requirements` correctly (RLS-scoped).

## Standing rules to respect

- `feedback_apply_migration_before_qa.md` — surface SQL before QA, do not auto-apply.
- `feedback_handoff_no_separate_ci.md` — bundle the next handoff doc into the SAME PR commit.
- `feedback_test_before_pr.md` — agent runs lint+typecheck+test+build, then holds; Damara walks dev server before PR opens.
- `feedback_dep_bump_regressions.md` — N/A unless a dep moves; if so, that fix gets its own PR.
- CLAUDE.md "schema source of truth" — update `docs/architecture/supabase-schema-playbook.md` in the same migration PR.

## Carry-forwards from PR A to flag in PR B

- The `proposals.is_rfp` column is the gate for the matrix sidebar. PR B's editor UI for setting `deposit_amount_cents` is a good moment to also surface an `is_rfp` toggle in the proposal editor — or that lives in PR 6 (admin onboarding). Decide based on scope.
- The signature image bucket (`client-assets`) is a public-read bucket via signed URL flow — but PR A doesn't render the signature back anywhere. PR B will need to surface it in the signed/done state for buyer reassurance. Use a server-rendered signed URL from the storage path, not a public URL.
- The schema-drift cleanup for `rfp_compliance_reviews` (see "Schema drift discovered" above) is independent of PR B. Don't bundle.
- `actorScope: 'public'` on the audit_log union was added in PR A. PR B's checkout endpoint should reuse that scope value for the public-checkout-initiated audit entries.
