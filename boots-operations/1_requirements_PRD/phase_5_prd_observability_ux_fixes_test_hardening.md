# Phase 5 PRD — Observability, UX Fixes & Test Hardening

> **Project:** boots-proposal-system
> **Author:** Claude + Boots
> **Created:** February 13, 2026
> **Status:** Draft — Pending Review
> **Production:** https://boots-proposals.vercel.app

---

## Executive Summary

Phase 4 shipped the ProposalWizard, auto-save, version history, dynamic prompts, branding, templates, and analytics — but without tests. Production testing revealed 5 bugs (BUG-007 through BUG-011) and exposed a critical blind spot: **when Anthropic API credits ran out, the system showed "Session Expired" with zero visibility into the actual cause.**

Phase 5 addresses three priorities:
1. **Observability** — Token tracking, error classification, admin cost dashboard (the operator needs to know: "Am I profitable?" and "Are my credits about to run out?")
2. **UX Fixes** — 4 production bugs from Phase 4 testing
3. **Test Hardening** — 56 new tests, TDD approach, smoke test suite

### Business Model (Critical Framing)

**Customers NEVER see AI costs.** They pay plan fees ($0 free / $29 starter / $79 professional) which cover API costs baked in. Their view is: "I have 3 proposals this month." That's it.

**The admin (platform operator) needs full visibility** into what AI actually costs per job, per org, per month — to answer: "Am I making money or losing money on the Professional plan?" and "Are my credits about to run out?"

Admin features are gated by platform admin org ID: `00000000-0000-0000-0000-000000000001`

### Bug Tracker Cross-Reference

This phase directly resolves: **BUG-007** (P0), **BUG-008** (P1), **BUG-009** (P1), **BUG-010** (P2), **BUG-011** (P1)

### Pre-Condition

Phase 4 retroactive tests (55 tests specified in `PHASE4_PRD.md`) must be written and passing BEFORE any Phase 5 implementation begins.

---

## Sub-Phase 5A: Token Tracking, Error Classification & Job Retry

**Goal:** Wire the token tracking pipeline (90% built, 0% connected), classify errors for admin visibility, and add retry logic for transient failures.

### 5A-1: Wire Token Tracking (Worker)

**What already exists (90% infrastructure, 0% wired):**
- DB columns `actual_tokens`, `actual_cost_cents` exist (migration 007) → **never populated**
- `writeResult()` accepts `tokens?: { input, output }` param → **handlers never pass it**
- All 3 Claude handlers log `message.usage.input_tokens` / `output_tokens` → **data discarded after logging**

**Changes:**

| # | File | Change |
|---|------|--------|
| 1 | `worker/src/handlers/generate-proposal.ts` (line 286) | Return `{ data: result, tokens: { input: message.usage.input_tokens, output: message.usage.output_tokens } }` instead of just `result` |
| 2 | `worker/src/handlers/generate-contract.ts` (line 132) | Same — return `{ data: result, tokens }` |
| 3 | `worker/src/handlers/parse-readme.ts` (line 166) | Same — return `{ data: result, tokens }` |
| 4 | `worker/src/handlers/extract-text.ts` (line 55) | Return `{ data: { text: text.trim(), ... } }` — no tokens (no AI call) |
| 5 | `worker/src/index.ts` (lines 57–75) | Handler return type: `{ data: Record<string, unknown>, tokens?: { input: number, output: number } }`. Line 75: `await writeResult(jobId, handlerResult.data, handlerResult.tokens)` |
| 6 | `worker/src/jobs.ts` — `writeResult()` (line 39) | Calculate `actual_cost_cents`: `Math.ceil((tokens.input * 3 + tokens.output * 15) / 1_000_000 * 100)`. Write both `actual_tokens` and `actual_cost_cents` to DB |

**Pricing reference:** Claude Sonnet 4.5: $3/1M input tokens, $15/1M output tokens

### 5A-2: Error Classification (Worker + Frontend)

**Current problem:** `sanitizeErrorForUser()` (jobs.ts:64) detects billing/rate_limit/auth errors but returns generic strings with no classification code. Admin has **zero visibility** into WHY jobs fail. The exact scenario on Feb 13: credits ran out → error said "AI service temporarily unavailable" → operator spent hours thinking it was a service outage.

**Changes:**

| # | File | Change |
|---|------|--------|
| 7 | Supabase migration 010 | `ALTER TABLE jobs ADD COLUMN IF NOT EXISTS error_code text;` |
| 8 | `worker/src/jobs.ts` — `sanitizeErrorForUser()` | Refactor to return `{ message: string, code: ErrorCode }`. Codes: `billing`, `rate_limit`, `auth`, `timeout`, `ai_overloaded`, `network`, `unknown` |
| 9 | `worker/src/jobs.ts` — `writeError()` | Write BOTH `error` (customer-facing text) AND `error_code` (admin classification) to jobs table |
| 10 | `worker/src/index.ts` (lines 77–81) | Import Anthropic SDK error types (`AuthenticationError`, `RateLimitError`, `APIStatusError`). Catch specific types before generic catch → pass error type to `writeError()` |
| 11 | `app/api/jobs/[id]/route.ts` | Include `error_code` in response JSON (customers ignore it, admin dashboard reads it) |
| 12 | `lib/jobs.ts` — `pollJobUntilDone()` | Return type: `{ result?, error?, errorCode? }` |

**Customer-facing messages (unchanged UX — customers see ONLY these):**

| Error Code | Customer Message |
|-----------|-----------------|
| `billing` | "Generation temporarily unavailable. Please try again later or contact support." |
| `rate_limit` | "AI service is busy. Please try again in a moment." |
| `auth` | "Generation service configuration error. Please contact support." |
| `timeout` | "Generation took too long. Please try again." |
| `ai_overloaded` | "AI service is under heavy load. Please try again shortly." |
| `network` | "Could not reach AI service. Please try again." |
| `unknown` | "Generation failed. Please try again." |

### 5A-3: Job Retry Logic (Worker)

**Changes:**

| # | File | Change |
|---|------|--------|
| 13 | Supabase migration 010 (same migration) | `ALTER TABLE jobs ADD COLUMN IF NOT EXISTS retry_count integer DEFAULT 0; ALTER TABLE jobs ADD COLUMN IF NOT EXISTS max_retries integer DEFAULT 0;` |
| 14 | `worker/src/jobs.ts` | New `shouldRetry(errorCode)` function. Retryable: `rate_limit`, `timeout`, `ai_overloaded`, `network`. NOT retryable: `billing`, `auth`, `unknown` |
| 15 | `worker/src/jobs.ts` | New `requeueForRetry(jobId)` function: increment `retry_count`, set `status = 'queued'`, set `started_at = null`. If `retry_count >= max_retries`, fall through to `writeError()` |
| 16 | `worker/src/index.ts` | After catch: if `shouldRetry(errorCode) && job.retry_count < job.max_retries` → `requeueForRetry()` with exponential backoff. Else → `writeError()` |
| 17 | `worker/src/jobs.ts` — `Job` interface | Add `retry_count: number` and `max_retries: number` fields |
| 18 | All API routes that create jobs | Set `max_retries: 2` for AI jobs (generate_proposal, generate_contract, parse_readme). Set `max_retries: 1` for extract_text |

### 5A Tests (22 tests across 3 files)

**`worker/__tests__/unit/jobs.test.ts`** (NEW — 12 tests)

| # | Test Case | Type |
|---|-----------|------|
| 1 | `writeResult()` with tokens calculates `actual_cost_cents` correctly (1000 input + 500 output) | unit |
| 2 | `writeResult()` with tokens writes `actual_tokens` as sum of input + output | unit |
| 3 | `writeResult()` without tokens skips cost columns | unit |
| 4 | `sanitizeErrorForUser()` returns code `billing` for credit balance errors | unit |
| 5 | `sanitizeErrorForUser()` returns code `rate_limit` for 429 errors | unit |
| 6 | `sanitizeErrorForUser()` returns code `auth` for authentication errors | unit |
| 7 | `sanitizeErrorForUser()` returns code `timeout` for timeout errors | unit |
| 8 | `sanitizeErrorForUser()` returns code `ai_overloaded` for 529 overloaded | unit |
| 9 | `sanitizeErrorForUser()` returns code `unknown` for unrecognized errors | unit |
| 10 | `shouldRetry()` returns true for retryable codes (rate_limit, timeout, ai_overloaded, network) | unit |
| 11 | `shouldRetry()` returns false for non-retryable codes (billing, auth, unknown) | unit |
| 12 | `requeueForRetry()` increments retry_count and resets status to queued | unit |

**`worker/__tests__/unit/handlers/token-tracking.test.ts`** (NEW — 6 tests)

| # | Test Case | Type |
|---|-----------|------|
| 13 | `generate-proposal` handler returns `{ data, tokens }` shape | unit |
| 14 | `generate-contract` handler returns `{ data, tokens }` shape | unit |
| 15 | `parse-readme` handler returns `{ data, tokens }` shape | unit |
| 16 | `extract-text` handler returns `{ data }` without tokens | unit |
| 17 | Token values match `message.usage.input_tokens` and `output_tokens` from mock | unit |
| 18 | Handler result `data` field contains expected proposal/contract/readme fields | unit |

**`__tests__/unit/api/jobs-poll.test.ts`** (MODIFY — 4 new tests)

| # | Test Case | Type |
|---|-----------|------|
| 19 | Failed job response includes `error_code` field | unit |
| 20 | Completed job response does NOT include `error_code` | unit |
| 21 | `pollJobUntilDone()` returns `errorCode` from failed job | unit |
| 22 | Retry job shows updated `retry_count` in status check | unit |

### 5A Exit Criteria

- [ ] All 3 AI handlers return `{ data, tokens }` shape
- [ ] `writeResult()` calculates and persists `actual_cost_cents`
- [ ] `error_code` column exists and populated on failed jobs
- [ ] Retry logic works for transient errors, fails fast for billing/auth
- [ ] 22 new tests pass
- [ ] All existing 156 tests still pass (regression)

---

## Sub-Phase 5B: Admin Cost Dashboard

**Goal:** Admin-only dashboard showing AI cost visibility, error distribution, and per-org spend. Gated by platform admin org ID. Customers see nothing.

### 5B-1: Admin API Endpoint

| # | File | Change |
|---|------|--------|
| 1 | `app/api/admin/ai-usage/route.ts` (NEW) | Auth: `requireSession()` + verify `ctx.orgId === PLATFORM_ADMIN_ORG_ID`. Query ALL orgs' jobs using service-role client. Aggregate: total_jobs, total_tokens, total_cost_cents, avg_cost_per_job, by-org breakdown, error_code distribution, by-job_type breakdown. Period filter: 7d, 30d, 90d |

**Admin org gating pattern:**
```typescript
const PLATFORM_ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';
if (ctx.orgId !== PLATFORM_ADMIN_ORG_ID) {
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}
```

### 5B-2: Admin Dashboard Page

| # | File | Change |
|---|------|--------|
| 2 | `app/admin/ai-usage/page.tsx` (NEW) | Gated: redirects non-admin to `/proposals`. Displays: "This month: $X.XX across Y jobs" header card, cost by document type (proposals vs contracts vs readme parses), cost by org, error breakdown (how many jobs failed and why), recent jobs table (last 50 across all orgs with tokens, cost, status, error_code, org name), margin indicator (subscription revenue vs AI spend per org) |

### 5B-3: Admin Navigation

| # | File | Change |
|---|------|--------|
| 3 | `components/PortalHeader.tsx` | Add "Admin" dropdown item visible ONLY when user's org matches `PLATFORM_ADMIN_ORG_ID`. Leverage org_id already loaded via profile useEffect (line 42). Link: `/admin/ai-usage` |

### 5B Tests (12 tests across 3 files)

**`__tests__/unit/api/admin-ai-usage.test.ts`** (NEW — 7 tests)

| # | Test Case | Type |
|---|-----------|------|
| 1 | Returns 401 for unauthenticated requests | unit |
| 2 | Returns 403 for non-admin org | unit |
| 3 | Returns 200 with aggregated cost data for admin org | unit |
| 4 | Period filter: 7d returns only last 7 days of data | unit |
| 5 | Response includes by-org breakdown with org names | unit |
| 6 | Response includes error_code distribution | unit |
| 7 | Response includes by-job_type breakdown (proposals vs contracts vs readme) | unit |

**`__tests__/components/PortalHeader.test.tsx`** (NEW — 3 tests)

| # | Test Case | Type |
|---|-----------|------|
| 8 | Admin nav item visible when org matches PLATFORM_ADMIN_ORG_ID | component |
| 9 | Admin nav item hidden for non-admin orgs | component |
| 10 | Admin nav links to `/admin/ai-usage` | component |

**`__tests__/components/AdminDashboard.test.tsx`** (NEW — 2 tests)

| # | Test Case | Type |
|---|-----------|------|
| 11 | Renders cost summary card with mock data | component |
| 12 | Redirects non-admin org to /proposals | component |

### 5B Exit Criteria

- [ ] Admin API returns aggregated cost data (admin org only, 403 for all others)
- [ ] Admin dashboard renders with real data from jobs table
- [ ] Admin nav visible only for platform admin org
- [ ] Non-admin users see zero admin elements anywhere
- [ ] 12 new tests pass
- [ ] All existing tests still pass (regression)

---

## Sub-Phase 5C: UX Fixes (BUG-008 through BUG-011)

**Goal:** Fix the 4 UX bugs found during Phase 4 production testing, plus the billing upgrade redirect issue.

### 5C-1: Fix Navigation Order (BUG-010)

| # | File | Change |
|---|------|--------|
| 1 | `components/PortalHeader.tsx` (lines 90–106) | Reorder nav buttons: **Services > Clients > Proposals > Contracts > Reports**. Currently: Clients > Proposals > Contracts > Reports > Services |

**Rationale:** The nav should follow the natural workflow and data dependency chain: (1) Define Services you offer, (2) Create Clients who need those services, (3) Generate Proposals for clients, (4) Create Contracts from accepted proposals, (5) Produce Reports on completed work.

### 5C-2: Fix Client Creation in ProposalWizard (BUG-008)

| # | File | Change |
|---|------|--------|
| 2 | ProposalWizard client step | When "Create New Client" is selected, persist the client to the `clients` table via `POST /api/clients` BEFORE advancing the wizard step. Associate the new `client_id` with the proposal payload. Currently, client data appears to be entered but is never persisted to the database. |

### 5C-3: Allow +Service Inside Client Form (BUG-009)

| # | File | Change |
|---|------|--------|
| 3 | `app/clients/[id]/page.tsx` (or client form component) | Add "+Add Service" button next to service dropdown. Opens inline form or modal to create a new service without leaving the client form. After creation, refresh dropdown and auto-select new service. **Critical:** Make services optional — client creation should work with zero services selected. |

### 5C-4: Fix Post-Signup Email Verification Redirect (BUG-011)

| # | File | Change |
|---|------|--------|
| 4 | `app/auth/callback/route.ts` (line 13) | Change redirect from `${origin}/proposals` to `${origin}/login?verified=true`. The `/proposals` route is protected, and the session may not be fully established after code exchange — causing users to get bounced to login immediately. |
| 5 | `app/login/page.tsx` | Check for `?verified=true` query param. Show success toast: "Email verified! Please sign in." |

### 5C-5: Fix Billing Upgrade Redirect

| # | File | Change |
|---|------|--------|
| 6 | `app/settings/billing/page.tsx` (line 134) | Currently "Upgrade" links to `/pricing`. After Stripe checkout completes, verify user returns to `/settings/billing` (not `/proposals`). Check `success_url` in checkout route. |
| 7 | `app/api/billing/checkout/route.ts` | Ensure `success_url` points to `/settings/billing?upgraded=true` (not `/proposals`). Ensure `cancel_url` also returns to `/settings/billing`. |

### 5C Tests (14 tests across 4 files)

**`__tests__/components/PortalHeader.test.tsx`** (ADD to file from 5B — 3 tests)

| # | Test Case | Type |
|---|-----------|------|
| 1 | Nav buttons render in correct order: Services, Clients, Proposals, Contracts, Reports | component |
| 2 | Each nav button navigates to correct route | component |
| 3 | Active tab highlights correctly | component |

**`__tests__/unit/api/auth-callback.test.ts`** (NEW — 3 tests)

| # | Test Case | Type |
|---|-----------|------|
| 4 | Valid code exchanges for session and redirects to `/login?verified=true` | unit |
| 5 | Missing code param redirects to `/login` (no verified param) | unit |
| 6 | Invalid code still redirects to `/login` (graceful failure) | unit |

**`__tests__/components/ClientForm.test.tsx`** (NEW — 5 tests)

| # | Test Case | Type |
|---|-----------|------|
| 7 | Client can be created without selecting any services | component |
| 8 | "+Add Service" button is visible in client form | component |
| 9 | Clicking "+Add Service" opens inline service creation | component |
| 10 | New service appears in dropdown after inline creation | component |
| 11 | Client creation persists to database (mock API call) | component |

**`__tests__/unit/api/billing-checkout.test.ts`** (NEW — 3 tests)

| # | Test Case | Type |
|---|-----------|------|
| 12 | Checkout `success_url` points to `/settings/billing` | unit |
| 13 | Checkout `cancel_url` points to `/settings/billing` | unit |
| 14 | Free plan user can initiate upgrade checkout | unit |

### 5C Exit Criteria

- [ ] Nav order matches: Services > Clients > Proposals > Contracts > Reports
- [ ] Client creation in ProposalWizard persists to database
- [ ] Client can be created without pre-existing services
- [ ] "+Add Service" inline creation works in client form
- [ ] Email verification redirects to `/login?verified=true` with success message
- [ ] Billing upgrade returns to `/settings/billing` after Stripe checkout
- [ ] BUG-008, BUG-009, BUG-010, BUG-011 marked fixed in BUG_TRACKER.md
- [ ] 14 new tests pass
- [ ] All existing tests still pass (regression)

---

## Sub-Phase 5D: Worker Region Move & Smoke Tests

**Goal:** Move worker to `iad` (Virginia, co-located with Supabase us-east-1) and add integration/smoke test suite.

### 5D-1: Worker Region Move

| # | File | Change |
|---|------|--------|
| 1 | `worker/fly.toml` | Change `primary_region = 'ord'` (Chicago) to `primary_region = 'iad'` (Virginia) |
| 2 | Fly.io deployment | `cd worker && fly deploy`. Verify health check passes in iad region. |

**Rationale:** Supabase is in `us-east-1`. Moving worker from `ord` (Chicago) to `iad` (Virginia) reduces DB round-trip latency for every job poll, claim, and result write.

### 5D-2: Integration & Smoke Tests

| # | File | What It Tests |
|---|------|---------------|
| 3 | `__tests__/integration/job-pipeline.test.ts` (MODIFY) | Add retry-related integration tests: job with retry_count < max_retries gets requeued, job at max_retries fails permanently |
| 4 | `__tests__/smoke/production-smoke.test.ts` (NEW) | Manual-trigger smoke tests against production. Documents the end-to-end verification procedure. May be automated with Playwright in Phase 6. |

### 5D Tests (8 tests across 2 files)

**`__tests__/integration/job-pipeline.test.ts`** (MODIFY — 4 new tests)

| # | Test Case | Type |
|---|-----------|------|
| 1 | Job with `retry_count < max_retries` can be requeued to 'queued' status | integration |
| 2 | Job at `max_retries` stays in 'failed' status | integration |
| 3 | `error_code` column persists correctly on failed jobs | integration |
| 4 | `actual_tokens` and `actual_cost_cents` persist on completed jobs | integration |

**`__tests__/smoke/production-smoke.test.ts`** (NEW — 4 tests, documented procedures)

| # | Test Case | Type |
|---|-----------|------|
| 5 | Login with test account succeeds | smoke |
| 6 | Create and generate a proposal (end-to-end) | smoke |
| 7 | Verify generated job has `actual_tokens > 0` and `actual_cost_cents > 0` | smoke |
| 8 | Admin dashboard loads with real data (admin org login) | smoke |

### 5D Exit Criteria

- [ ] Worker running in `iad` region (verify with `fly status`)
- [ ] Latency to Supabase improved (ord → iad, co-located with us-east-1)
- [ ] 8 new tests pass
- [ ] All existing tests still pass (regression)
- [ ] Production smoke test passes end-to-end

---

## Test Summary

| Sub-Phase | New Tests | New Test Files | Modified Test Files |
|-----------|-----------|----------------|---------------------|
| 5A | 22 | 2 | 1 |
| 5B | 12 | 3 | 0 |
| 5C | 14 | 3 | 1 (PortalHeader from 5B) |
| 5D | 8 | 1 | 1 |
| **Total** | **56** | **9** | **3** |

**Total test inventory after Phase 5:** 156 (existing) + 56 (new) = **212 tests**

---

## Files Summary

### Modified Files

| File | Sub-Phase | Customer-Facing? |
|------|-----------|------------------|
| `worker/src/handlers/generate-proposal.ts` | 5A | No |
| `worker/src/handlers/generate-contract.ts` | 5A | No |
| `worker/src/handlers/parse-readme.ts` | 5A | No |
| `worker/src/handlers/extract-text.ts` | 5A | No |
| `worker/src/index.ts` | 5A | No |
| `worker/src/jobs.ts` | 5A | No (error text unchanged) |
| `app/api/jobs/[id]/route.ts` | 5A | No (field added, not displayed) |
| `lib/jobs.ts` | 5A | No |
| `components/PortalHeader.tsx` | 5B + 5C | Admin nav (5B), nav reorder (5C) |
| `app/auth/callback/route.ts` | 5C | Yes (redirect fix) |
| `app/login/page.tsx` | 5C | Yes (verified toast) |
| `app/settings/billing/page.tsx` | 5C | Yes (redirect fix) |
| `app/api/billing/checkout/route.ts` | 5C | No (backend redirect URL) |
| ProposalWizard client step | 5C | Yes (client creation fix) |
| Client form component | 5C | Yes (+service button) |
| `worker/fly.toml` | 5D | No |

### New Files

| File | Sub-Phase | Customer-Facing? |
|------|-----------|------------------|
| Supabase migration 010 | 5A | No |
| `app/api/admin/ai-usage/route.ts` | 5B | Admin only |
| `app/admin/ai-usage/page.tsx` | 5B | Admin only |

---

## Out of Scope (Future Phases)

| Item | Why Out of Scope | Future Phase |
|------|-----------------|--------------|
| Streaming AI responses (SSE) | Requires architecture change to worker pattern. Background job model works well for current scale. | Phase 6+ |
| White-label admin dashboard | Admin dashboard built in 5B is single-tenant. Multi-tenant white-label requires org-scoped admin roles. | Phase 7+ |
| Onboarding wizard | `components/Onboarding.tsx` exists but never rendered. Low priority vs cost visibility. | Phase 6 |
| Redis/caching layer | No performance bottleneck yet. Worker polls every 2s, latency is acceptable. | Phase 6+ |
| Supabase Realtime for job status | Polling works and is simple. Realtime adds complexity for marginal UX improvement. | Phase 6+ |
| Report generation migration to jobs | Reports currently generated client-side. Migration to worker is a nice-to-have. | Phase 6 |
| Anthropic Admin API integration | No credit balance endpoint exists. Usage reporting requires admin API key (`sk-ant-admin...`). Manual monitoring for now. | Phase 6 |
| Playwright E2E test suite | Smoke tests in 5D document procedures. Full Playwright automation deferred. | Phase 6 |

---

## Existing Code to Reuse

| What | Where | How |
|------|-------|-----|
| `writeResult()` token param | `worker/src/jobs.ts:39` | Already accepts `tokens?: { input, output }` — just need callers to pass it |
| `actual_tokens` column | `jobs` table (migration 007) | Already exists, never populated |
| `actual_cost_cents` column | `jobs` table (migration 007) | Already exists, never populated |
| `sanitizeErrorForUser()` | `worker/src/jobs.ts:64` | Already classifies billing/rate_limit/auth — refactor to return code too |
| `message.usage` | All 3 Claude handlers | Already extracted and logged, just not returned |
| Billing page layout | `app/settings/billing/page.tsx` | Reuse card/layout patterns for admin dashboard |
| Usage query pattern | `lib/usage.ts` | Reuse aggregation approach |
| Platform admin org ID | `MEMORY.md` | `00000000-0000-0000-0000-000000000001` |

## Anthropic API Reference

| Resource | Details |
|----------|---------|
| **Pricing** | Claude Sonnet 4.5: $3/1M input tokens, $15/1M output tokens |
| **Admin API** | `/v1/organizations/usage_report/messages` — requires admin key (`sk-ant-admin...`) |
| **Credit balance API** | Does not exist — cannot check programmatically |
| **SDK error types** | `AuthenticationError` (401), `RateLimitError` (429), `BadRequestError` (400), `APIStatusError` (catch-all) |

---

## Execution Order

1. **Pre-Phase 5**: Execute Phase 4 retroactive tests (55 tests from `PHASE4_PRD.md`) — must all pass before any Phase 5 code
2. **Phase 5A**: Token tracking + error classification + retry (22 tests)
3. **Phase 5B**: Admin cost dashboard (12 tests)
4. **Phase 5C**: UX fixes for BUG-008 through BUG-011 (14 tests)
5. **Phase 5D**: Worker region move + smoke tests (8 tests)
6. Update `BUG_TRACKER.md` after each sub-phase
7. User signoff before commit/push (per process rules)

## Definition of Done

- [ ] All 56 new Phase 5 tests pass
- [ ] All 156 existing tests pass (zero regressions)
- [ ] Phase 4 retroactive tests (55) pass
- [ ] `BUG_TRACKER.md` updated: BUG-007 fixed, BUG-008 through BUG-011 fixed
- [ ] `MEMORY.md` updated with Phase 5 history
- [ ] `__tests__/TESTING_STRATEGY.md` updated with new test inventory
- [ ] Worker deployed to `iad` on Fly.io
- [ ] Admin dashboard accessible at `/admin/ai-usage` (admin org only)
- [ ] Production smoke test passes
- [ ] User signoff obtained

---

## Claude Code Execution Prompts

Each sub-phase can be kicked off with these prompts:

**Phase 5A:** "Implement Phase 5A from PHASE5_PRD.md: Wire token tracking in all 3 AI handlers, add error classification with error_code column, and add job retry logic. Write 22 tests first (TDD). Files: worker handlers, worker/src/jobs.ts, worker/src/index.ts, migration 010, app/api/jobs/[id]/route.ts, lib/jobs.ts"

**Phase 5B:** "Implement Phase 5B from PHASE5_PRD.md: Build admin cost dashboard. New API route at /api/admin/ai-usage gated by PLATFORM_ADMIN_ORG_ID. New page at /admin/ai-usage. Add admin nav item to PortalHeader. Write 12 tests first (TDD)."

**Phase 5C:** "Implement Phase 5C from PHASE5_PRD.md: Fix BUG-008 (client creation), BUG-009 (+service in client form), BUG-010 (nav order), BUG-011 (email verification redirect), and billing upgrade redirect. Write 14 tests first (TDD)."

**Phase 5D:** "Implement Phase 5D from PHASE5_PRD.md: Move worker to iad region, add integration tests for retry/cost columns, create smoke test file. Write 8 tests first."
