# Pilot Readiness — Assessment & Phased Plan

**Date:** 2026-06-10
**Status:** PROPOSED — Phase 0 decisions pending (see Decision Register)
**Owner:** Damara
**Sources:** Full codebase sweep (app/, lib/, components/, worker/, boots-brain/, __tests__/, e2e/, .github/, docs/), Supabase advisors for project `gqqzaphchpedaczatonq`, open GitHub issues/PRs, and `docs/handoffs/*` as of 2026-06-10.

---

## 1. Verdict

The core loop — **create proposal (7 paths) → edit → publish → buyer signs on public link → buyer pays Stripe deposit** — is wired end-to-end, idempotent, rate-limited, tenant-isolated, and covered by ~1,250 unit/integration tests plus Playwright smoke tests that run against production on every deploy. That spine is pilot-grade.

What is **not** real yet: standalone contract signing, seller→buyer invoicing, and discovery-call scheduling do not exist in code, although the landing page promises them. And three reliability/cost gaps in the worker/brain layer (stuck jobs, unbounded AI spend, stop-that-doesn't-abort) are the true pilot blockers — they are the failure modes that burn money or strand a real user on an infinite spinner.

**Strategy: shrink the pilot promise to match the spine that works, spend ~2–3 weeks hardening that spine, and defer the missing legs rather than building them under pilot pressure.**

---

## 2. What was built right (keep, don't churn)

| Area | Evidence |
|---|---|
| Proposal publish → sign → deposit | Publish snapshots branding + deposit policy, defensive money parsing, slug dedupe (`app/api/proposals/[id]/publish`). Public sign: zod + rate limit + 409 on double-sign + audit log + signed-PDF render job. Deposit: fail-closed gate sequence, Stripe Connect destination charges, idempotent intent resume. Webhook: signature verification + `stripe_webhook_events` dedup. |
| Safety net | 1,046 app tests + 206 worker tests + brain pytest modules; dedicated IDOR/SSRF/XSS/mass-assignment suites; RLS tenant-isolation tests against a real database; CI blocks on lint/typecheck/test/build/`npm audit`; Husky blocks secrets, `.env`, build-bypass flags; post-deploy smoke tests hit prod. |
| Multi-tenancy | Fail-closed proxy/middleware, `requireSession()` org scoping, RLS via `active_org_id()`/`has_role()`, single `SafeHtml` sanitization path, sanitized client-facing errors. |
| Brain pipeline | SSRF validation (metadata IPs, RFC-1918, `.internal`), fail-closed `BRAIN_API_SECRET` in prod, Researcher→Strategist→Writer→Reviewer with resume-from-step, tiered models (~$0.06–0.10/proposal). |
| Worker | `FOR UPDATE SKIP LOCKED` claiming, 120s hard timeout, three-level kill switch (global/org/job), cancellation polling, sanitized errors, per-job token + cost tracking with admin usage view. |
| Institutional memory | Handoffs, schema playbook, and post-mortems are complete enough to reconstruct every in-flight phase. |

---

## 3. Gap map

### 3.1 Product promise vs. shipped product

| Leg | State |
|---|---|
| Proposal create/edit/publish | ✅ Real (V1 editor; V2 behind `NEXT_PUBLIC_PROPOSAL_EDITOR_V2`, incomplete) |
| Public sign + deposit | ✅ Real, tested |
| Standalone contract sign/pay | ❌ `/c/[slug]` is read-only; no public sign/pay endpoints |
| Invoice the client | ❌ Absent. `invoices` table is Boots' own SaaS billing, not seller→buyer invoicing |
| Discovery call scheduled | ❌ No scheduling code; no post-deposit trigger |

Landing page claims "automated client onboarding, triggered the moment a deposit clears" — that trigger does not exist. Scope decision, not bug.

### 3.2 Reliability & cost (the true pilot blockers)

1. **Stuck jobs are never recovered.** Worker dies mid-job → row stays `running` forever → infinite spinner. No janitor for stale `claimed_at`. Brain-side: failure sets `proposals.brain_status='failed'` but never updates `agent_runs`, so the UI can poll a dead run forever.
2. **Spend bounded by job count, not dollars.** Tier limits cap proposals/month; nothing caps tokens/spend; no alerts. `POST /api/brain/stop/[id]` marks status but does not abort the in-flight pipeline — tokens keep burning to the 300s ceiling.
3. **Retries have zero backoff.** Rate-limited jobs re-hammered every 2s.

### 3.3 Security pre-flight (posture good; short list)

- Confirm Upstash Redis configured in prod (in-memory rate limiting doesn't hold across serverless instances).
- Verify `PLATFORM_ADMIN_ORG_ID` provisioning; `/api/admin/*` use service-role with no rate limit/pagination — tighten.
- `POST /api/jobs` accepts arbitrary `job_type` without zod/org validation — worst single route.
- Public slug entropy is low — enumeration risk (published docs only, but raise to 12+ chars).
- Supabase advisors: 7 tables with RLS enabled but **zero policies** (`document_share_links`, `document_signatures`, `document_versions`, `signature_events`, `signature_requests`, `invite_codes`, `rfp_compliance_reviews`). Deny-by-default (nothing leaks) — verify intentionally service-role-only vs. silently dead features.

### 3.4 Schema debt (issue #237, still open)

Invoices unlinked to subscriptions/contracts/proposals; money/dates as text (64/64 proposals non-ISO dates); Stripe subscription identity duplicated in `organizations` + `subscriptions`; duplicate index on `invoices`; ~30 unindexed FKs. Strictly harder to fix as customer data accumulates; phased SQL already drafted in #237.

### 3.5 Half-finished migrations & known traps

- Sections-array migration parked mid-flight: Phase 4b editor incomplete + flagged off; 28 stale brain rows block the Phase 4c read flip.
- **Skills v2 is a silent no-op**: portal sends skill payload; brain never reads it. Trust-breaker if users believe skills work.
- Spine-3 findings approve/reject buttons regression — undiagnosed (`docs/handoffs/spine-3-shipped-trust-surface-regressions.md`).
- Upload Docs flagged off at PR 1 of 5.

### 3.6 Ops readiness

No incident/kill-switch/stuck-job/backup runbooks; no alerting (dead brain = silent job failures while health checks stay green; no spend or webhook-latency alerts); request IDs don't propagate portal→worker→brain.

---

## 4. Phased plan

### Phase 0 — Lock the pilot promise (decisions, ~0 code)

Pilot what's real: **"AI-researched proposal → client signs → deposit collected."**

- Treat the published proposal as the signable agreement (contracts stay internal documents).
- Invoicing manual (or Stripe Invoicing) for pilot.
- Close the scheduling leg with a cheap seam: post-deposit email containing the seller's Calendly/Cal.com link, triggered from the already-working `payment_intent.succeeded` webhook (~1 day vs. ~1 month for native scheduling).
- Edit landing copy to match (it already half-admits this: "standalone contracts are next").

### Phase 1 — Make the engine trustworthy (~1 week)

**PR 1 — `fix/job-reliability`** (one logical change: *jobs always reach a terminal state*)

- Stuck-job janitor: worker-side sweep (every ~60s) resets jobs `running` with `claimed_at < now() − 10 min` → `queued` if retries remain, else `failed` with `error_code='orphaned'`. (10 min ≫ 120s job ceiling — safe.)
- Exponential retry backoff: add `retry_available_at` to `jobs`; requeue sets `min(2^retry_count × 2s, 120s)`; claim RPC filters on it. **Migration — SQL shown to Damara before execution, per protocol.**
- Brain failure propagation: when `brain_status='failed'` is written, also terminal-state the matching `agent_runs` row.
- Admin escape hatch: `POST /api/admin/jobs/reset-stuck` (validated, rate-limited).
- Worker startup validation: ping `BOOTS_BRAIN_URL/health` with `BRAIN_API_SECRET`; classify 401 as `auth` (non-retryable), not `network`.

**PR 2 — `feat/spend-guard`**

- `organizations.ai_spend_limit_cents` (nullable; default derived from tier). **Migration — same approval protocol.**
- Enforce at job creation: current-month sum of `jobs.actual_cost_cents` + estimate ≤ cap, else 402-style friendly rejection.
- 80% threshold alert (email to org owner; Resend already a dependency).
- Make stop real: brain poll loop checks for cancellation between pipeline stages (Context→Research→Strategist→Writer→Reviewer) and aborts; portal `brain/stop` sets the flag it checks.

**Pre-flight confirmations (no code):** Upstash env vars present in Vercel prod; `PLATFORM_ADMIN_ORG_ID` verified.

### Phase 2 — Prove the loop, close the seams (~1 week)

- Playwright e2e: create → publish → sign → deposit (Stripe test mode) — the highest-value missing test.
- Manual full run against real Stripe test mode (webhook → `deposits` row → `deposit_paid_at` verified).
- Post-deposit email + scheduling link (Phase 0 seam) wired from `payment_intent.succeeded`.
- Skills v2: park (hide UI) **or** finish (brain reads payload, ~1–2 days) — Decision D4.
- Diagnose/fix Spine-3 findings approve/reject buttons.
- Close `POST /api/jobs` validation hole (zod allowlist of job types + org scoping).

### Phase 3 — Pilot operations (~3–4 days, parallelizable)

- Four one-page runbooks in `docs/runbooks/`: incident response, kill switch, stuck jobs, backup/restore.
- Sentry alerts: job-failure rate, brain unreachable, webhook latency, Anthropic 401 spike.
- Request-ID propagation portal→worker→brain (extend PR #366 work).
- Schema cleanup: issue #237 Phases 1–4 (subscription dedupe, invoice FKs, one-sub-per-org constraint) while the dataset is small. Playbook co-edit required in same PR.
- Pilot cohort: 3–5 hand-picked orgs, manually provisioned; weekly review of `/admin/ai-usage`.

### Explicitly deferred (post-pilot, fed by real usage)

V2 editor + sections read flip (Phases 4b/4c/5) · Upload Docs PRs 2–5 · Spine 4–6 · standalone contract signing · native invoicing · native scheduling · text→typed column migration (#237 Phase 6) · CodeQL.

---

## 5. Decision Register (Damara)

| # | Decision | Options | Recommendation |
|---|---|---|---|
| D1 | Pilot scope | (a) proposal-as-agreement + manual invoicing + scheduling-link seam; (b) hold pilot for full chain | **(a)** |
| D2 | Landing copy | (a) reword invoice/onboarding-automation claims now; (b) build minimal versions first | **(a)**, with the Phase 0 email seam making the onboarding claim true |
| D3 | PR E onboarding handoff | Buyer name source · signed-PDF render timing · portal link target (see `docs/handoffs/pr-deposit-capture-shipped-next-onboarding-handoff.md`) | Decide during Phase 2 |
| D4 | Skills v2 | (a) finish brain integration (~1–2 days); (b) hide feature until post-pilot | Either — silent no-op is the only unacceptable state |
| D5 | Phase 4b editor | 3 design questions open (serif, AI co-pilot surface, cover-as-section) + abandoned local branch | Park until post-pilot unless pilot feedback demands it |

---

## 6. Pilot exit criteria (how we know we're ready)

- [ ] Zero jobs stuck >15 min in `running` across a full week (janitor live)
- [ ] Per-org spend cap enforced + alert verified with a test org
- [ ] Stop button aborts an in-flight generation (verified token cutoff)
- [ ] Full-chain e2e green in CI; manual Stripe test-mode run documented
- [ ] Post-deposit email lands with scheduling link
- [ ] Runbooks merged; Sentry alerts firing on synthetic failures
- [ ] Skills v2 either real or hidden; Spine-3 approval buttons working
- [ ] Landing copy matches shipped capability
- [ ] Issue #237 Phases 1–4 applied + schema playbook updated

---

## 7. Tracking

Phase issues on GitHub (created alongside this doc): Phase 0/1/2/3 each have a tracking issue with the task checklists above. Related pre-existing issues: #237 (schema), #153 (sanitization hardening), #30 (onboarding cookie gating), #228 (worker test hygiene).
