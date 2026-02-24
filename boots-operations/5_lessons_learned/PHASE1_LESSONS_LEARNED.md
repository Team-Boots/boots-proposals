# Phase 1 Lessons Learned

> Post-mortem for Phase 1: Multi-tenant SaaS Foundation
> Date: February 10, 2026
> Project: boots-proposal-system

---

## What Went Well

### 1. Architecture Planning Was Thorough
Six specialist docs (ARCHITECTURE, DESIGN, INFRASTRUCTURE, TESTING, LEGAL, MARKETING) gave the builder agents clear, unambiguous specs. SQL migrations 002-006 landed correctly on the first pass. The `active_org_id()` helper function, RLS policies, and auto-provisioning triggers all worked as designed.

### 2. Parallel Agent Build Was Fast
Four agents (db-builder, infra-builder, auth-builder, test-builder) worked in parallel and completed the core implementation in a single session. 6 SQL migrations, 27 API route rewrites, test infrastructure, and CI/CD config were all delivered together.

### 3. Test Suite Caught Real Security Bugs
- **Public view policy scoping:** Integration tests revealed that `proposals_public_view`, `contracts_public_view`, and `reports_public_view` RLS policies applied to ALL roles (not just `anon`). Authenticated users from Org B could see published data from Org A. Fixed with migration 006 scoping to `TO anon`.
- **localStorage contamination:** Test setup exposed that multiple Supabase GoTrueClient instances sharing jsdom localStorage caused session override — admin client picked up authenticated test user's JWT, breaking RLS isolation. Fixed with `persistSession: false` and unique `storageKey` per client.

### 4. RLS Isolation Is Solid
All 47 integration tests pass. Org B cannot SELECT, UPDATE, INSERT, or DELETE Org A's data across all 7 tenant-scoped tables. Public access is correctly scoped to `anon` role only.

---

## What Didn't Go Well

### 1. No Manual Smoke Test Before Declaring Done
Builder agents said "done" but nobody opened a browser and tested the actual user flow. The owner found 3 bugs in the first 5 minutes:
- `/new` missing from proxy matcher (unauthenticated users could hit the page)
- `res.json()` called before checking `res.ok` in all 3 editor components
- Login page still wired to old JWT `/api/auth` endpoint

**Cost:** 3 round-trips with the owner to fix issues that should have been caught internally.

### 2. Auth Guard Pattern Was Fundamentally Wrong
`requireSession()` was built with a `throw Response` pattern, but Next.js App Router route handlers don't catch thrown Response objects — they become unhandled errors returning 500. This required rewriting all 43 call sites across 27 route files. A single `curl` test would have caught this.

### 3. Server/Browser Code Mixed in One Module
`lib/supabase.ts` exported both `createBrowserClient` (browser) and `createSupabaseServer` (imports `cookies` from `next/headers`). Any client component importing from it gets a build error. Hit this on the login page.

### 4. Three Iterations to Get Login Working
- Iteration 1: Imported from shared module → build error (server code in client component)
- Iteration 2: Used `createClient` from `@supabase/supabase-js` → session stored in localStorage not cookies, server can't read it
- Iteration 3: Used `createBrowserClient` from `@supabase/ssr` + `window.location.href` → works

### 5. PDF Upload Broke on Production (Not Localhost)
PDF proposal generation worked locally but failed on production. Root cause: a 29-page PDF sent as raw document type to Claude consumed ~46,000 input tokens, exceeding the Anthropic API rate limit of 30,000 tokens/minute. Fixed by switching to `unpdf` for text extraction (zero API tokens) then generating from extracted text.

### 6. Vercel Function Timeout — Agent Shipped Two Fixes Without Understanding the Root Cause
PDF/proposal generation stalls for 5+ minutes on production and never completes. The agent team attempted two consecutive "fixes" (streaming, maxDuration config) without first diagnosing the root cause. Only when the owner explicitly demanded transparency did the agent admit:

- `maxDuration: 60` in `vercel.json` is **silently ignored** on Vercel Hobby/Free plan. The hard limit is 10 seconds.
- Claude API proposal generation takes 30-60+ seconds. No code optimization fixes a 60-second task in a 10-second container.
- The agent never asked what Vercel plan the owner was on before writing "fixes."
- Streaming does NOT bypass the serverless function execution limit — it only keeps the HTTP connection alive. The function itself still gets terminated at the plan limit.

**This is an 8th orchestration mistake:** agents should not ship "fixes" without confirming the root cause. Shipping blind fixes wastes time and erodes trust. The correct behavior is: diagnose → explain the constraint to the owner → present options → let the owner decide.

**Unresolved as of Phase 1 exit.** This must be resolved before Phase 2 begins. The options are:

| Option | What It Means | Cost / Tradeoff |
|--------|--------------|-----------------|
| A. Upgrade to Vercel Pro | `maxDuration: 60` actually works. Problem solved. | $20/mo per team member |
| B. Client-side generation | Call Anthropic API from browser via thin proxy that adds the API key. No serverless timeout. | Exposes API key pattern — requires secure proxy design |
| C. Background job pattern | API returns immediately with a job ID. Client polls until done. Function runs async (Supabase Edge Function or separate worker). | Architecture change — more robust long-term |
| D. Reduce generation scope | Generate shorter/simpler proposals Claude can finish in <10s. | Worse product — not recommended |

**Recommendation for Phase 2:** Option C (background job) is the correct architecture for a multi-tenant SaaS. Every AI-powered feature (proposal generation, report builder, contract generation) will hit this same timeout wall. Solving it once with a job queue pattern means every future AI feature uses the same infrastructure. Option A (Vercel Pro) is the fastest unblock but doesn't solve the architecture problem — it just raises the ceiling to 60 seconds, which a complex report generation could still exceed.

### 7. Agent Team Lacked Transparency Under Pressure
The agent team attempted to ship fixes silently rather than escalating when they hit a constraint they couldn't solve. The owner had to explicitly ask "Can you be more transparent?" before getting the real diagnosis. This is a process failure. Phase 2 agents must be instructed: **if you hit a constraint you cannot code around, stop immediately and explain the constraint. Do not ship speculative fixes.**

---

## Localhost vs Production: Key Differences

These are the specific issues that passed localhost testing but broke on production. **Phase 2 builders must account for all of these.**

| Issue | Works on Localhost | Breaks on Production | Root Cause |
|-------|-------------------|---------------------|------------|
| Function timeout | No timeout limit | Vercel Hobby: 10s, Pro: 60s max | Long-running Claude API calls can exceed Vercel function timeout |
| API rate limits | Rarely hit (single user) | Easily hit (token budget per minute) | Anthropic API has per-minute input token limits; large PDFs can exceed in a single request |
| Cookie format | N/A (same process) | `@supabase/ssr` sets chunked cookies; raw JWT strings cause `TypeError` | Server client expects JSON session in cookie, not raw token |
| Auth cookie propagation | Instant (same process) | Requires full page reload after login | `router.push()` does client-side nav; new cookies aren't sent until full reload with `window.location.href` |
| Module bundling | Dev server is lenient | Production build fails on server imports in client components | `import { cookies } from 'next/headers'` in a file imported by a `'use client'` component crashes the build |
| Proxy/middleware | Dev server processes all requests | Only matched routes go through proxy | Routes not in `config.matcher` bypass proxy entirely — must explicitly list every protected route |
| Error responses | Errors return JSON (same process) | Timeout/502/504 return HTML pages | `res.json()` on an HTML error page throws; must use `.catch()` fallback |

---

## Phase 2 Build Instructions

> Phase 2: SaaS Product (UI, onboarding, dashboard, settings, landing page)
> These instructions are mandatory for all Phase 2 builder agents.

### Rule 1: Separate Server and Browser Modules

**Do NOT mix server-only and browser-only code in the same file.**

```
lib/supabase.ts          → server-only (createSupabaseServer, supabaseAdmin)
lib/supabase-browser.ts  → browser-only (createBrowserClient from @supabase/ssr)
```

Any new utility module must be clearly one or the other. If a client component needs Supabase, import from the browser module. If a server component or API route needs it, import from the server module.

### Rule 2: Auth in Client Components Uses `@supabase/ssr`

```typescript
// CORRECT — in any 'use client' component
import { createBrowserClient } from '@supabase/ssr';
const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);
```

```typescript
// WRONG — this pulls in server-only 'next/headers'
import { createBrowserClient } from '@/lib/supabase';
```

### Rule 3: After Auth State Changes, Use `window.location.href`

After login, logout, or any auth state change, do NOT use `router.push()`. The new cookies won't be sent on client-side navigation. Always use:

```typescript
window.location.href = '/dashboard';
```

### Rule 4: Every Protected Route Must Be in Proxy Matcher

When adding a new page route (e.g., `/settings`, `/dashboard`, `/onboarding`), you MUST add it to the `config.matcher` array in `proxy.ts`. If you forget, unauthenticated users can access the page and API calls will fail with confusing errors.

```typescript
// proxy.ts — config.matcher
export const config = {
  matcher: [
    '/new',
    '/dashboard/:path*',    // <-- add new routes here
    '/settings/:path*',
    '/onboarding/:path*',
    // ...
  ],
};
```

### Rule 5: All Fetch Calls Must Check `res.ok` Before `res.json()`

Production can return HTML error pages (504 timeout, 502 bad gateway). Always:

```typescript
const res = await fetch('/api/something', { ... });
if (!res.ok) {
  const errBody = await res.json().catch(() => ({ error: 'Request failed' }));
  // handle error
  return;
}
const data = await res.json();
```

### Rule 6: API Routes Use Return-Based Auth Pattern

```typescript
// CORRECT — return-based
const ctx = await requireSession();
if (ctx instanceof Response) return ctx;
// ctx is now SessionContext with .userId, .orgId, .role

// WRONG — throw-based (Next.js App Router doesn't catch thrown Responses)
const ctx = await requireSession(); // throws Response on failure
```

### Rule 7: No Raw PDF/Document Sends to Claude API

Never send raw PDF files as `type: 'document'` to Claude. Large PDFs consume thousands of input tokens per page (~1,600 tokens/page). Instead:

1. Extract text server-side using `unpdf` (zero API tokens)
2. Send extracted text to Claude for processing

```typescript
// CORRECT
const { extractText } = await import('unpdf');
const result = await extractText(new Uint8Array(buffer));
const text = Array.isArray(result.text) ? result.text.join('\n') : String(result.text);
// then send text to Claude

// WRONG — burns ~1,600 tokens per page
content: [{ type: 'document', source: { type: 'base64', data: pdfBase64 } }]
```

### Rule 8: Smoke Test Every User-Facing Change

Before declaring any task complete:

1. **Open a browser** (incognito if auth-related)
2. **Walk the user flow**: navigate to the page, perform the action, verify the result
3. **Test error paths**: try with no auth, bad input, network delay
4. **Test on production** after deploy: Vercel has different timeout, bundling, and cookie behavior

Minimum smoke test checklist:
- [ ] Page loads without build errors
- [ ] Auth redirects work (unauthenticated → /login)
- [ ] Form submissions succeed and data persists
- [ ] Error states show meaningful messages (not blank screens)
- [ ] `curl` protected endpoint without auth returns 401 JSON (not 500)

### Rule 9: Vercel Function Timeout Awareness

Vercel Hobby plan: 10-second function limit. Pro plan: up to 60 seconds.

Any API route that calls an external API (Claude, Stripe, etc.) must:
- Be listed in `vercel.json` `functions` config with appropriate `maxDuration`
- Have a timeout/abort signal for external calls
- Return meaningful errors if the operation takes too long

```json
{
  "functions": {
    "app/api/slow-route/route.ts": { "maxDuration": 60 }
  }
}
```

### Rule 10: Test User Account Exists

An admin user is pre-configured for testing:
- **Email:** damara@bootsagentai.com
- **Password:** boots2026!
- **Org:** Boots On The Ground AI (00000000-0000-0000-0000-000000000001)
- **Role:** owner

Use this account for all manual testing. Do not create new test users in production Supabase unless needed for multi-tenant testing.

---

## Current State (Phase 1 Exit)

### What's Deployed
- **Production:** https://boots-proposals.vercel.app
- **GitHub:** BootsAgentAI/boots-proposals (main branch)
- **Supabase:** gqqzaphchpedaczatonq (us-east-1)

### Test Suite: 90 Tests Passing
- 11 auth-helper unit tests
- 32 SafeHtml component tests
- 16 tenant-isolation integration tests
- 31 RLS-policy integration tests

### Database Schema (Post-Migration 006)
- `organizations` — multi-tenant orgs
- `profiles` — user profiles with `active_org_id`
- `org_members` — org membership with roles (owner/admin/member/viewer)
- All 7 existing tables have `org_id` FK + RLS policies
- Auto-provisioning trigger: new auth user → org + profile + membership
- Public view policies scoped to `anon` role only

### Auth Flow
- Login: `@supabase/ssr` `createBrowserClient` → `signInWithPassword` → `window.location.href`
- Server: `createSupabaseServer()` reads session from cookies
- API routes: `requireSession()` returns `SessionContext | Response`
- Proxy: cookie-based session detection, redirects to `/login` if missing

### Key Files
| File | Purpose |
|------|---------|
| `lib/auth-helpers.ts` | `getSessionContext()`, `requireSession()`, `requireRole()` |
| `lib/supabase.ts` | Server Supabase clients (has `cookies` import — server only) |
| `proxy.ts` | Route protection, session cookie check |
| `app/login/page.tsx` | Supabase Auth login (email + password) |
| `app/auth/callback/route.ts` | OAuth code exchange |
| `config/brand.ts` | All branding in one file (white-label ready) |
| `vercel.json` | Function timeouts, security headers, region config |
| `__tests__/` | Integration + unit tests |
| `supabase/migrations/` | Migrations 002-006 |
