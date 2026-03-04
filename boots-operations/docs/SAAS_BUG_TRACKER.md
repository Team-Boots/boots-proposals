# Boots Portal — Bug Tracker

> **Project:** boots-proposal-system
> **Created:** February 10, 2026
> **Production:** https://boots-proposals.vercel.app
> **Last Updated:** February 28, 2026 (Pilot-Phase.v1)

---

- **Status:** `open` → `in-progress` → `fixed` → `deployed` → `closed` (closed only after production verification)
- **Date:** date the item was reported
- **ID:** Identified either as a bug or enhancement (BUG-P0-01 = Type-Phase-Number) OR (ENHANCEMENT-P0-01 = Type-Phase-Number)
- **Priority:** P0 = blocks users, P1 = degrades experience, P2 = cosmetic/minor
- **Title:** category of item reported
- **Description:** which document or testing session surfaced the bug
- **Root Cause:** what broke or needed fixing/updates/edits
- **The Fixed Applied:** what was done to fix the item reported

---

## Bug Submission Template

When adding new bugs, use this format - Example:

| **Status** | Date | ID  | Priority | Title | Description | Root Cause | The Fix Applied |
| ---------- | ---- | --- | -------- | ----- | ----------- | ---------- | --------------- |

**Example** | XX-XX-XX | BUG-P0-01 | P0 | `/new` route missing from proxy matcher | Unauthenticated users could hit the `/new` proposal page directly. No auth redirect. | Route not listed in `proxy.ts` `config.matcher` array. |

---

## Phase 0: Implementation

| **Status** | Date | ID  | Priority | Title | Description | Root Cause | The Fix Applied |
| ---------- | ---- | --- | -------- | ----- | ----------- | ---------- | --------------- |

**Deployed** | XX-XX-XX | BUG-P0-01 | P0 | `/new` route missing from proxy matcher | Unauthenticated users could hit the `/new` proposal page directly. No auth redirect. | Route not listed in `proxy.ts` `config.matcher` array. |

**Deployed** | XX-XX-XX | BUG-P0-02 | P0 | `res.json()` called before `res.ok` check | All 3 editor components called `res.json()` without checking `res.ok` first. On production, timeout/502/504 errors return HTML pages, causing `res.json()` to throw. | No error handling on fetch responses. Production returns HTML error pages, not JSON. | Added `res.ok` check + `.catch()` fallback to all fetch calls across all editors.\*\* |

**Deployed** | XX-XX-XX | BUG-P0-03 | P0 | Login page pointed at old JWT endpoint | Login page was still wired to the old `/api/auth` JWT endpoint instead of Supabase Auth `signInWithPassword`. | auth-builder agent created the page but used the pre-Phase 1 auth pattern. No integration test caught it. | Rewrote login page to use `@supabase/ssr` `createBrowserClient` + `signInWithPassword`.\*\* |

**Deployed** | XX-XX-XX | BUG-P0-04 | P0 | Auth guard threw Response (500 on all protected routes) | `requireSession()` used `throw Response` pattern, but Next.js App Router route handlers don't catch thrown Response objects — they become unhandled errors returning 500. | Wrong auth pattern. A single `curl` test would have caught this. | Rewrote to return-based pattern. `if (ctx instanceof Response) return ctx;` across all 43 call sites in 27 route files.\*\* |

**Deployed** | XX-XX-XX | BUG-P0-05 | P0 | `/new` route missing from proxy matcher | Unauthenticated users could hit the `/new` proposal page directly. No auth redirect. | Route not listed in `proxy.ts` `config.matcher` array. |

**Deployed** | XX-XX-XX | BUG-P0-06 | P1 | Server/browser code mixed in `lib/supabase.ts` | `lib/supabase.ts` exported both `createBrowserClient` (browser) and `createSupabaseServer` (imports `cookies` from `next/headers`). Any client component importing from it gets a build error. | No module separation between server-only and browser-only code. | Split into `lib/supabase.ts` (server-only) and direct `@supabase/ssr` imports in client components.\*\* |

**Deployed** | XX-XX-XX | BUG-P0-07 | P1 | `router.push` after login doesn't send new cookies | After Supabase Auth login, `router.push('/dashboard')` did client-side navigation. New auth cookies were not sent with the request, so the server couldn't read the session. | `router.push()` does client-side nav in Next.js App Router. Cookies set by Supabase are only sent on full page loads. | Changed to `window.location.href = '/dashboard'` for full page reload after auth state changes.\*\* |

**Deployed** | XX-XX-XX | BUG-P0-08 | P0 | Public view RLS policies exposed cross-org data | `proposals_public_view`, `contracts_public_view`, and `reports_public_view` RLS policies applied to ALL roles. Authenticated users from Org B could see published data from Org A. | Policies used `TO authenticated, anon` instead of `TO anon` only. | Migration 006: scoped public view policies to `TO anon` role only.\*\* |

**Deployed** | XX-XX-XX | BUG-P0-09 | P1 | localStorage contamination in test suite | Multiple Supabase `GoTrueClient` instances sharing jsdom `localStorage` caused session override. Admin client picked up authenticated test user's JWT, breaking RLS isolation in tests. | All Supabase clients shared the same localStorage in jsdom test environment. | Set `persistSession: false` and unique `storageKey` per client in test setup.\*\* |

**Deployed** | XX-XX-XX | BUG-P0-10 | P0 | PDF upload fails on production (API rate limit) | PDF proposal generation worked locally but failed on Vercel production. A 29-page PDF sent as raw document type to Claude consumed ~46,000 input tokens, exceeding the Anthropic API rate limit of 30,000 tokens/minute. | Raw PDF sent as `type: 'document'` to Claude API. ~1,600 tokens per page. | Switched to `unpdf` for server-side text extraction (zero API tokens), then sends extracted text to Claude.\*\* |

---

## Phase 1: Implementation

| **Status** | Date | ID  | Priority | Title | Description | Root Cause | The Fix Applied |
| ---------- | ---- | --- | -------- | ----- | ----------- | ---------- | --------------- |

**Deployed** | 02-07-26 | BUG-P1-01 | P0 | JSON parse error on proposal generation | When creating new proposals by uploading PDF, pasting README.md, or adding meeting notes/RFP content, system returns: `Generate error: Unexpected token '', "' ' 'json ... is not valid JSON`. Claude API response is not being parsed correctly — likely returning non-JSON or the response wrapper is malformed. |

**Deployed** | 02-07-26 | BUG-P1-02 | P0 | PDF text extraction failure | When uploading a PDF file for proposal generation, system returns: `Failed to extract text from file. Please try again.` Related to the `unpdf` migration from Phase 1 — the text extraction pipeline may not be handling all PDF formats. |

**Deployed** | 02-07-26 | BUG-P1-03 | P1 | Load Template not working in New Proposal | The "Load Template" feature in the new proposal section does not load template data into the editor. Template list may render but selecting a template has no effect. |

**Deployed** | 02-07-06 | BUG-P1-04 | P2 | No clear-content icon for text input fields | No way to clear content once it's been loaded into the README.md or Meeting Notes Content text boxes on the left-side navigation. Users need a visible "X" or clear button. |

**Deployed** | 02-07-06 | BUG-P1-05 | P2 | Footer text contains raw `&bull;` entity | Default footer text shows literal `&bull;` instead of bullet character. Text currently: `"Boots On The Ground AI &bull; Aurora, IL &bull; AI Solutions for Small Business"`. The `&bull;` entities should be removed entirely from the default footer text. |

**Deployed** | 02-07-06 | BUG-P1-06 | P0 | Vercel function timeout kills AI proposal generation | Original issue: Vercel Hobby 10s hard limit caused all AI generation to time out. **Resolution**: Background job pattern implemented in Phase 2 (Option A). Worker on Fly.io processes jobs async with 120s timeout. Vercel API routes now return job ID immediately (~40 lines). **However**: Session expiration errors persist |

---

## Phase 2, 3 & 4: Implementation

| **Status** | Date | ID  | Priority | Title | Description | Root Cause | The Fix Applied |
| ---------- | ---- | --- | -------- | ----- | ----------- | ---------- | --------------- |

**Deployed** | 02-13-06 | BUG-P234-01 | P0 | Misleading "Session Expired" error when Anthropic API credits exhausted | **Root cause (confirmed 02-13-26):** The Anthropic API had no credits remaining. The worker's Claude API call failed with a billing/credit error, which was sanitized to a generic message. The frontend displayed "Session Expired" — completely misleading the operator into thinking it was an auth issue. **Phase 5A fix (02-13-26):** Error classification implemented — `sanitizeErrorForUser()` now returns `{ message, code }` with 7 error codes: `billing`, `rate_limit`, `auth`, `timeout`, `ai_overloaded`, `network`, `unknown`. The `error_code` column is now in the jobs table and exposed via the polling API. Frontend `pollJobUntilDone()` returns `errorCode`. **Remaining:** Admin-facing cost/billing dashboard and proactive credit alerts (future). |

**Deployed** | 02-13-06 | BUG-P234-02 | P1 | Client creation in ProposalWizard does not save | **Steps to reproduce:** 1. Log in and navigate to ProposalWizard. 2. In the client selection step, choose "Create New Client." 3. Fill in client details and proceed to next step. 4. **Expected:** New client is saved to the `clients` table and associated with the proposal. 5. **Actual:** Client data appears to be entered but is not persisted to the database. When returning to the client step or checking the Clients list, the new client does not exist. **Fix:** Added `handleCreateClient()` in ProposalWizard that POSTs to `/api/clients`, sets `clientId` on success. Dropdown now shows even with no matches, with a "Create" button at the bottom. |

**Deployed** | 02-13-06 | BUG-P234-03 | P1 | Cannot create a client without services — bad UX dependency | **Steps to reproduce:** 1. Log in with a fresh account (no services created). 2. Navigate to Clients and try to create a new client. 3. **Expected:** Client creation works independently — services can be added later. 4. **Actual:** Client creation requires services to exist first. This forces users into a non-obvious order: Services -> Clients -> Proposals. **Fix:** Service Category label now shows "(optional)", default option is "None", added inline "+ Service" button with creation form so users can add services on the fly without leaving the client editor. |

**Deployed** | 02-13-06 | BUG-P234-04 | P2 | Header navigation order is wrong | **Current order:** Proposals > Contracts > Reports > Services > Clients (or similar non-logical ordering). **Expected order:** Services > Clients > Proposals > Contracts > Reports. **Fix:** Reordered nav buttons in PortalHeader to follow natural workflow: Services → Clients → Proposals → Contracts → Reports. | fixed |

**Deployed** | 02-13-06 | BUG-P234-05 | P1 | Post-signup email verification redirects to wrong page | **Steps to reproduce:** 1. Create a free account via signup page. 2. Navigate to email and click confirmation link. 3. **Expected:** User lands on the login page (ready to sign in for the first time). 4. **Actual:** User is redirected to the proposals screen, then immediately gets kicked out back to the login screen. **Fix:** Auth callback now redirects to `/login?verified=true` on success, `/login` on failure. Login page reads `?verified=true` param and shows green "Email verified! Please sign in." banner. |

**Deployed** 02-13-06 | BUG-P234-06 | P2 | PATCH /api/track/[id] never returns 404 for missing page views | **Description:** The PATCH endpoint in `app/api/track/[id]/route.ts` always returns `{ ok: true }` even when the page view ID doesn't exist. The Supabase `.update().eq()` silently succeeds with zero rows matched. **Expected:** Return 404 when the tracked page view ID is not found. **Actual:** Returns 200 `{ ok: true }` regardless. **Fix:** Added `.select('id')` after update and check for empty result — returns 404 if no rows matched. |

**Deployed** | 02-13-06 | BUG-P234-07 | P1 | /privacy and /terms blocked by middleware | **Description:** Privacy page and Terms page not accessible — middleware redirects unauthenticated users to /login because these paths were missing from `PUBLIC_PATHS`. **Fix:** Added `/privacy` and `/terms` to `PUBLIC_PATHS` in `middleware.ts`. |

---

## Phase 5: Implementation

| **Status** | Date | ID  | Priority | Title | Description | Root Cause | The Fix Applied |
| ---------- | ---- | --- | -------- | ----- | ----------- | ---------- | --------------- |

**Deployed** | 02-16-06 | BUG-P5-01 | P1 | Pricing | On the pricing screen, if user changes price amounts the total does not get auto calculated updates. Which leads to a poor user experience that generates incorrectly on the document wasted a proposal generation as some are on free tier and some only get a certain number on starter subscription. | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-02 | P1 | Proposal | After creating a proposal and published, the system generated a Save Failed error message. | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-03 | P1 | Proposal | After publishing a proposal OR contract and opening the preview the system brings the user back to where they left off (next steps tab) This should bring user to the dashboard after proposal generator completes | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-04 | P1 | Template | There appears to be no HOME for Templates and the way it was designed is not a great user experience. This should be saved in a library which ties in nicely with enhancement-1. | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-06 | P0 | Pricing | When user wants to upgrade and clicks on Billing > Upgrade > Selects Upgrade Now on Starter - it brings them back to the Proposal screen. | Stripe env vars (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_STARTER_PRICE_ID, STRIPE_PRO_PRICE_ID) were never added to Vercel production. Checkout API threw, empty catch{} silently swallowed the error. Also fixed: ANTHROPIC_API_KEY on Vercel was old rotated key, NEXT_PUBLIC_APP_URL had trailing newline. | FIX: Added all 5 env vars to Vercel, replaced silent catch{} with user-facing error alerts on pricing page |

**Deployed** | 02-16-06 | BUG-P5-07 | P1 | Proposal | Where does Summary Cards drop down selection get stored? Users should be able to manage these if they wanted to vs selecting from a dropdown. They should be able to add new if one doesn't exist. | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-08 | P1 | Report | The report builder feature defaults to Upload Study Protocol and this should work like the proposal generator. In fact, link to enhancement-6 for conversational AI report building. HUGE WIN. | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-09 | P1 | When users subscribe on the Professional package, it includes Custom branding. This should be configurable for uploading their logo to the system, etc. Hard to test since you can upgrade officially yet due to issue BUG-5. | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-06 | P1 | Ready! You are using Stripe API Version [2026-01-28.clover]. Seeing issues in the log
[Mon, 16 Feb 2026 10:55:01 CST] ERROR websocket.Client.writePump: Error when writing ping message: websocket: close sent | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-07 | P1 | Received this error when running report: Failed to execute 'json' on 'Response': Unexpected end of JSON input | **missing** | **missing** |

**Deployed** | 02-16-06 | BUG-P5-08 | P1 | Free plan only allows 5 clients to be added. Good news, you cant create more than 5 but nothing alerted the user about this. This is the opportunity to upsell and upgrade to Starter - this should be added immediately. | **missing** | **missing** |

---

## Phase 6: Enterprise Readiness

**Deployed** 12 files changed, 310 insertions, 273 deletions (deletions are from the moved
**Deployed** Helpers (lib/audit-log.ts + worker/src/audit-log.ts):

- Clean fire-and-forget pattern with try/catch — audit writes will never crash the app
- API helper extracts IP from x-forwarded-for (first hop) and user-agent
- Worker helper hardcodes actor_scope: 'worker' and nulls out browser fields — correct
  **Deployed** Kill switch (worker/src/kill-switch.ts):
- getActiveKillSwitchLevel() mirrors the existing isKillSwitchActive() logic exactly,
  just returns the level string instead of boolean
- Note: this means two DB round-trips on kill switch hits (one to check, one to get
  level). Acceptable — kill switch blocks are rare events.
  **Deployed** Generation routes (4 routes):
- Consistent pattern: audit kill switch blocks + audit job creation after INSERT
- generate_proposal.requested, generate_contract.requested, etc.
  **Deployed** Worker index.ts:
- Logs completed, failed, retried, cancelled_by_kill_switch with duration_ms and token
  counts
- Captures claimedAt timing at the right place
  **Deployed** Auth routes:
- Login: logs both success (with org lookup) and failed (null org, null user)
- Signup: logs auth.signup.success + auth.invite_code.redeemed separately
  **Deployed** Stripe webhook:
- Logs stripe.webhook.received for every event, then specific action per event type
- Correctly passes orgId: null when org lookup fails (payment_failed, subscription
  updates)
  **Deployed** Tests (16 total):
- 6 API helper tests, 5 worker helper tests, 5 kill switch level tests
- All cover the fire-and-forget contract (never throws)
- Existing login test updated with audit-log mock
  **observation** The getActiveKillSwitchLevel() duplicates queries from isKillSwitchActive(). Could
  refactor to single function, but it's not worth changing now — the duplication is small
  and the functions serve different callers.

---

# 2026-02-28 Phase 6 Smoke Test - Prod

| **Status** | Date | ID  | Priority | Title | Description | Root Cause | The Fix Applied |
| ---------- | ---- | --- | -------- | ----- | ----------- | ---------- | --------------- |

**Open** | 02-28-2026 | BUG-P6-01 | P0 | client_intelligence | Cait not added to the client_intelligence table after NEW user created an account and generated a proposal. User_Id=(BOOTS-TEST-010)a663329d-1f8a-43a3-b0b0-03d23d4038f8 and org_id = 097b9cfc-6a17-4ed9-8f65-fc015cec8cb5.| **Root Cause** | **Fix applied** |
**Open** | 02-28-2026 | BUG-P6-02 | P2 | job | The actual_tokens and actual_cost_cents did populate inside the job table but need verification those are actually correct against the program and why estimated_tokens and estimated_cost_cents are NULL| **Root Cause** | **Fix applied** |
**Open** | 02-28-2026 | BUG-P6-03 | P0 | org_brain | magic onboarding requires a redesign 1) it doesnt work and 2) user should NOT be able to start generating reports or contracts without the system setup. Maybe it's part of my onboarding that i manage for the client until we can scale. This feature belongs either on the main screen where you see the 4 feature pillars or it's included inside the conversational chat where it's friendly magic onboarding "Lets get your account setup" is supposed to take the burdon off the new user and set this up for them in settings. Magic onboarding failed (see image inside testing_images) need a summary document on how this works. What success looks like and root cause why it worked once before and not now. Thoughts is it because i reused the same URL from before on a different user = portal.bootsagentai.com. Multi tenant - this was a new user new id if that is the case. | **Root Cause** | **Fix applied** |
**Open** | 02-28-2026 | BUG-P6-04 | P2 | signup_daily | this table shows no record of this test and user/org | **Root Cause** | **Fix applied** |
**Open** | 02-28-2026 | BUG-P6-05 | P0 | magic_onboarding-kill_switch | I do no know how to test kill switch. We need to plan for this test. Also, the requirements for this switch should transition from "feature" to "policy engine". Kill switches both in schema and code. The next step is making it enterprise-useful: Support tenant-level, user-level, and system-wide kill switches. Make kill switches enforceable at multiple layers: UI actions, API gateway, worker runtime, and model/tool call wrapper. Log every kill-switch decision as an audit event (who, what, why, correlation id), because incident response requires forensic reconstruction. AI RMF emphasizes govern/manage as organizational functions with oversight, not just code paths. | **Root Cause** | **Fix applied** |
**Open** | 02-28-2026 | BUG-P6-06 | P2 | added a new blog for enterprise knowledge | **Root Cause** | **Fix applied** |
**Open** | 02-28-2026 | BUG-P6-07 | P0 | can we clean up our prd files in boots operations > requirements so that becomes the source of truth for managing all change requests | **Root Cause** | **Fix applied** |

---

**Deployed** | TBD | ENHANCEMENT-P6-001 | P2 | UI/UX-CSS | The screens are very light and there should be some accent that makes the boxes pop. Requesting to change the screen backgrounds to a darker gray | cosmetic change | updated css

**Deployed** | TBD | ENHANCEMENT-P6-002 | P2 | UI/UX-TEMPLATES | Allow standard pre-built templates to be added to user account during onboarding (see screen images sent in chat)| Cosmetic Change | updated code

**Deployed** | TBD | ENHANCEMENT-P6-003 | P2 | UI/UX | Image 14 shows how the UI looks in the Problem screen - it's crowded and hard to read. This needs to be clean and professional | Cosmetic Change | updated code

**Deployed** | TBD | ENHANCEMENT-P6-004 | P2 | Report | Light gray on the Proposal report should be darker in the background | Cosmetic Change | updated code

**Deployed** | TBD | ENHANCEMENT-P6-005 | P2 | Proposal | On the Proposal screen where user has 3 options (upload, paste meeting notes or answer a few questions) if they choose answer a few questions replace the robot icon with something more professional | Enhancement customer experience

**Deployed** | TBD | ENHANCEMENT-P1-006 | P2 | Boots Chatbot | Add AI conversational AI to guide users on the proposal and content creation process. This would be a KILLER feature to step up our game against competition.

---

## Verification Checklist

> Run this checklist against production (https://boots-proposals.vercel.app) before changing status for any bug as "closed."

### Proposal Generation

- [ ] Log in with test account (damara@bootsagentai.com / boots2026!)
- [ ] Navigate to New Proposal
- [ ] Upload a multi-page PDF → verify text extraction succeeds, no error modal
- [ ] Paste meeting notes text → click Generate → verify JSON parses correctly, fields populate
- [ ] Paste README.md content → click Generate → verify proposal populates
- [ ] Save the generated proposal → verify it appears in proposals list

### Template Loading

- [ ] Navigate to New Proposal
- [ ] Click "Load Template" → verify template list appears
- [ ] Select a template → verify template data loads into the editor fields
- [ ] Save the template-loaded proposal → verify data persists

### Clear Content Icon

- [ ] Navigate to New Proposal
- [ ] Paste content into the Meeting Notes text box
- [ ] Look for a clear/reset button (X icon) → verify it exists and clears the field
- [ ] Repeat for README.md text box

### Footer Text

- [ ] Navigate to any proposal editor
- [ ] Check the default footer text field
- [ ] Verify it does NOT contain literal `&bull;` text
- [ ] Preview/publish a proposal → verify footer renders correctly

### Vercel Function Timeout (FIXED)

- [x] Background job pattern implemented in Phase 2
- [x] Worker processes jobs on Fly.io with 120s timeout
- [x] API routes return job ID immediately
- [ ] **Note:** Session expiration during polling is now tracked as BUG-007

### Session Expired Error

- [ ] Log in to production
- [ ] Navigate to New Proposal (or ProposalWizard)
- [ ] Upload a multi-page PDF (10+ pages) → click Generate
- [ ] Verify proposal generation completes without "Session Expired" error
- [ ] Verify generation works with meeting notes paste (30+ lines of content)
- [ ] Verify generation works with README.md paste
- [ ] Verify session remains valid during the entire polling window (up to 120s)

### Client Creation in ProposalWizard

- [ ] Open ProposalWizard, navigate to client selection step
- [ ] Choose "Create New Client" and fill in details
- [ ] Proceed through remaining wizard steps
- [ ] Navigate to Clients list → verify new client appears
- [ ] Create a proposal using the new client → verify client association persists

### Client-Service Dependency

- [ ] Create a fresh test scenario (no services exist)
- [ ] Navigate to Clients → attempt to create a new client
- [ ] Verify client can be created WITHOUT pre-existing services
- [ ] Services can be associated later (not required upfront)

### Header Navigation Order

- [ ] Log in and check the header navigation links
- [ ] Verify order is: **Services > Clients > Proposals > Contracts > Reports**
- [ ] Verify all links navigate to the correct pages

### Post-Signup Email Verification Redirect

- [ ] Create a new free account on production
- [ ] Check email for verification link
- [ ] Click verification link
- [ ] Verify user lands on `/login` page (NOT proposals/dashboard)
- [ ] Verify a success message is shown (e.g., "Email verified! Please sign in.")
- [ ] Log in → verify user enters the portal without being kicked out
