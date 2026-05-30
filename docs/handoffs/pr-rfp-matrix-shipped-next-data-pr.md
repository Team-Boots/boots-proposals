# Handoff — PR 5 (RFP compliance matrix) shipped, next is the RFP + Sign/Deposit data PR

**Date:** 2026-05-07
**Author:** Claude (handoff for fresh session — token budget recycle)
**Redesign track:** `docs/architecture/ui-redesign.md` (6-PR seller/buyer/admin redesign).

## Where we are in the 6-PR redesign

- **PR 1 — `LifecycleStepper` + `StagePill` + tokens audit** → merged as **#293** (commit `1a9f106`).
- **PR 2 step a — Lifecycle stage mapper** → merged as **#294** (commit `ca9ed89`).
- **PR 2 step b — Pipeline page rebuild** → merged as **#296** (commit `926b9ee`).
- **PR 3 — Proposal detail redesign** → merged as **#298** (commit `9528df1`).
- **PR 4 — Buyer public view + sign/pay/done** → merged as **#299** (commit `771e525`).
- **PR 5 — RFP compliance matrix** → opened on 2026-05-07 (branch `redesign/rfp-compliance-matrix`). **Open, awaiting Damara merge.**
- **Data PR (follow-up)** ← **NEXT** — wires the deferred backend for both PR 4 (sign/deposit) and PR 5 (RFP requirements).
- PR 6 — Admin onboarding + pricing/payments settings.

## What just shipped this session (PR 5)

Pure visual scaffolding, no API/schema/server-action/auth changes — same defer-pattern PR 3 and PR 4 used.

- **`app/proposals/[id]/compliance/page.tsx`** (new, ~80 LOC) — server component. Reads `proposals` row scoped by `org_id` (RLS), renders `<PortalHeader>` + breadcrumb + `<ComplianceMatrix>`. Hardcoded `DEMO_REQUIREMENTS` array (10 rows covering Mandatory / Technical / Pricing / Operational + all 5 status states).
- **`components/rfp/ComplianceMatrix.tsx`** (new, ~290 LOC) — client component. Header with disabled Export + Submit buttons (both with "Coming soon" caption), 6-tile readiness KPI strip, navy "Boots Brain" banner with active Regenerate button (no-op for now), 5-column matrix table.
- **`components/rfp/types.ts`** (new) — `RfpStatus` / `RfpCategory` / `RfpRequirement` / `RfpStatusCounts` types + pure helpers `countByStatus()` and `readinessPercent()`. **Note:** `readinessPercent()` excludes N/A from the denominator on purpose — N/A items don't apply to this response, so they cannot be "met" or "unmet" and would dilute the score.
- **`components/rfp/index.ts`** (new) — barrel exports.
- **`app/proposals/[id]/page.tsx`** — added an "RFP compliance · View matrix" sidebar card in the right column (renders unconditionally for every proposal pending the `proposals.is_rfp` flag).
- **Before/after screenshots** at `docs/architecture/{before,after}-rfp-compliance.png`.

### Decisions baked into PR 5 (don't re-litigate)

- **Defer-pattern matches PR 3 and PR 4.** No API routes, no schema, no server actions touched. The whole PR is "wire the chrome, leave the wires hanging."
- **`DEMO_REQUIREMENTS` is hardcoded in the route file, not in `components/rfp/`.** Keeps the component pure (no demo coupling). Data PR replaces the array with `loadRfpRequirements(id)` server function — see scope below.
- **Submit Response and Export Matrix both ship as `disabled` with "Coming soon" italic caption.** Initially Submit was rendered as the active gold primary CTA — Damara flagged this as inconsistent with PR 4's pay-deposit defer-pattern. Changed mid-session to match. **Don't undo this in the data PR until those handlers are actually wired.**
- **Row "⋯" overflow menu was removed entirely from this PR**, including the column header. A no-op icon button can't carry a "Coming soon" caption (no room), so honest UX is to hide it. Data PR re-adds the column when the menu actually does something.
- **Regenerate button (in the navy Brain banner) stays styled as active gold.** It's also unwired (`onRegenerate` not passed by the page), but its visual context — Brain banner branding — reads as a feature affordance rather than a primary CTA. If walking the page reveals it as the same UX trap as Submit/Export, apply the disabled+caption pattern in the data PR.
- **Sidebar card on the detail page renders unconditionally.** Until `proposals.is_rfp` exists, gating would always be false. Living with the over-render for one PR is cheaper than building a parallel feature flag.
- **Breadcrumb container uses `max-w-[1200px] mx-auto px-6` to match the matrix content axis.** Initially had only `px-6` and the breadcrumb hugged the left viewport edge while content was centered — fixed during dev review.
- **Pipeline link in breadcrumb uses `/70` opacity + `hover:underline`.** Pre-fix it used `/60` matching the non-link client-name span; visually indistinguishable. The hover affordance is now the cue that "Pipeline" is a link and "Toxicology Research Lab" is not.

## What's next — RFP + Sign/Deposit data PR

This PR bundles the deferred backend for **PR 4 (sign/deposit persistence)** and **PR 5 (RFP requirements + actions)**. Bundle rationale (per `feedback_cost_aware_bundling.md`): both touch new tables + new public/authenticated endpoints + replace stub callbacks in already-merged components — same blast radius, same review surface, same migration cycle.

**Branch:** `feat/rfp-and-signing-data-layer` (off fresh `main` after PR 5 merges).

### Scope — schema

Run the `apply-migration-before-qa` discipline: surface SQL to Damara FIRST, she runs it in the Supabase editor BEFORE her `npm run dev` QA (per `feedback_apply_migration_before_qa.md`).

**New table — `rfp_requirements`:**

```sql
create table public.rfp_requirements (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  code text not null,                   -- 'R-01', 'R-02', etc.
  category text not null check (category in ('Mandatory','Technical','Pricing','Operational')),
  requirement text not null,
  evidence text,
  mapped_section text,
  status text not null default 'pending'
    check (status in ('met','gap','verify','pending','na')),
  brain_confidence numeric check (brain_confidence is null or (brain_confidence >= 0 and brain_confidence <= 100)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.rfp_requirements (proposal_id);
create index on public.rfp_requirements (org_id, proposal_id);

-- RLS — same pattern as proposal_versions
alter table public.rfp_requirements enable row level security;
create policy rfp_req_org_select on public.rfp_requirements
  for select using (org_id = active_org_id());
create policy rfp_req_org_modify on public.rfp_requirements
  for all using (org_id = active_org_id() and has_role('owner','admin','member'))
  with check (org_id = active_org_id() and has_role('owner','admin','member'));
```

**New columns on `proposals`:**

```sql
alter table public.proposals add column is_rfp boolean not null default false;
alter table public.proposals add column signed_at timestamptz;
alter table public.proposals add column signature_path text;
alter table public.proposals add column deposit_paid_at timestamptz;
alter table public.proposals add column stripe_payment_intent_id text;
```

**Update `docs/architecture/supabase-schema-playbook.md` in the same PR** (per `CLAUDE.md` schema source-of-truth rule).

### Scope — code

**Replace demo data with real query:**
- Create `lib/rfp.ts` exporting `loadRfpRequirements(proposalId: string, orgId: string): Promise<RfpRequirement[]>` — single Supabase query, RLS-scoped, returns the existing `RfpRequirement` shape (mapping `mapped_section` → `mappedSection`, `brain_confidence` → `brainConfidence`).
- Edit `app/proposals/[id]/compliance/page.tsx`: delete `DEMO_REQUIREMENTS`, call `loadRfpRequirements(id, ctx.orgId)`. Empty-state component if zero rows.
- Edit `app/proposals/[id]/page.tsx`: gate the sidebar card render on `proposal.is_rfp`.

**Wire the deferred CTAs in `components/rfp/ComplianceMatrix.tsx`:**
- Remove `disabled` from Submit Response, drop "Coming soon" caption, restore gold styling, wire `onSubmit` to a real handler that POSTs to a new authenticated endpoint (e.g., `app/api/proposals/[id]/rfp-submit/route.ts`).
- Same for Export Matrix — needs CSV/PDF generator (CSV is the smaller scope).
- Wire Regenerate to the existing Brain extraction endpoint (or a new wrapper).
- Re-add the row "⋯" overflow column (`<th>` + `<td>` + `<button>` with `MoreHorizontal`). Menu items: Re-map section, Change status, View source.

**Sign / deposit persistence (PR 4 carry-forward):**
- Public POST `app/api/public/proposals/[slug]/sign/route.ts` — accepts signature payload, writes to `signed_at` + `signature_path`. Plan file: `~/.claude/plans/pr-298-detail-shipped-next-buyer-public-view.md` "Follow-up data PR" section has the full handler shape.
- Public POST `app/api/public/proposals/[slug]/checkout/route.ts` — creates Stripe deposit Checkout Session, persists `stripe_payment_intent_id` on success.
- Stripe webhook handler in `app/api/webhooks/stripe/route.ts` — extend to set `deposit_paid_at` on `payment_intent.succeeded` for proposal deposits.
- Replace stub callbacks in `components/buyer/SignBlock.tsx` with real `fetch` calls.

### Verification (data PR)

1. Migration applies cleanly to Damara's remote dev Supabase project.
2. RLS spot check: requirement row from another org is filtered out for the current user.
3. Walk a real proposal with `is_rfp = true`: sidebar card renders. Walk one with `is_rfp = false`: card does not render.
4. Click Regenerate: Brain extraction runs, requirements appear in the table.
5. Click Submit Response: writes status somewhere queryable (decide table — `proposal_lifecycle_events`?), redirects or toasts.
6. Buyer flow end-to-end: open `/p/<slug>`, sign, hit Pay deposit → Stripe Checkout → return → see "Done" state, `signed_at` and `deposit_paid_at` populated in DB.

## Standing rules to respect

- `feedback_apply_migration_before_qa.md` — surface SQL before QA, do not auto-apply.
- `feedback_handoff_no_separate_ci.md` — include the next handoff doc in the SAME PR commit, not a follow-up.
- `feedback_test_before_pr.md` — agent runs lint+typecheck+test+build, then holds; Damara walks dev server before PR opens.
- `feedback_dep_bump_regressions.md` — does not apply here (no dep bump). But if any dep moves during this PR, that fix gets its own PR.
- `CLAUDE.md` "schema source of truth" — update `docs/architecture/supabase-schema-playbook.md` in the same migration PR.

## Carry-forwards from PR 5 to flag in later work

- **The two `TODO(data PR)` markers in this PR are the contract.** One in `app/proposals/[id]/compliance/page.tsx` (replace `DEMO_REQUIREMENTS`). One in `app/proposals/[id]/page.tsx` (gate sidebar on `is_rfp`). Both should be deleted by the data PR — `grep "TODO(data PR)"` should return zero hits when the data PR merges.
- **`readinessPercent()` is the most opinionated math in this PR.** It excludes N/A from the denominator. If the data PR ever introduces a new status (e.g., `partial`, `waived`), update the helper deliberately — don't add to the type without thinking through whether it counts as applicable.
- **`ComplianceMatrix.tsx` accepts `requirements: readonly RfpRequirement[]`.** The data PR should keep this prop signature and feed it from a server query — do not introduce a context provider or Zustand store for one page.
