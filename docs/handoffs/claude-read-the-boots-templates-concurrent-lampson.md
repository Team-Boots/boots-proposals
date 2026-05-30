# Operations Brain / Boots Command Center — Execution Plan (v2)

## Context

The Boots Portal currently feels split between two products: a traditional SaaS dashboard and a guided AI assistant. The OPERATIONS_BRAIN_PRD positions the portal as a **command center where Boots is the operator** — answering three questions on every page: *What do I have? What does Boots know? What's the next safest action?*

The engineering spec is at `~/Documents/My-Proposal-Planning/boots-tempaltes/project/OPERATIONS_BRAIN_PRD.md` (34 KB). The strategic vision is at `docs/plans/2026-04-29-operations-brain.md` (the WHY); this plan is the HOW.  The design screens are at ~agentboots/Desktop/proposal-whats-next/*

**v2 expansion (after schema review and issue #237):** Three foundations must complete BEFORE Operations Brain UI work begins. They are not optional — Operations Brain depends on data shapes (e.g., `invoices.subscription_id`), policy patterns (RLS standardization), and a unified workflow that the brain pipeline expects.

**Decisions confirmed by Damara:**
- This session: **plan only**. No code yet.
- PR splitting: split per "one logical change per PR" rule.
- Dirty files: ship security migration as standalone PR; xmldom pin separately.
- New scope: foundations (DB hardening + workflow level-set) precede Operations Brain.

---

## Phase Overview

```
Phase 0 — Pre-Brain Foundations (BLOCKING)
  0A. DB Hardening (Issue #237 — 6 sub-PRs)
  0B. Workflow Level-Set (Claude Design session + chat/notes alignment)
  0C. Branch Cleanup (3 dirty files, separate PRs)
  0D. Live RPC Capture (claim_next_job drift — single PR, ungates Phase 2)
  0E. Hardening Playbook leftovers (4 future items, optional pre-Brain)

Phase 1 — Operations Brain UI (after Phase 0A, 0B, 0C complete)
  PRs 1, 3, 5, 4, 2a, 2b — 6 PRs total

Phase 2 — Operations Brain Schema + Worker (after Phase 1 + 0D)
  PRs 6a, 6b, 7, 8 — 4 PRs total

Total: ~14–15 PRs across 3 phases.
```

---

## Phase 0 — Pre-Brain Foundations

### 0A. DB Hardening (Issue #237)

The issue contains complete SQL for 6 phases. Each phase is its own PR per Damara's "one logical change per PR" rule. Each PR ships its migration + any app-code coordination.

**Live data state (from issue #237 audit):**
- ⚠️ `subscriptions` has 2 orgs with duplicate rows
- ⚠️ `organizations.stripe_subscription_id` is out-of-sync with older duplicate rows on those orgs
- ⚠️ All 64 `proposals.date` values are non-ISO text (direct cast to `date` would fail)
- ✅ Contract text dates and totals are parseable

**0A.1 — Subscription source-of-truth normalization** (LOW-MEDIUM blast radius)
- Migration: delete duplicate `subscriptions` rows per org, re-sync `organizations.stripe_subscription_id` from surviving row
- SQL: ready in issue #237 (Phase 1 block)
- Branch: `fix/db-subscription-source-of-truth`
- Verify with the audit query before/after: expect duplicate count = 0, drift count = 0
- App code: none (pure data cleanup; future app code can rely on `subscriptions.stripe_subscription_id` as canonical)

**0A.2 — Invoice linkage columns + indexes** (LOW blast radius — additive)
- Migration: add nullable `invoices.subscription_id`, `invoices.contract_id`, `invoices.proposal_id` + indexes; backfill `subscription_id` from `subscriptions.id` via org match (deterministic now that 0A.1 made one-per-org)
- SQL: ready in issue #237 (Phase 2 + Phase 3 blocks)
- Branch: `feat/db-invoice-linkage-columns`
- Combine 0A.2's two SQL blocks into one PR (same logical change: "wire invoices to commercial entities") — additive, no app-code impact

**0A.3 — Invoice FK constraints + one-subscription-per-org uniqueness** (MEDIUM blast radius)
- Migration: add 3 FKs (`invoices.{subscription_id,contract_id,proposal_id}` → respective tables, `ON DELETE SET NULL`); add `UNIQUE(org_id)` on `subscriptions`
- SQL: ready in issue #237 (Phase 4 block)
- Branch: `feat/db-invoice-fks-and-subscription-uniqueness`
- Stop-the-line: 0A.1 must have completed cleanly (zero duplicates) before the unique index can apply
- App code: review any code that creates `subscriptions` rows. If multiple are created per org (Stripe webhook handler?), the unique index will start blocking. Audit `app/api/webhooks/stripe/route.ts` and any subscription-write paths first

**0A.4 — Billing consistency CHECK constraint** (LOW blast radius)
- Migration: `CHECK (subscription_id IS NULL OR org_id = (SELECT s.org_id FROM subscriptions s WHERE s.id = subscription_id))`
- SQL: ready in issue #237 (Phase 5 block)
- Branch: `feat/db-invoice-org-match-check`
- Sanity: subselect-in-CHECK is unusual but permitted in Postgres. Verify against staging that the CHECK enforces correctly

**0A.5 — Type migration: dates + money to proper types** (HIGH blast radius — multi-step)
- This is the biggest hardening PR. Issue #237 spec says additive-first, deprecate-later. Three sub-PRs:
  - **0A.5a** — Add new typed columns (additive only, no app changes): `proposals.proposal_date date`, `contracts.effective_on date`, `contracts.signed_on date`, `contracts.total_value_amount numeric(12,2)`. Backfill only parseable rows (currently zero proposals due to non-ISO format)
  - **0A.5b** — App-code dual-write: ProposalEditor / contract forms write to BOTH legacy text columns and new typed columns. Add data-quality job to backfill remaining text values manually (parsing free-text dates is content-specific, not safe to automate without human review)
  - **0A.5c** — Read switchover: app reads from typed columns first, falls back to legacy text. Then deprecate text columns in a future PR
- Branches: `feat/db-typed-columns-add`, `feat/app-typed-columns-dual-write`, `refactor/app-read-typed-columns-first`
- Defer: dropping the legacy columns (leave for a 4th sub-PR after a quiet period)
- Critical: this affects the proposal editor and contract editor — high test coverage burden. Vitest specs for both must be updated

**0A.6 — RLS "Service role only" policy review** (LOW blast radius)
- Audit task: identify the policy named "Service role only" defined for role `authenticated` but checking `auth.role()='service_role'`. The combination is ineffective. Either:
  - Drop entirely (if writes truly come from service_role which bypasses RLS)
  - Rewrite to either gate by `authenticated` role properly OR target the `service_role` role explicitly
- Branch: `chore/rls-service-role-policy-cleanup`
- Pattern reference: hardening playbook section 5.4

---

### 0B. Workflow Level-Set (chat/notes/upload/full-service unification)

**The inconsistency:**
- `/generate` (Full-Service Draft) → `/api/brain/generate` → creates proposal with `brain_status='queued'` → boots-brain Python service polls and runs the agent DAG (Researcher → Strategist → Writer → Reviewer)
- `/proposals/new/chat` → `BootsChatPanel` → writes to `sessionStorage` → `/new` (static blank editor). **Does NOT trigger agent pipeline.**
- `/proposals/new/notes` → textarea → writes to `sessionStorage` → `/new` (static blank editor). **Does NOT trigger agent pipeline.**
- The chat page's Guide tab *advertises* the agent pipeline but the actual chat surface bypasses it.

**Operations Brain assumption (from PRD):**
- Upload Docs (PR 6b) → `extract_deal_brief` worker → `proposal_context.answers` → ProposalEditor pre-fill (PR 8) → generate-proposal job (agent pipeline)
- Upload IS aligned with the agent pipeline. Chat and Notes are not. Building the Command Center on top of inconsistent surfaces will surface the mismatch in user perception.

**0B.1 — Claude Design architecture session** (Damara + design tool, not a coding PR)
- **Goal:** decide the unified flow architecture before any chat/notes refactor
- Options to consider:
  - **(A) Full convergence:** all 4 entry surfaces (Upload, Chat, Notes, Full-Service) write `proposal_context.answers` and trigger the same agent pipeline. Result: every proposal goes through Researcher/Strategist/Writer/Reviewer regardless of how the user started.
  - **(B) Tiered intent:** chat = quick stub (static editor), notes = mid-fidelity (extract → editor), upload + full-service = agent pipeline. Result: surface naming = signal of fidelity.
  - **(C) Two-mode:** every surface offers a "Draft" (static) vs "Full-Service" (agent pipeline) toggle. Surfaces become inputs; mode is the lever.
- Output: a short architecture doc in `docs/architecture/proposal-flow-unified.md` — the canonical "magic flow" reference for all subsequent PRs

**0B.2 — Document the agreed flow** (small doc-only PR)
- Branch: `docs/proposal-flow-architecture`
- Files: `docs/architecture/proposal-flow-unified.md` (new), updates to `docs/PLAYBOOK.md` if needed

**0B.3 — Align chat-to-proposals and notes-to-proposals with the agreed flow**
- Scope depends on the architecture chosen in 0B.1
- If (A) Full convergence: substantial refactor. Both pages must call a new endpoint (e.g., `/api/proposals/start-with-context`) that creates a proposal + `proposal_context` row + queues a `generate_proposal` job. May overlap with PR 8.
- If (B) Tiered intent: minimal change — clarify Guide tab copy on chat (stop advertising the agent pipeline if it doesn't use it) and add a "switch to Full-Service" button on Notes
- If (C) Two-mode: add the toggle to both chat and notes; route to either static editor or `/api/brain/generate` based on selection
- Branch (A): `refactor/unify-chat-notes-with-agent-pipeline`
- Branch (B): `fix/clarify-chat-notes-flow-copy`
- Branch (C): `feat/chat-notes-mode-toggle`
- This unblocks the PRD's PR 5 action card renames — once the flow is unified, the card labels and destinations align naturally

---

### 0C. Branch Cleanup (3 dirty files)

**0C.1 — Security advisor warnings migration** (Damara's hardening fix already on disk)
- File: `supabase/migrations/20260428000000_fix_security_advisor_warnings.sql`
- Branch: `chore/security-advisor-warnings`
- Off `feat/boots-command-center` (current dirty branch); merge to main

**0C.2 — PLAYBOOK.md update** (Damara's modified ops manual)
- File: `docs/PLAYBOOK.md`
- Branch: `docs/playbook-update`
- Doc-only; can ship in parallel with 0C.1

**0C.3 — xmldom security pin** (worker dep regression fix)
- Files: `worker/package.json`, `worker/package-lock.json`
- Branch: `fix/worker-xmldom-security-pin`
- Per "Dep-Bump Regressions Ship Alone" memory — its own PR, links to the original advisory

After 0C ships, retire the `feat/boots-command-center` branch. All subsequent work cuts off `main`.

---

### 0D. Live `claim_next_job` RPC capture (ungates Phase 2)

- Run `SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname='claim_next_job'` against staging
- Capture the result in a new migration: `supabase/migrations/<TS>_capture_live_claim_next_job_rpc.sql` — `CREATE OR REPLACE FUNCTION` with the full live body
- Branch: `fix/db-capture-live-claim-next-job-rpc`
- This makes migration source = production for this RPC, so PR 6a's RPC update is a clean diff

---

### 0E. Hardening Playbook leftovers (optional, parallel-shippable)

From `docs/Boots-Portal-Supabase-Hardening-Playbook.md` section 3:
- **3.1 Storage policies** — SKIP unless storing org files in Supabase storage (we do — `client-assets` bucket already has org-folder isolation per migration `20260428000001`). Verify the existing policies match the playbook pattern; if so, mark DONE.
- **3.2 Realtime policies** — SKIP unless using Realtime channels (don't appear to be used)
- **3.3 Move vector extension** — DEFER (cosmetic)
- **3.4 Standardize org resolution** — small refactor, parallel-shippable. Branch: `chore/standardize-rls-active-org-id`
- **3.5 Templates feature fix** — **relevant to PR 5's Build Template card decision**. Verify whether the templates UI is fixed before PR 5 ships; if still broken, drop Build Template card from PR 5 layout (treat as removed product surface for now).

---

## Phase 1 — Operations Brain UI (after 0A, 0B, 0C complete)

Recommended order: **PR 1 → PR 3 → PR 5 → PR 4 → PR 2a → PR 2b**

### PR 1 — FloatingReadinessWidget + readiness API (LOW blast radius)

**Create:**
- `app/api/brain/readiness/route.ts`
- `components/FloatingReadinessWidget.tsx`
- `__tests__/unit/api/brain-readiness.test.ts`
- `__tests__/unit/components/FloatingReadinessWidget.test.tsx`

**Modify:**
- `app/layout.tsx` — mount widget via `dynamic({ ssr: false })`, gated by `usePathname()` against `proxy.ts:6-21` PUBLIC_PATHS / `proxy.ts:24-38` PUBLIC_PREFIXES

**API spec:**
- Auth: `requireSession()` from `lib/auth-helpers.ts`
- Query: `createSupabaseServer().from('org_brain').select('content_type').eq('org_id', ctx.orgId)`
- Formula: `Math.round((typesWithEntries / 6) * 100)` — schema CHECK has 6 valid content_types: `service, pricing, voice, case_study, proposal_pattern, company_profile` (PRD's `/5` is stale)
- Response: `{ pct: number, breakdown: { service, pricing, voice, case_study, proposal_pattern, company_profile } }`
- Cache: **`Cache-Control: private, max-age=60`** — `private` is critical (org-scoped; shared CDN must not cross-pollute)

**Open at kickoff:** formula `/6` vs `/5`?

---

### PR 3 — `/brain` route + PortalHeader nav (MEDIUM blast radius)

**Create:**
- `app/brain/page.tsx` (server component, `dynamic = 'force-dynamic'`)
- `app/brain/loading.tsx`
- `__tests__/unit/pages/brain-page.test.tsx`

**Modify:**
- `components/PortalHeader.tsx` — extend `ActiveTab` union with `'brain'`; insert Brain button between Home and Proposals; rename "Template Library" label to "Templates"; add optional `brainPct?: number` prop with badge; do NOT change `goToDashboard` (the `/dashboard` redirect is load-bearing)
- `__tests__/unit/components/PortalHeader.test.tsx` — extend filter list at `:88` to include `'Home'`, `'Brain'`, `'Templates'`; update both order assertions; add tests for `brainPct` badge

**Drop from scope:** `source_attribution` "pending approvals" banner — table exists but `agent_role` marks USAGE not approval state. Defer to a properly designed memory-approval workflow.

**Critical:** Brain button must NOT fetch its own readiness — accept `brainPct` as a prop from each page's server fetch.

---

### PR 5 — `/proposals/new` two-column layout (HIGH blast radius)

**Modify:**
- `app/proposals/new/page.tsx` — convert from `'use client'` to server component

**Create:**
- `components/ProposalCommandCenter.tsx` (`'use client'`)
- `components/ProposalReadinessRail.tsx` (server component)
- `__tests__/unit/pages/proposals-new-command-center.test.tsx`

**Server fetches (parallel via `Promise.allSettled`):**
- User profile (`firstName`, `completed_welcome_tour`, `active_org_id`)
- `org_brain` rows (hasBrainData + readiness pct)
- Last 3 proposals joined with `page_views`

**Action cards (depends on 0B outcome):**
- Upload Docs (new) → `/proposals/new/upload` — gate behind feature flag until PR 6b
- Chat with Boots (renamed) → `/proposals/new/chat` — destination/payload depends on 0B architecture
- Paste Notes (renamed) → `/proposals/new/notes` — same
- Full-Service Draft (renamed from Agent to Proposal) → `/generate`
- Build Template — **drop if hardening playbook 3.5 is unfixed**; keep otherwise

**Open at kickoff:**
- Formula `/6` vs `/5` (carry from PR 1)
- Welcome tour banner + first-time brain banner + floating widget reconciliation

**Hydration risks:** `localStorage` reads must stay client-only; server-fetched `firstName` must come from `profiles.full_name` not `user.user_metadata`

---

### PR 4 — Public client portal decision page (MEDIUM-HIGH blast radius)

**Modify:**
- `app/p/[slug]/page.tsx` — add `<ClientDecisionPanel>` and `<ClientContractPanel>`

**Create:**
- `components/ClientDecisionPanel.tsx`
- `components/ClientContractPanel.tsx`
- `app/api/public/proposals/[slug]/approve/route.ts`
- `__tests__/unit/components/ClientDecisionPanel.test.tsx`
- `__tests__/unit/api/public-proposal-approve.test.ts`
- `e2e/public/12-proposal-approval.spec.ts`

**API spec:**
- Path under `/api/public/` — auth-exempt via `proxy.ts:35`
- Rate limit: `checkRateLimitAsync(slug, 'public-proposal-approve', { max: 1, windowSeconds: 600 })`
- `supabaseAdmin()` (justified — anonymous endpoint)
- Validate `proposals.status='published'` before mutating
- Mutate: `deal_outcome='won'`. Mirror `update_deal_outcome` RPC pattern at `app/api/proposals/[id]/outcome/route.ts:55-66`
- Response: `{ success: true }` only — never expose `org_id` or proposal fields
- Idempotent: if already won, return 200 silently

**Verify before kickoff:** `proposals.slug` is globally unique (UUID-derived) — check schema/seed code

---

### PR 2a — Analytics: stat cards + automation suggestions

**Modify:** `app/analytics/page.tsx`
**Create:** `components/analytics/StatBar.tsx`, `components/analytics/AutomationSuggestions.tsx`

**v1 rules:** pure client-side; no AI, no email, no DB writes. "Send nudge" → clipboard; "Resend" → mailto. TODO: v2 Resend integration.

---

### PR 2b — Analytics: deal intelligence table + section engagement

**Modify:** `app/api/analytics/route.ts` — add optional `?include_proposals=true` (additive — must not change shape for existing 6 tests)
**Create:** `components/analytics/DealIntelligenceTable.tsx` — joins `proposals` + `page_views`, expandable rows render `sections_viewed` (guard with `Array.isArray()`)

**Risk:** existing endpoint masks last 2 octets of viewer IP at `:104-111` — new table must NOT bypass mask

---

## Phase 2 — Operations Brain Schema + Worker (after Phase 1 + 0D)

### PR 6a — `extract_deal_brief` job type (backend only)

**Create:**
- `supabase/migrations/<TS>_add_extract_deal_brief_job_type.sql` — drops + recreates `jobs_job_type_check`
- `supabase/migrations/<TS>_update_claim_next_job_v3.sql` — RPC update on top of 0D's captured live state (clean diff)
- `worker/src/handlers/extract-deal-brief.ts`
- `worker/__tests__/unit/handlers/extract-deal-brief.test.ts`
- `app/api/extract-deal-brief/route.ts` — mirrors `/api/extract-text/route.ts:51-81` for kill-switch checks
- `__tests__/unit/api/extract-deal-brief.test.ts`

**Modify:**
- `worker/src/jobs.ts:9` — extend `Job.job_type` union
- `worker/src/index.ts:95-106` — register handler in dispatch switch

**Migration order:** constraint first, RPC second. Both via `CREATE OR REPLACE FUNCTION` to preserve service_role guard from baseline `:718-720`.

**DealBrief shape:**
```typescript
type DealBrief = {
  client_name: string;
  decision_maker: string | null;
  project_goal: string;
  pain_points: string[];
  deliverables_detected: string[];
  budget_hint: string | null;
  deadline_hint: string | null;
  missing_details: string[];
};
```

**Guards:** `org.ai_enabled` AND `system_settings.ai_kill_switch` (audit-log on block). File limits: 10 MB, 3 files max.

---

### PR 6b — 4-step upload UI flow

**Create:**
- `app/proposals/new/upload/page.tsx` (Upload → Deal Brief → Approve → Draft)
- `__tests__/unit/pages/proposals-upload-flow.test.tsx`
- `e2e/proposals/upload-flow.spec.ts`

**Orphaned-draft handling:** on step 1 mount, query for draft proposals with `brain_status IS NULL` from last hour for this user; offer resume vs start fresh.

After 6b ships: remove the feature flag in PR 5's "Upload Docs" card.

---

### PR 7 — `client_intelligence.psychographics` shape extension

**Create:**
- `supabase/migrations/<TS>_extend_client_intelligence_psychographics.sql` — comment + GIN index, no column change
- `lib/types.ts` — `ClientPsychographics` interface (`company_bio`, `preferred_tone`, `pricing_logic`, `differentiators[]`, `proof_points[]`)
- `__tests__/unit/api/client-intelligence.test.ts`

**Modify:**
- `worker/src/handlers/extract-deal-brief.ts` (from 6a) — when `payload.client_id` exists, upsert via **`(org_id, client_name)`** — the live UNIQUE is on `client_name`, NOT `client_id`

---

### PR 8 — `ProposalEditor` pre-fill + generate-proposal payload

**Modify:**
- `app/edit/[id]/page.tsx` — parallel-fetch `/api/proposals/context?proposalId=[id]`; pre-fill empty fields ONLY
- `app/api/generate-proposal/route.ts` — fetch `proposal_context.answers`; pass into job payload as `deal_brief`
- `worker/src/handlers/generate-proposal.ts` — read `payload.deal_brief`; inject into Claude prompt; additive

**Tests:** existing 7 generate-proposal tests must stay green; add 2 worker tests (present/absent deal_brief).

**Note:** if 0B chose architecture (A) (full convergence), PR 8 may merge with the chat/notes alignment work in 0B.3.

---

## Branch & dirty-files strategy

1. **Phase 0C first** — ship the 3 dirty files separately (0C.1, 0C.2, 0C.3) off `feat/boots-command-center`, then retire that branch
2. **Phase 0A and 0B in parallel** — DB hardening and workflow level-set are independent
3. **Phase 0D in parallel with 0A** — RPC capture is a single-PR task, ungates Phase 2 only
4. **Phase 1 PRs** — each cuts off `main` after the previous merges. Linear history. PR 5 has soft dependency on PR 3 (PortalHeader prop)
5. **Phase 2 PRs** — each cuts off `main` after Phase 1 complete

---

## In-repo plan reconciliation

- Keep `docs/plans/2026-04-29-operations-brain.md` as-is (strategic vision)
- Don't duplicate the engineering PRD in-repo (drift risk)
- Phase 0B.2 will create `docs/architecture/proposal-flow-unified.md` (the unified flow doc)
- Append a 2-line reference at top of `docs/plans/2026-04-29-operations-brain.md` pointing to the engineering PRD path and to this plan file
- Fix the stale "Branch: feat/boots-operations-brain" line at `:4`

---

## Risks & landmines (consolidated)

**Phase 0:**
1. **0A.3 unique index will block existing duplicate-create code paths.** Audit `app/api/webhooks/stripe/route.ts` and any subscription-write surface BEFORE 0A.3 ships.
2. **0A.5 (type migration) touches the proposal editor + contract editor.** High test coverage burden; ship as 3 sub-PRs (add columns, dual-write, read switchover).
3. **0B.1 (architecture session) is gated on Damara + Claude Design** — not a coding PR. Phase 1 PR 5 depends on the outcome (action card destinations).
4. **Migration source ≠ live schema is systemic.** Several stub migrations + drift on `claim_next_job`, `source_attribution`, etc. 0D captures the worst offender; consider a broader schema-sync sprint after Operations Brain ships.

**Phase 1:**
5. PR 4 public approve endpoint — anonymous + state-mutating. Slug auth + rate limit + audit log + idempotency required.
6. PR 1 `Cache-Control` MUST be `private, max-age=60`.
7. PR 5 server/client conversion of `/proposals/new` — highest-traffic page; hydration risk.
8. PR 3 PortalHeader test fixture filter list at `:88` excludes `'Home'` and `'Template Library'` today — extend it before flipping order assertions.
9. `/dashboard` redirect chain everywhere — don't replace with direct `/proposals/new`.
10. PR 2b IP masking — existing endpoint masks last 2 octets; new joined table must not bypass.

**Phase 2:**
11. PR 6a kill-switch checks (`org.ai_enabled` AND `system_settings.ai_kill_switch`) required.
12. PR 7 upsert key is `(org_id, client_name)`, NOT `(org_id, client_id)`.
13. PR 8 must be additive — existing 7 generate-proposal tests stay green; new behavior gated on presence of `deal_brief` in payload.

---

## Verification plan (per PR)

For every PR:
1. **Local checks:** `npm run lint && npm run typecheck && npm test && npm run build` — all four must pass before push (Damara's hard rule)
2. **Vitest:** new specs + existing tests stay green
3. **E2E smoke:** `e2e/smoke/01-auth-redirects.spec.ts`, `02-dashboard.spec.ts`, `03-proposals.spec.ts` minimum

**Phase 0 specific:**
- 0A.1: run audit query before/after; expect duplicates = 0, drift = 0
- 0A.3: dry-run unique index against staging first; identify code paths that would create duplicates
- 0A.5a-c: backfill query on each step; manual spot-check on production data parsing
- 0B.3: e2e walk-through chat → confirm → generate (or whatever the unified flow becomes)

**Phase 1 specific:**
- PR 1: log in, verify floating widget bottom-left on `/dashboard`, hidden on `/login` and marketing
- PR 3: Brain nav appears, `/brain` renders content_type cards
- PR 5: two-column layout, right rail correct, no hydration warnings in console
- PR 4: open public `/p/<slug>`, click Approve, verify rate-limit blocks 2nd within 10 min

**Phase 2 specific:**
- PR 6a: `POST /api/extract-deal-brief` with sample text; verify worker writes `proposal_context`
- PR 6b: walk full 4-step upload with sample DOCX
- DB sanity (after 6a): `SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname='claim_next_job'` against staging confirms RPC body matches migration intent

---

## Critical files (consolidated reference)

**Phase 0 — DB Hardening migrations to create:**
- `supabase/migrations/<TS>_normalize_subscription_source_of_truth.sql` (0A.1)
- `supabase/migrations/<TS>_add_invoice_linkage_columns.sql` (0A.2)
- `supabase/migrations/<TS>_add_invoice_fks_subscription_unique.sql` (0A.3)
- `supabase/migrations/<TS>_invoice_org_match_check.sql` (0A.4)
- `supabase/migrations/<TS>_add_typed_date_money_columns.sql` (0A.5a)
- `supabase/migrations/<TS>_capture_live_claim_next_job_rpc.sql` (0D)
- `supabase/migrations/<TS>_review_service_role_only_policy.sql` (0A.6)

**Phase 0 — Workflow level-set files:**
- `docs/architecture/proposal-flow-unified.md` (0B.2, new)
- `app/proposals/new/chat/page.tsx` (0B.3 may modify)
- `app/proposals/new/notes/page.tsx` (0B.3 may modify)
- Possibly `app/api/proposals/start-with-context/route.ts` (0B.3 if architecture A)

**Phase 1 — Operations Brain UI files** (carried from v1):
- Modify: `app/layout.tsx`, `app/proposals/new/page.tsx`, `app/p/[slug]/page.tsx`, `app/analytics/page.tsx`, `app/api/analytics/route.ts`, `components/PortalHeader.tsx`, `__tests__/unit/components/PortalHeader.test.tsx`, `docs/plans/2026-04-29-operations-brain.md`
- Create: `app/api/brain/readiness/route.ts`, `app/api/public/proposals/[slug]/approve/route.ts`, `app/brain/page.tsx`+`loading.tsx`, `components/FloatingReadinessWidget.tsx`, `components/ProposalCommandCenter.tsx`, `components/ProposalReadinessRail.tsx`, `components/ClientDecisionPanel.tsx`, `components/ClientContractPanel.tsx`, `components/analytics/{StatBar,AutomationSuggestions,DealIntelligenceTable}.tsx`

**Phase 2 — Operations Brain Schema+Worker files:**
- Modify: `worker/src/jobs.ts`, `worker/src/index.ts`, `worker/src/handlers/generate-proposal.ts`, `app/edit/[id]/page.tsx`, `app/api/generate-proposal/route.ts`
- Create: `worker/src/handlers/extract-deal-brief.ts`, `app/api/extract-deal-brief/route.ts`, `app/proposals/new/upload/page.tsx`, `lib/types.ts` (ClientPsychographics interface), 3 migrations

**Existing patterns to reuse:**
- Auth: `requireSession()` in `lib/auth-helpers.ts`
- Server Supabase: `createSupabaseServer()` in `lib/supabase.ts`
- Admin Supabase (PR 4 only): `supabaseAdmin()` in `lib/supabase.ts`
- Rate limit: `checkRateLimitAsync()` in `lib/rate-limit.ts`
- Audit log: `writeAuditLog()` (`lib/audit-log.ts`); `writeWorkerAuditLog` (`worker/src/audit-log.ts`)
- Kill-switch checks: `app/api/extract-text/route.ts:51-81`
- Update deal outcome RPC: `app/api/proposals/[id]/outcome/route.ts:55-66`
- RLS function names: `active_org_id()`, `has_role(role text)`, `user_org_ids()` (per hardening playbook)

---

## Open questions for Damara (before implementation)

1. **Workflow architecture (0B.1):** which of the 3 options — full convergence (A), tiered intent (B), or two-mode (C)? This drives Phase 1 PR 5 and Phase 2 PR 8.
2. **Readiness formula (PR 1):** `/6` (recommended; counts `company_profile`) or `/5` (PRD-as-written)?
3. **Build Template card (PR 5):** keep or drop? Depends on whether hardening playbook item 3.5 ("templates feature broken in portal UI") is fixed before PR 5.
4. **0A.5 type migration cadence:** ship all 3 sub-PRs in one calendar week, or spread across multiple sprints? The dual-write step requires app coordination.
5. **0E hardening leftovers:** which (if any) ship before Operations Brain? Recommend 3.4 (standardize org resolution) optional/parallel; 3.5 (templates fix) recommended pre-PR-5.
6. **`feat/boots-command-center` branch:** confirm safe to retire after 0C.1–3 ship.
