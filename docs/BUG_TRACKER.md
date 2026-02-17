
# Boots Portal — Bug Tracker

> **Project:** boots-proposal-system
> **Created:** February 10, 2026
> **Production:** https://boots-proposals.vercel.app
> **Last Updated:** February 16, 2026 (Phase 6 — BUG-012, BUG-013 fixed; Stripe integration)

---

## How to Use This Tracker

- **Status:** `open` → `in-progress` → `fixed` → `verified` (closed only after production verification)
- **Priority:** P0 = blocks users, P1 = degrades experience, P2 = cosmetic/minor
- **Source:** which document or testing session surfaced the bug
- **Phase Fixed:** which build phase the fix ships in

---

## Active Bugs

| ID | Priority | Title | Description | Status | Source | Phase | Assigned To | Date Found | Date Fixed |
|----|----------|-------|-------------|--------|--------|-------|-------------|------------|------------|
| BUG-001 | P0 | JSON parse error on proposal generation | When creating new proposals by uploading PDF, pasting README.md, or adding meeting notes/RFP content, system returns: `Generate error: Unexpected token '', "' ' 'json ... is not valid JSON`. Claude API response is not being parsed correctly — likely returning non-JSON or the response wrapper is malformed. | needs-verification | enhancements-issues.md #1A | Pre-Phase 2 | — | 02-07-26 | Damara believes fixed — verify on production |
| BUG-002 | P0 | PDF text extraction failure | When uploading a PDF file for proposal generation, system returns: `Failed to extract text from file. Please try again.` Related to the `unpdf` migration from Phase 1 — the text extraction pipeline may not be handling all PDF formats. | needs-verification | enhancements-issues.md #1B | Pre-Phase 2 | — | 02-07-26 | Damara believes fixed — verify on production |
| BUG-003 | P1 | Load Template not working in New Proposal | The "Load Template" feature in the new proposal section does not load template data into the editor. Template list may render but selecting a template has no effect. | needs-verification | enhancements-issues.md #2 | Pre-Phase 2 | — | 02-07-26 | Damara believes fixed — verify on production |
| BUG-004 | P2 | No clear-content icon for text input fields | No way to clear content once it's been loaded into the README.md or Meeting Notes Content text boxes on the left-side navigation. Users need a visible "X" or clear button. | needs-verification | enhancements-issues.md #3 | Phase 2 | — | 02-07-26 | Damara believes fixed — verify on production |
| BUG-005 | P2 | Footer text contains raw `&bull;` entity | Default footer text shows literal `&bull;` instead of bullet character. Text currently: `"Boots On The Ground AI &bull; Aurora, IL &bull; AI Solutions for Small Business"`. The `&bull;` entities should be removed entirely from the default footer text. | needs-verification | enhancements-issues.md #4 | Pre-Phase 2 | — | 02-07-26 | Damara believes fixed — verify on production |
| BUG-006 | **P0** | Vercel function timeout kills AI proposal generation | Original issue: Vercel Hobby 10s hard limit caused all AI generation to time out. **Resolution**: Background job pattern implemented in Phase 2 (Option A). Worker on Fly.io processes jobs async with 120s timeout. Vercel API routes now return job ID immediately (~40 lines). **However**: Session expiration errors persist — see BUG-007. | fixed | enhancements-issues.md | Phase 2 | — | 02-07-26 | 02-10-26 (background job pattern shipped) |
| BUG-007 | **P0** | Misleading "Session Expired" error when Anthropic API credits exhausted | **Root cause (confirmed 02-13-26):** The Anthropic API had no credits remaining. The worker's Claude API call failed with a billing/credit error, which was sanitized to a generic message. The frontend displayed "Session Expired" — completely misleading the operator into thinking it was an auth issue. **Phase 5A fix (02-13-26):** Error classification implemented — `sanitizeErrorForUser()` now returns `{ message, code }` with 7 error codes: `billing`, `rate_limit`, `auth`, `timeout`, `ai_overloaded`, `network`, `unknown`. The `error_code` column is now in the jobs table and exposed via the polling API. Frontend `pollJobUntilDone()` returns `errorCode`. **Remaining:** Admin-facing cost/billing dashboard (Phase 5B+) and proactive credit alerts (future). | fixed (classification shipped) | Phase 4 production testing | Phase 5A | — | 02-13-26 | 02-13-26 (error classification) |
| BUG-008 | **P1** | Client creation in ProposalWizard does not save | **Steps to reproduce:** 1. Log in and navigate to ProposalWizard. 2. In the client selection step, choose "Create New Client." 3. Fill in client details and proceed to next step. 4. **Expected:** New client is saved to the `clients` table and associated with the proposal. 5. **Actual:** Client data appears to be entered but is not persisted to the database. When returning to the client step or checking the Clients list, the new client does not exist. **Fix:** Added `handleCreateClient()` in ProposalWizard that POSTs to `/api/clients`, sets `clientId` on success. Dropdown now shows even with no matches, with a "Create" button at the bottom. | fixed | Phase 4 production testing | Phase 5C | — | 02-13-26 | 02-13-26 |
| BUG-009 | **P1** | Cannot create a client without services — bad UX dependency | **Steps to reproduce:** 1. Log in with a fresh account (no services created). 2. Navigate to Clients and try to create a new client. 3. **Expected:** Client creation works independently — services can be added later. 4. **Actual:** Client creation requires services to exist first. This forces users into a non-obvious order: Services -> Clients -> Proposals. **Fix:** Service Category label now shows "(optional)", default option is "None", added inline "+ Service" button with creation form so users can add services on the fly without leaving the client editor. | fixed | Phase 4 production testing | Phase 5C | — | 02-13-26 | 02-13-26 |
| BUG-010 | **P2** | Header navigation order is wrong | **Current order:** Proposals > Contracts > Reports > Services > Clients (or similar non-logical ordering). **Expected order:** Services > Clients > Proposals > Contracts > Reports. **Fix:** Reordered nav buttons in PortalHeader to follow natural workflow: Services → Clients → Proposals → Contracts → Reports. | fixed | Phase 4 production testing | Phase 5C | — | 02-13-26 | 02-13-26 |

| BUG-011 | **P1** | Post-signup email verification redirects to wrong page | **Steps to reproduce:** 1. Create a free account via signup page. 2. Navigate to email and click confirmation link. 3. **Expected:** User lands on the login page (ready to sign in for the first time). 4. **Actual:** User is redirected to the proposals screen, then immediately gets kicked out back to the login screen. **Fix:** Auth callback now redirects to `/login?verified=true` on success, `/login` on failure. Login page reads `?verified=true` param and shows green "Email verified! Please sign in." banner. | fixed | Phase 4 production testing | Phase 5C | — | 02-13-26 | 02-13-26 |
| BUG-012 | **P2** | PATCH /api/track/[id] never returns 404 for missing page views | **Description:** The PATCH endpoint in `app/api/track/[id]/route.ts` always returns `{ ok: true }` even when the page view ID doesn't exist. The Supabase `.update().eq()` silently succeeds with zero rows matched. **Expected:** Return 404 when the tracked page view ID is not found. **Actual:** Returns 200 `{ ok: true }` regardless. **Fix:** Added `.select('id')` after update and check for empty result — returns 404 if no rows matched. | fixed | Phase 4 retroactive test writing | Phase 6 | — | 02-13-26 | 02-16-26 |
| BUG-013 | **P1** | /privacy and /terms blocked by middleware | **Description:** Privacy page and Terms page not accessible — middleware redirects unauthenticated users to /login because these paths were missing from `PUBLIC_PATHS`. **Fix:** Added `/privacy` and `/terms` to `PUBLIC_PATHS` in `middleware.ts`. | fixed | Phase 4 production testing | Phase 6 | — | 02-14-26 | 02-16-26 |

##Bugs identified on 02-16-26 from Production Testing after Phase 6 testing before commit 

PROD-BUG-1:  On the pricing screen, if user changes price amounts the total does not get auto calculated updates.  Which leads to a poor user experience that generates incorrectly on the document = wasted a proposal generation as some are on free tier and some only get a certain number on starter subscription.  

PROD-BUG-2:  After creating a proposal and published, the system generated a Save Failed error message. 

PROD-BUG-3:  After publishing a proposal OR contract and opening the preview the system brings the user back to where they left off (next steps tab)  This should bring user to the dashboard after proposal generator completes

PROD-BUG-4:  There appears to be no HOME for Templates and the way it was designed is not a great user experience.  This should be saved in a library which ties in nicely with enhancement-1. 

PROD-BUG-5:  <CRITICAL — FIXED 02-16-26>: When user wants to upgrade and clicks on Billing > Upgrade > Selects Upgrade Now on Starter - it brings them back to the Proposal screen. ROOT CAUSE: 4 Stripe env vars (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_STARTER_PRICE_ID, STRIPE_PRO_PRICE_ID) were never added to Vercel production. Checkout API threw, empty catch{} silently swallowed the error. Also fixed: ANTHROPIC_API_KEY on Vercel was old rotated key, NEXT_PUBLIC_APP_URL had trailing newline. FIX: Added all 5 env vars to Vercel, replaced silent catch{} with user-facing error alerts on pricing page

PROD-BUG-6:  Where does Summary Cards drop down selection get stored?  Users should be able to manage these if they wanted to vs selecting from a dropdown.  They should be able to add new if one doesn't exist.  

PROD-BUG-7:  The report builder feature defaults to Upload Study Protocol and this should work like the proposal generator.  In fact, link to enhancement-6 for conversational AI report building.  HUGE WIN.  

PROD-BUG-8: When users subscribe on the Professional package, it includes Custom branding.  This should be configurable for uploading their logo to the system, etc. Hard to test since you can upgrade officially yet due to issue BUG-5.

PROD-BUG-9:  > Ready! You are using Stripe API Version [2026-01-28.clover]. Seeing issues in the log
[Mon, 16 Feb 2026 10:55:01 CST] ERROR websocket.Client.writePump: Error when writing ping message: websocket: close sent
[Mon, 16 Feb 2026 11:46:20 CST] ERROR websocket.Client.writePump: Error when writing ping message: websocket: close sent
[Mon, 16 Feb 2026 12:08:17 CST] ERROR websocket.Client.writePump: Error when writing ping message: websocket: close sent
[Mon, 16 Feb 2026 13:28:45 CST] ERROR websocket.Client.writePump: Error when writing ping message: websocket: close sent

PROD-BUG-NEW1:  Received this error when running report:  Failed to execute 'json' on 'Response': Unexpected end of JSON input
PROD-BUG-NEW2:  Free plan only allows 5 clients to be added.  Good news, you cant create more than 5 but nothing alerted the user about this.  This is the opportunity to upsell and upgrade to Starter - this should be added immediately.

PROD-BUG-NEW3:  Free plan criteria and tests to be added
Free $0/mo
Try it out with your first few proposals.

Get Started
3 AI proposals / month
10 proposals total
5 contracts
5 reports
1 team member
5 clients
Public sharing
PDF export (watermark)
Custom branding
API access)

PROD-BUG-NEW4:  Starter plan criteria
Starter
$29/mo
For growing businesses that send proposals regularly.

Upgrade Now
25 AI proposals / month
100 proposals total
50 contracts
50 reports
3 team members
25 clients
Public sharing
PDF export
Custom branding
API access

PROD-BUG-NEW5:  Professional plan criteria
Most Popular
Professional
$79/mo
Unlimited everything for serious proposal volume.

Upgrade Now
Unlimited AI proposals
Unlimited proposals
Unlimited contracts
Unlimited reports
10 team members
Unlimited clients
Public sharing
PDF export
Custom branding
API access


##Nice to have prior to Go-Live identified on 02-16-26 from Production Testing after Phase 6 testing before commit 

COSMETIC-ENHANCEMENT-1:  The screens are very light and there should be some accent that makes the boxes pop.  Requesting to change the screen backgrounds to a darker gray 

COSMETIC-ENHANCEMENT-2: Allow standard pre-built templates to be added to user account during onboarding (see screen images sent in chat)

COSMETIC-ENHANCEMENT-3: Image 14 shows how the UI looks in the Problem screen - it's crowded and hard to read.  This needs to be clean and professional

COSMETIC-ENHANCEMENT-4: Light gray on the Proposal report should be darker in the background

COSMETIC-ENHANCEMENT-5: On the Proposal screen where user has 3 options (upload, paste meeting notes or answer a few questions) if they choose answer a few questions - replace the robot icon with something more professional 

COSMETIC-ENHANCEMENT-6: Add AI conversational AI to guide users on the proposal and content creation process.  This would be a KILLER feature to step up our game against competition.   


##Questions identified on 02-16-26 from Production Testing after Phase 6 testing before committ

Question-No-1:  Need to understand the Publish feature and the impact it has on cost, security, Web?




## Phase 1 Bugs (Fixed & Verified)

These were found and fixed during Phase 1. Documented here for reference.

| ID | Priority | Title | Description | Status | Root Cause | Fix Applied |
|----|----------|-------|-------------|--------|------------|-------------|
| BUG-P1-001 | P0 | `/new` route missing from proxy matcher | Unauthenticated users could hit the `/new` proposal page directly. No auth redirect. | **verified** | Route not listed in `proxy.ts` `config.matcher` array. | Added `/new` to matcher. |
| BUG-P1-002 | P0 | `res.json()` called before `res.ok` check | All 3 editor components called `res.json()` without checking `res.ok` first. On production, timeout/502/504 errors return HTML pages, causing `res.json()` to throw. | **verified** | No error handling on fetch responses. Production returns HTML error pages, not JSON. | Added `res.ok` check + `.catch()` fallback to all fetch calls across all editors. |
| BUG-P1-003 | P0 | Login page pointed at old JWT endpoint | Login page was still wired to the old `/api/auth` JWT endpoint instead of Supabase Auth `signInWithPassword`. | **verified** | auth-builder agent created the page but used the pre-Phase 1 auth pattern. No integration test caught it. | Rewrote login page to use `@supabase/ssr` `createBrowserClient` + `signInWithPassword`. |
| BUG-P1-004 | P0 | Auth guard threw Response (500 on all protected routes) | `requireSession()` used `throw Response` pattern, but Next.js App Router route handlers don't catch thrown Response objects — they become unhandled errors returning 500. | **verified** | Wrong auth pattern. A single `curl` test would have caught this. | Rewrote to return-based pattern. `if (ctx instanceof Response) return ctx;` across all 43 call sites in 27 route files. |
| BUG-P1-005 | P1 | Server/browser code mixed in `lib/supabase.ts` | `lib/supabase.ts` exported both `createBrowserClient` (browser) and `createSupabaseServer` (imports `cookies` from `next/headers`). Any client component importing from it gets a build error. | **verified** | No module separation between server-only and browser-only code. | Split into `lib/supabase.ts` (server-only) and direct `@supabase/ssr` imports in client components. |
| BUG-P1-006 | P1 | `router.push` after login doesn't send new cookies | After Supabase Auth login, `router.push('/dashboard')` did client-side navigation. New auth cookies were not sent with the request, so the server couldn't read the session. | **verified** | `router.push()` does client-side nav in Next.js App Router. Cookies set by Supabase are only sent on full page loads. | Changed to `window.location.href = '/dashboard'` for full page reload after auth state changes. |
| BUG-P1-007 | P0 | Public view RLS policies exposed cross-org data | `proposals_public_view`, `contracts_public_view`, and `reports_public_view` RLS policies applied to ALL roles. Authenticated users from Org B could see published data from Org A. | **verified** | Policies used `TO authenticated, anon` instead of `TO anon` only. | Migration 006: scoped public view policies to `TO anon` role only. |
| BUG-P1-008 | P1 | localStorage contamination in test suite | Multiple Supabase `GoTrueClient` instances sharing jsdom `localStorage` caused session override. Admin client picked up authenticated test user's JWT, breaking RLS isolation in tests. | **verified** | All Supabase clients shared the same localStorage in jsdom test environment. | Set `persistSession: false` and unique `storageKey` per client in test setup. |
| BUG-P1-009 | P0 | PDF upload fails on production (API rate limit) | PDF proposal generation worked locally but failed on Vercel production. A 29-page PDF sent as raw document type to Claude consumed ~46,000 input tokens, exceeding the Anthropic API rate limit of 30,000 tokens/minute. | **verified** | Raw PDF sent as `type: 'document'` to Claude API. ~1,600 tokens per page. | Switched to `unpdf` for server-side text extraction (zero API tokens), then sends extracted text to Claude. |

---

## Verification Checklist

> Run this checklist against production (https://boots-proposals.vercel.app) before closing any bug as "verified."

### BUG-001 & BUG-002: Proposal Generation
- [ ] Log in with test account (damara@bootsagentai.com / boots2026!)
- [ ] Navigate to New Proposal
- [ ] Upload a multi-page PDF → verify text extraction succeeds, no error modal
- [ ] Paste meeting notes text → click Generate → verify JSON parses correctly, fields populate
- [ ] Paste README.md content → click Generate → verify proposal populates
- [ ] Save the generated proposal → verify it appears in proposals list

### BUG-003: Template Loading
- [ ] Navigate to New Proposal
- [ ] Click "Load Template" → verify template list appears
- [ ] Select a template → verify template data loads into the editor fields
- [ ] Save the template-loaded proposal → verify data persists

### BUG-004: Clear Content Icon
- [ ] Navigate to New Proposal
- [ ] Paste content into the Meeting Notes text box
- [ ] Look for a clear/reset button (X icon) → verify it exists and clears the field
- [ ] Repeat for README.md text box

### BUG-005: Footer Text
- [ ] Navigate to any proposal editor
- [ ] Check the default footer text field
- [ ] Verify it does NOT contain literal `&bull;` text
- [ ] Preview/publish a proposal → verify footer renders correctly

### BUG-006: Vercel Function Timeout (FIXED)
- [x] Background job pattern implemented in Phase 2
- [x] Worker processes jobs on Fly.io with 120s timeout
- [x] API routes return job ID immediately
- [ ] **Note:** Session expiration during polling is now tracked as BUG-007

### BUG-007: Session Expired Error
- [ ] Log in to production
- [ ] Navigate to New Proposal (or ProposalWizard)
- [ ] Upload a multi-page PDF (10+ pages) → click Generate
- [ ] Verify proposal generation completes without "Session Expired" error
- [ ] Verify generation works with meeting notes paste (30+ lines of content)
- [ ] Verify generation works with README.md paste
- [ ] Verify session remains valid during the entire polling window (up to 120s)

### BUG-008: Client Creation in ProposalWizard
- [ ] Open ProposalWizard, navigate to client selection step
- [ ] Choose "Create New Client" and fill in details
- [ ] Proceed through remaining wizard steps
- [ ] Navigate to Clients list → verify new client appears
- [ ] Create a proposal using the new client → verify client association persists

### BUG-009: Client-Service Dependency
- [ ] Create a fresh test scenario (no services exist)
- [ ] Navigate to Clients → attempt to create a new client
- [ ] Verify client can be created WITHOUT pre-existing services
- [ ] Services can be associated later (not required upfront)

### BUG-010: Header Navigation Order
- [ ] Log in and check the header navigation links
- [ ] Verify order is: **Services > Clients > Proposals > Contracts > Reports**
- [ ] Verify all links navigate to the correct pages

### BUG-011: Post-Signup Email Verification Redirect
- [ ] Create a new free account on production
- [ ] Check email for verification link
- [ ] Click verification link
- [ ] Verify user lands on `/login` page (NOT proposals/dashboard)
- [ ] Verify a success message is shown (e.g., "Email verified! Please sign in.")
- [ ] Log in → verify user enters the portal without being kicked out

---

## Bug Submission Template

When adding new bugs, use this format:

```
| BUG-XXX | P0/P1/P2 | Short title | Detailed description including steps to reproduce, expected vs actual behavior. | open | Where found | Phase | Assigned to | Date | — |
```

Steps to reproduce should include:
1. Starting state (logged in? which page?)
2. Action taken (click what? type what? upload what?)
3. Expected result
4. Actual result (include exact error messages)
5. Browser/environment (Chrome version, OS, localhost vs production)
