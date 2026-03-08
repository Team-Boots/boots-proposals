# Boots Proposals — Full Code Audit PRD

**Date:** 2026-03-07
**Author:** Claude Opus 4.6 (code review audit)
**Repository:** BootsAgentAI/boots-proposals
**Scope:** Security, code quality, architecture — full codebase
**Purpose:** Detailed root-cause analysis and fix instructions for agent team

---

## How to Use This Document

Each finding includes:
- **What:** The issue
- **Where:** Exact file and line numbers
- **When it broke:** The commit that introduced or missed the fix
- **Root cause:** Why it happened
- **How to fix:** Step-by-step instructions
- **Acceptance criteria:** How to verify the fix

Findings are ordered by priority. Fix CRITICAL and HIGH before the pilot.

---

## CRITICAL-1: IDOR on `/api/jobs/[id]` — Cross-Tenant Data Exposure

### What
Any authenticated user can read or cancel any other org's jobs by guessing/enumerating UUIDs. The job result contains full AI-generated proposal and contract content.

### Where
- `app/api/jobs/[id]/route.ts` — GET handler, line ~20
- `app/api/jobs/[id]/cancel/route.ts` — POST handler, line ~15

### When it broke
**Commit `672b3a5` (Phase 2: Docker worker for 60-second proposals, Feb 7 2026)**
The jobs API was introduced as part of the worker pipeline. The query was written as `.eq('id', id)` without org scoping. Every other CRUD route (proposals, contracts, clients, services, reports) correctly includes `.eq('org_id', ctx.orgId)` — this one was simply missed during the Phase 2 buildout.

### Root cause
The `jobs` table was treated as an internal worker table, but it's exposed via a client-facing API route. The developer applied org scoping to all "primary" entity routes but overlooked the jobs route because it was conceived as a polling endpoint for the user's own job. However, nothing in the code enforces that the requesting user owns the job.

### How to fix

**File: `app/api/jobs/[id]/route.ts`**
```typescript
// BEFORE (line ~20):
const { data: job, error } = await supabase
  .from('jobs')
  .select('id, status, result, error, error_code, retry_count')
  .eq('id', id)
  .single();

// AFTER:
const { data: job, error } = await supabase
  .from('jobs')
  .select('id, status, result, error, error_code, retry_count')
  .eq('id', id)
  .eq('org_id', ctx.orgId)
  .single();
```

**File: `app/api/jobs/[id]/cancel/route.ts`**
Apply the same `.eq('org_id', ctx.orgId)` to the update query.

### Acceptance criteria
- Requesting a job ID belonging to another org returns 404 (not 200 with data)
- Existing unit tests still pass
- Add a test: authenticated user A cannot read user B's job

---

## CRITICAL-2: Draft Contracts/Reports Publicly Accessible via Slug

### What
The public share pages for contracts (`/c/[slug]`) and reports (`/r/[slug]`) do not filter by publish status. Any draft that has a slug assigned is viewable by anyone on the internet — no auth required. This can leak pricing, client names, and business terms.

The proposals page (`/p/[slug]`) correctly filters `.eq('status', 'published')`.

### Where
- `app/c/[slug]/page.tsx` — Supabase query, line ~17
- `app/r/[slug]/page.tsx` — Supabase query, line ~17

### When it broke
**Commit `d434038` (Add full Boots Portal, Feb 7 2026) and `1918a2a` (Add proposal-to-contract pipeline)**
These pages were written in the initial portal buildout. The proposal share page was later hardened with a status filter during Phase 1 security work (`9ce3fe9`), but the contract and report pages were never updated to match. The inconsistency was introduced when the proposals page was fixed but the same fix was not applied to contracts and reports.

### Root cause
The publish flow for proposals was built first and properly secured. When contracts and reports were added later, the share pages were copy-pasted from an earlier version of the proposals page (before the status filter was added). No automated test covers "draft documents should not be publicly accessible."

### How to fix

**File: `app/c/[slug]/page.tsx`**
```typescript
// BEFORE:
const { data, error } = await supabase
  .from('contracts')
  .select('*')
  .eq('slug', slug)
  .single();

// AFTER:
const { data, error } = await supabase
  .from('contracts')
  .select('*')
  .eq('slug', slug)
  .eq('status', 'sent')  // only show published/sent contracts
  .single();
```

**File: `app/r/[slug]/page.tsx`**
```typescript
// BEFORE:
const { data, error } = await supabase
  .from('reports')
  .select('*')
  .eq('slug', slug)
  .single();

// AFTER:
const { data, error } = await supabase
  .from('reports')
  .select('*')
  .eq('slug', slug)
  .eq('status', 'published')
  .single();
```

Also update `generateMetadata` in both files to include the same status filter.

### Acceptance criteria
- Visiting `/c/[slug]` for a draft contract returns 404
- Visiting `/r/[slug]` for a draft report returns 404
- Published contracts and reports still render correctly
- Add test: draft document with slug returns not found on public page

---

## HIGH-1: Infinite Retry Loop in Worker

### What
When a job hits a transient error (rate limit, timeout, network), the worker calls `requeueForRetry()` which sets the job back to `queued` — but never increments `retry_count`. Since the retry guard checks `job.retry_count < job.max_retries` (0 < 2), the condition is always true. The job retries forever, burning API credits.

### Where
- `worker/src/jobs.ts` — `requeueForRetry()` function, lines 139-152
- `worker/src/index.ts` — retry guard, line ~136

### When it broke
**Commit `aa4b8bd` (Phase 5A — token tracking, error classification & job retry, Feb 13 2026)**
This is the commit that introduced the retry system. The `retry_count` column was added to the database, `max_retries` was set to 2 on job creation, and the retry guard was written — but `requeueForRetry()` was written without the increment. The `retry_count` is only read and logged, never written back.

### Root cause
The migration added the `retry_count` column with a default of 0, and the API routes set `max_retries: 2`. But the `requeueForRetry()` function only resets `status` and `started_at` — it does not include `retry_count` in the update. The developer likely intended to use a database-level increment but forgot to add it. The unit tests for retry (`worker/__tests__/unit/jobs.test.ts`) mock Supabase and verify `shouldRetry()` returns correct booleans, but do not assert that `retry_count` is incremented in the database.

### How to fix

**File: `worker/src/jobs.ts`, function `requeueForRetry()`**
```typescript
// BEFORE (line 139-152):
export async function requeueForRetry(jobId: string) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'queued',
      started_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);

// AFTER:
export async function requeueForRetry(jobId: string, currentRetryCount: number) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'queued',
      started_at: null,
      retry_count: currentRetryCount + 1,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
```

**File: `worker/src/index.ts`** — update the call site to pass `job.retry_count`:
```typescript
await requeueForRetry(job.id, job.retry_count);
```

### Acceptance criteria
- After a transient error, `retry_count` increments to 1, then 2
- On the 3rd transient error (retry_count === 2, max_retries === 2), the job is marked `failed` instead of requeued
- Unit test: verify `retry_count` is included in the Supabase update payload

---

## HIGH-2: Services PUT — Mass Assignment Vulnerability

### What
The `PUT /api/services/[id]` route strips `id`, `org_id`, `created_at`, `updated_at` from the request body but passes all remaining fields directly to Supabase. An attacker could set unintended columns.

### Where
- `app/api/services/[id]/route.ts` — PUT handler, line ~40

### When it broke
**Commit `d434038` (Add full Boots Portal, Feb 7 2026)**
The services route was part of the initial portal build. The proposals and contracts routes were later hardened with `MUTABLE_FIELDS` allowlists during Phase 3 security work, but the services route was never updated.

### Root cause
Inconsistency — the allowlist pattern was added to proposals and contracts during security hardening but services and reports were missed.

### How to fix

**File: `app/api/services/[id]/route.ts`**
```typescript
// Add at top of file:
const MUTABLE_FIELDS = new Set([
  'name', 'description', 'price', 'price_unit', 'category',
  'is_active', 'sort_order',
]);

// In PUT handler, replace the destructure with:
const body = await request.json();
const updateData: Record<string, unknown> = {};
for (const [key, value] of Object.entries(body)) {
  if (MUTABLE_FIELDS.has(key)) updateData[key] = value;
}
if (Object.keys(updateData).length === 0) {
  return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
}
```

Verify the allowed field names against the actual database schema.

### Acceptance criteria
- Sending `{ "org_id": "attacker-org" }` in the PUT body does not change the org_id
- Sending valid fields still updates correctly
- Add test: extra fields in PUT body are silently ignored

---

## HIGH-3: Reports PUT — Mass Assignment Vulnerability

### What
Same issue as HIGH-2 but for reports.

### Where
- `app/api/reports/[id]/route.ts` — PUT handler, line ~62

### When it broke
**Commit `d434038` (initial portal) — never hardened**

### How to fix
Same pattern as HIGH-2. Add a `MUTABLE_FIELDS` allowlist. Likely fields:
```typescript
const MUTABLE_FIELDS = new Set([
  'title', 'client_name', 'client_id', 'report_type',
  'executive_summary', 'sections', 'findings', 'recommendations',
  'notes', 'protocol_text',
]);
```

### Acceptance criteria
Same as HIGH-2 but for the reports endpoint.

---

## HIGH-4: Supabase Error Messages Leaked to Clients

### What
30+ API routes return `{ error: error.message }` from raw Supabase errors. These can contain table names, column names, constraint names, and RLS policy details — helping attackers map the database.

### Where
Every route that does:
```typescript
if (error) return NextResponse.json({ error: error.message }, { status: 500 });
```

Key files: `app/api/proposals/route.ts`, `app/api/proposals/[id]/route.ts`, `app/api/contracts/route.ts`, `app/api/clients/route.ts`, `app/api/services/route.ts`, `app/api/reports/route.ts`, `app/api/billing/route.ts`, `app/api/team/route.ts`, and all sub-routes.

### When it broke
**Commit `d434038` (initial portal, Feb 7 2026)**
This pattern was established in the first commit and never refactored. The auth routes (`app/api/auth/*`) were properly hardened later to return generic messages, but the CRUD routes were not.

### Root cause
The initial build prioritized shipping speed. Error handling was copy-pasted across routes with raw Supabase errors. The auth security hardening in Phase 3 (`787ac49`) fixed auth routes but did not sweep CRUD routes.

### How to fix

**Create `lib/api-error.ts`:**
```typescript
import { PostgrestError } from '@supabase/supabase-js';

export function safeError(error: PostgrestError, fallback = 'An error occurred') {
  console.error('[API]', error.message, error.details, error.hint);
  return fallback;
}
```

**Then in each route, replace:**
```typescript
// BEFORE:
return NextResponse.json({ error: error.message }, { status: 500 });

// AFTER:
return NextResponse.json({ error: safeError(error) }, { status: 500 });
```

### Acceptance criteria
- No API response contains Supabase table/column names in error messages
- Errors are logged server-side (visible in Vercel logs / Sentry)
- Existing error-handling tests still pass

---

## HIGH-5: In-Memory Rate Limiter Ineffective on Vercel Serverless

### What
The rate limiter uses a `Map` in process memory. On Vercel, each serverless invocation may get a fresh instance — counters reset on cold starts and are not shared across instances. If Cloudflare is not configured as primary rate limiter, auth and AI endpoints are unprotected.

### Where
- `lib/rate-limit.ts` — entire file

### When it broke
**Commit `9636611` (production readiness — security, rate limiting)**
The rate limiter was intentionally built as in-memory with a comment acknowledging the limitation (`9cd8fdc`). It was designed as defense-in-depth behind Cloudflare. The issue is not that the code is wrong — it's that the Cloudflare dependency is undocumented and unverified.

### Root cause
Architectural gap — the rate limiter works in dev and in Docker (persistent process), but not on Vercel serverless. The comment says "Primary rate limiting is handled by Cloudflare" but there's no startup check or CI verification that Cloudflare rules are actually configured.

### How to fix (choose one)

**Option A (quick — verify Cloudflare):**
- Confirm Cloudflare WAF rate-limit rules are active for `/api/auth/*`, `/api/brain/generate`, `/api/chat`
- Document the Cloudflare rules in `docs/` or `PLAYBOOK.md`
- Add a note to the deployment checklist

**Option B (proper — distributed rate limiting):**
- Replace the in-memory `Map` with Vercel KV or Upstash Redis
- ~30 min of work, same API surface, works across all instances
- Upstash has a free tier that covers pilot-scale traffic

### Acceptance criteria
- Either: Cloudflare rules documented and verified active
- Or: Rate limiter uses a distributed store and works across cold starts

---

## HIGH-6: `claim_next_job()` RPC Default May Exclude Job Types

### What
The initial migration sets `claim_next_job()` default parameter to `ARRAY['generate_proposal', 'parse_readme']`. A later migration (`de1b0fa`) added `extract_text`, but `generate_contract` may not be in the default. If the worker calls `claim_next_job()` without arguments, contract generation jobs stay in `queued` forever.

### Where
- `supabase/migrations/20260207141954_create_proposals_table.sql` — line ~710
- Migration `de1b0fa` — added `extract_text`

### When it broke
**Commit `6d099ec` (Phase 3.3: Stripe integration, billing)**
Contract generation was added as a job type but the `claim_next_job()` default was not updated in the same commit. A later commit added `extract_text` but there's no evidence `generate_contract` was ever added.

### Root cause
The CLAUDE.md documents this exact pattern: "Adding a new job type requires THREE changes: CHECK constraint, `claim_next_job()` RPC default, worker switch statement." The worker switch statement was added, but the RPC default may have been missed.

### How to fix
**Step 1:** Check the live database:
```sql
SELECT prosrc FROM pg_proc WHERE proname = 'claim_next_job';
```
If the default parameter array does not include `generate_contract`, create a migration:

```sql
CREATE OR REPLACE FUNCTION claim_next_job(
  allowed_types text[] DEFAULT ARRAY['generate_proposal', 'parse_readme', 'extract_text', 'generate_contract']
) ...
```

### Acceptance criteria
- `SELECT * FROM claim_next_job()` with no args returns `generate_contract` jobs
- Contract generation works end-to-end

---

## HIGH-7: Worker Has No CI/CD Deployment

### What
The GitHub Actions deploy workflow deploys the brain service when `boots-brain/**` changes, and Vercel auto-deploys the frontend. But the worker (`worker/`) has no deployment automation. Worker code merged to main requires manual `flyctl deploy`.

### Where
- `.github/workflows/deploy.yml` — no `deploy-worker` job

### When it broke
**Always** — the worker deployment was never automated. The brain deployment was added in the deploy workflow, but the worker was always manually deployed.

### Root cause
The worker was developed as a local Docker container first (`672b3a5`) and deployed to Fly.io manually. When CI/CD was set up, only the brain service got a deploy job because it was in a separate directory with its own workflow trigger.

### How to fix
Add a `deploy-worker` job to `.github/workflows/deploy.yml`:
```yaml
deploy-worker:
  if: contains(github.event.head_commit.modified, 'worker/')
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4
    - uses: superfly/flyctl-actions/setup-flyctl@master
    - run: cd worker && flyctl deploy --remote-only
      env:
        FLY_API_TOKEN: ${{ secrets.FLY_API_TOKEN }}
```

Or use path filtering like the brain job.

### Acceptance criteria
- Pushing changes to `worker/**` on main triggers automatic deployment to Fly.io
- Manual deployment still works as a fallback

---

## MEDIUM-1: No Rate Limiting on Report Generation AI Calls

### What
`/api/reports/[id]/generate` and `/api/reports/[id]/parse-protocol` call the Anthropic API directly (up to 8000 tokens per call) without rate limiting. An attacker with a valid session could rapidly trigger expensive AI calls.

### Where
- `app/api/reports/[id]/generate/route.ts`
- `app/api/reports/[id]/parse-protocol/route.ts`

### When it broke
**Commit `07dbf69` (pilot readiness fixes)**
These routes were added after the rate-limiting infrastructure was built. The `brain/generate` route has rate limiting; these do not.

### How to fix
Add at the top of each route handler:
```typescript
const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
const rl = checkRateLimit(ip, 'report-generate', RATE_LIMITS.aiGeneration);
if (!rl.allowed) {
  return NextResponse.json(
    { error: 'Too many requests. Please try again shortly.' },
    { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
  );
}
```

---

## MEDIUM-2: Password Change Doesn't Require Current Password

### What
`PUT /api/profile/password` accepts only the new password. If an attacker gains temporary session access (XSS, shared computer), they can lock out the real user permanently.

### Where
- `app/api/profile/password/route.ts`

### When it broke
**Commit `c8c5fb8` (Add General Settings page)**
The password change feature was built without a current-password verification step.

### How to fix
```typescript
// Add to the handler before updateUser:
const { password, current_password } = body;
if (!current_password) {
  return NextResponse.json({ error: 'Current password is required' }, { status: 400 });
}
const { error: verifyError } = await supabase.auth.signInWithPassword({
  email: ctx.email,
  password: current_password,
});
if (verifyError) {
  return NextResponse.json({ error: 'Current password is incorrect' }, { status: 403 });
}
```

Update the frontend settings page to include a "Current Password" input field.

---

## MEDIUM-3: `/api/jobs` POST Bypasses Tier Limits

### What
The generic `/api/jobs` POST endpoint accepts `generate_proposal` as a job type but does not call `checkLimit()`. The dedicated `/api/generate-proposal` route enforces limits. If any client code uses the generic endpoint, it bypasses tier enforcement.

### Where
- `app/api/jobs/route.ts` — POST handler

### When it broke
**Commit `672b3a5` (Phase 2: Docker worker)**
The generic jobs endpoint was the original way to create jobs. The dedicated `generate-proposal` route was added later with limit checks, but the generic endpoint was never deprecated or secured.

### How to fix
Either:
- **Option A:** Add `checkLimit()` calls to the generic jobs endpoint for each job type
- **Option B (recommended):** Remove the generic POST endpoint entirely and require all job creation to go through dedicated routes (`/api/generate-proposal`, `/api/generate-contract`, etc.)

---

## MEDIUM-4: `/api/track` — Unauthenticated, No Rate Limit, Admin Client

### What
The tracking endpoint is public (called from shared proposal viewer pages), has no rate limiting, and uses `supabaseAdmin()` which bypasses all RLS. An attacker could spam millions of `page_views` rows.

### Where
- `app/api/track/route.ts`
- `app/api/track/[id]/route.ts`

### How to fix
Add rate limiting:
```typescript
const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
const rl = checkRateLimit(ip, 'track', { windowMs: 60_000, maxRequests: 60 });
if (!rl.allowed) return NextResponse.json({ ok: false }, { status: 429 });
```

---

## MEDIUM-5: Duplicate/Conflicting Plan Limits

### What
`lib/tier-limits.ts` says free tier gets `max_proposals: 10, max_clients: 5`. `lib/types.ts` says `proposals: 5, storage_mb: 100`. Two sources of truth with different values.

### Where
- `lib/tier-limits.ts`
- `lib/types.ts` (PLAN_LIMITS export, line ~589)

### How to fix
Delete the `PLAN_LIMITS` export from `lib/types.ts` and ensure all code imports from `lib/tier-limits.ts`. Search for any imports of `PLAN_LIMITS` and update them.

---

## MEDIUM-6: Duplicate Security Headers

### What
`vercel.json` and `next.config.ts` both define `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy`. Duplicate headers can cause unpredictable browser behavior.

### Where
- `vercel.json` — headers array
- `next.config.ts` — `async headers()`

### How to fix
Remove the headers block from `vercel.json` entirely. Keep all security headers in `next.config.ts` which is the more complete and maintainable location.

---

## MEDIUM-7: `vercel.json` References Non-Existent Route

### What
`vercel.json` sets `maxDuration: 60` for `app/api/reports/generate/route.ts` — but that file doesn't exist. The actual route is `app/api/reports/[id]/generate/route.ts`. The timeout override is silently ignored.

### Where
- `vercel.json` — functions config

### How to fix
```json
"app/api/reports/[id]/generate/route.ts": { "maxDuration": 60 }
```

---

## BUG-1: Stale Closure in BootsChatPanel Generate Action

### What
When the chat triggers proposal generation, it reads the `extracted` state variable captured at closure time — not the value just set by `setExtracted()`. This means the final compiled notes may be missing the latest extracted data.

### Where
- `components/BootsChatPanel.tsx` — line ~226

### When it broke
**Commit `87ad9ba` (feat: add BootsChatPanel component)**
This was present from the initial implementation.

### How to fix
```typescript
// BEFORE (line ~226):
const finalExtracted = { ...extracted, ...(data.extracted || {}) };

// AFTER — use the data directly, don't rely on stale state:
const finalExtracted = { ...extracted };
if (data.extracted) {
  Object.assign(finalExtracted, data.extracted);
}
// Or better: compute from the setExtracted updater's return value
```

The cleanest fix is to restructure so that `onGenerate` receives the merged value from inside the `setExtracted` updater callback.

---

## BUG-2: `request.json()` Not Try/Caught in 7 API Routes

### What
Sending malformed JSON to these routes causes an unhandled exception and a raw 500 error (potentially leaking stack trace info).

### Where
- `app/api/proposals/route.ts` POST
- `app/api/proposals/[id]/route.ts` PUT
- `app/api/clients/route.ts` POST
- `app/api/contracts/route.ts` POST
- `app/api/billing/checkout/route.ts` POST
- `app/api/chat/route.ts` POST
- `app/api/generate-proposal/route.ts` POST

### How to fix
Wrap each `request.json()` call:
```typescript
let body: Record<string, unknown>;
try {
  body = await request.json();
} catch {
  return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
}
```

Or create a shared helper in `lib/api-helpers.ts`:
```typescript
export async function parseJsonBody(request: NextRequest) {
  try {
    return { data: await request.json(), error: null };
  } catch {
    return { data: null, error: NextResponse.json({ error: 'Invalid request body' }, { status: 400 }) };
  }
}
```

---

## LOW-1: PortalHeader Dropdown Never Closes on Outside Click

### Where
`components/PortalHeader.tsx` — line ~141

### How to fix
Add a `useEffect` with a click-outside listener when `dropdownOpen` is true.

---

## LOW-2: Missing `aria-label` on Icon-Only Buttons

### Where
`ContractEditor.tsx`, `ProposalEditor.tsx`, `PortalHeader.tsx`, `BootsChatPanel.tsx`

### How to fix
Add `aria-label="..."` to all icon-only `<button>` elements.

---

## LOW-3: `supabaseAdmin()` Uses Non-Null Assertion

### Where
`lib/supabase.ts` — line ~58

### How to fix
```typescript
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return createClient(getSupabaseUrl(), key);
}
```

---

## LOW-4: Health Endpoint Uses Wrong Supabase Client

### Where
`app/api/health/route.ts`

### How to fix
Replace `createBrowserClient()` with `createSupabaseServer()`.

---

## LOW-5: Both `dompurify` and `isomorphic-dompurify` Installed

### Where
`package.json` — dependencies

### How to fix
```bash
npm uninstall dompurify @types/dompurify
```
Only `isomorphic-dompurify` is used (in `lib/sanitize.ts`).

---

## CSP Fix (Already Shipped)

**PR #20** (`fix/csp-policy-violations`) addresses all Content-Security-Policy violations visible in the browser console. This has been pushed and is awaiting Vercel preview deployment.

Changes: `font-src`, `style-src`, `script-src`, `img-src`, `frame-src`, `connect-src` updated to include Google Fonts, Stripe, Vercel toolbar, and Speed Insights.

---

## Summary Checklist

| # | Priority | Issue | Est. Effort |
|---|----------|-------|-------------|
| CRITICAL-1 | CRITICAL | IDOR on jobs endpoints | 15 min |
| CRITICAL-2 | CRITICAL | Draft contracts/reports public | 15 min |
| HIGH-1 | HIGH | Infinite retry loop | 15 min |
| HIGH-2 | HIGH | Services PUT mass assignment | 20 min |
| HIGH-3 | HIGH | Reports PUT mass assignment | 20 min |
| HIGH-4 | HIGH | Supabase errors leaked | 45 min |
| HIGH-5 | HIGH | Rate limiter ineffective | 30 min (verify) or 2 hr (replace) |
| HIGH-6 | HIGH | claim_next_job default | 15 min (verify) |
| HIGH-7 | HIGH | Worker CI/CD missing | 30 min |
| MEDIUM-1 | MEDIUM | Report gen no rate limit | 10 min |
| MEDIUM-2 | MEDIUM | Password change no current pw | 30 min |
| MEDIUM-3 | MEDIUM | Generic jobs bypasses limits | 20 min |
| MEDIUM-4 | MEDIUM | Track endpoint abuse | 10 min |
| MEDIUM-5 | MEDIUM | Duplicate plan limits | 15 min |
| MEDIUM-6 | MEDIUM | Duplicate security headers | 5 min |
| MEDIUM-7 | MEDIUM | vercel.json wrong route path | 5 min |
| BUG-1 | BUG | Stale closure in chat panel | 20 min |
| BUG-2 | BUG | request.json() unhandled | 30 min |
| LOW-1 | LOW | Dropdown click-outside | 15 min |
| LOW-2 | LOW | Missing aria-labels | 20 min |
| LOW-3 | LOW | supabaseAdmin assertion | 5 min |
| LOW-4 | LOW | Health endpoint wrong client | 5 min |
| LOW-5 | LOW | Unused dompurify dep | 2 min |

**Total estimated effort for CRITICAL + HIGH:** ~3.5 hours
**Total estimated effort for all findings:** ~6.5 hours
