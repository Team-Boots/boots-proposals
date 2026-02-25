# Test Inventory — Boots Proposal System

> **Last updated:** 2026-02-24
> **Total:** 436 tests (367 app + 69 worker) across 63 files
> **Status:** ALL PASSING (5 skipped)

## How to Run

```bash
# App tests (from project root)
npm test

# Worker tests
cd worker && npm test

# Run a single test file
npx vitest run __tests__/lib/tier-limits.test.ts

# Run tests matching a pattern
npx vitest run --reporter=verbose | grep "pricing"
```

---

## App Tests (367 tests, 55 files)

### Components (8 files, 66 tests)

**`__tests__/components/PortalHeader.test.tsx`** (8 tests)
- renders user avatar and name
- dropdown contains Settings, Billing, and Logout links
- plan badge shows current plan name
- nav buttons render in correct order (Reports hidden for non-enterprise)
- nav buttons include Reports for enterprise plan
- admin nav item visible when org matches PLATFORM_ADMIN_ORG_ID
- admin nav item hidden for non-admin orgs
- admin nav links to /admin/ai-usage

**`__tests__/components/PricingPage.test.tsx`** (8 tests)
- unauthenticated user sees signup links
- free tier shows Get Started signup link for unauthenticated
- authenticated free user sees upgrade button for starter
- authenticated free user sees current plan for free tier
- authenticated paid user sees current plan indicator
- authenticated starter user sees disabled professional tier (launching soon)
- enterprise tier always shows mailto link
- checkout button calls /api/billing/checkout

**`__tests__/components/SafeHtml.test.tsx`** (32 tests)
- renders allowed HTML tags (strong, em)
- renders list elements (ul, ol, li)
- renders anchor tags with href
- renders br tags
- renders HTML entities correctly
- renders paragraph tags
- strips script tags
- strips onerror attributes
- strips onclick attributes
- strips javascript: URLs from anchors
- strips iframe tags
- strips svg with onload
- strips img tags (not in allowed list)
- strips body tag with onload
- strips nested XSS in math/table
- neutralizes 9 XSS payloads (script, img, svg, injection, iframe, body, input, marquee, details)
- plain text "javascript:" rendered as text
- uses custom tag when specified
- defaults to span tag
- applies className, style, both, and neither

**`__tests__/components/Onboarding.test.tsx`** (4 tests)
- renders welcome screen on first step
- "Skip" button advances to next step
- submitting company info calls API to update org
- final step calls onComplete

**`__tests__/components/UpgradePrompt.test.tsx`** (4 tests)
- renders with resource name and usage counts
- links to /pricing
- can be dismissed
- shows "this month" qualifier for monthly resources

**`__tests__/components/UsageWidget.test.tsx`** (5 tests)
- renders all resource types with correct values
- bar is green when usage < 70%
- bar is gold when usage 70-90%
- bar is red when usage > 90%
- shows "Unlimited" for professional/enterprise resources

**`__tests__/components/AgentProgressDisplay.test.tsx`** (5 tests)
- shows current step text
- shows human review warning when flagged
- does NOT show human review warning when not flagged
- shows done state when status is done
- shows status label for each status type

**`__tests__/components/AgentConversationFeed.test.tsx`** (6 tests)
- renders nothing when entries is empty
- renders strategist entry with positioning
- renders writer entry with note as message
- renders writer entry with message field when provided
- renders reviewer entry with gaps
- renders context entry

**`__tests__/components/EmptyState.test.tsx`** (2 tests)
- renders CTA text matching resource type
- CTA button links to correct create route

**`__tests__/components/ProposalEditor.test.tsx`** (3 tests)
- pricing total auto-calculate: total updates when row amount changes
- auto-save disabled after publish: useAutoSave receives null id
- post-publish redirect: redirects to /proposals after successful publish

---

### Pages (10 files, 32 tests)

**`__tests__/pages/pricing.test.tsx`** (4 tests)
- renders all 4 tier columns with correct prices
- Free tier CTA links to /signup
- Starter CTA links to /signup?plan=starter
- Professional tier shows disabled "Launching March 1st" button

**`__tests__/pages/generate.test.tsx`** (4 tests)
- renders input form in initial phase
- fetches and shows clients in dropdown
- Generate button is disabled when no client selected
- shows back link to proposals

**`__tests__/pages/landing.test.tsx`** (3 tests)
- renders hero section with CTA buttons
- "Start Free" link points to /signup
- "Watch it work" link scrolls to orchestration

**`__tests__/pages/proposals-brain.test.tsx`** (3 tests)
- shows Generate with Boots button
- navigates to /generate when button clicked
- does not render BrainGenerateModal

**`__tests__/pages/proposals-onboarding.test.tsx`** (4 tests)
- shows onboarding when completed_onboarding is false
- shows proposals dashboard when completed_onboarding is true
- shows proposals dashboard when org fetch fails
- passes org name to Onboarding component

**`__tests__/pages/signup.test.tsx`** (3 tests)
- renders invite code field
- renders Request Access mailto link
- invite code field is required

**`__tests__/pages/login-no-invite.test.tsx`** (1 test)
- does NOT have an invite code field

**`__tests__/pages/branding.test.tsx`** (5 tests)
- renders all 3 sections
- loads branding on mount
- save sends PATCH /api/org
- reset clears all fields
- strips empty strings from payload

**`__tests__/pages/billing.test.tsx`** (5 tests)
- renders current plan name and status
- shows invoice history when invoices exist
- shows "No invoices yet" when none exist
- "Change Plan" button calls customer portal API
- shows success banner when ?success=true is in URL

**`__tests__/pages/brain-settings.test.tsx`** (5 tests)
- renders empty state when no entries exist
- entries are grouped by content_type
- form submission calls POST /api/settings/brain
- delete button calls DELETE /api/settings/brain/:id
- content-type select shows helper text

**`__tests__/pages/admin-ai-usage.test.tsx`** (2 tests)
- renders cost summary card with mock data
- redirects non-admin org to /proposals

**`__tests__/pages/client-editor.test.tsx`** (3 tests)
- client can be saved without selecting a service category
- service select label says "Service Category (optional)"
- +Add Service button is visible next to service dropdown

---

### API Routes (16 files, 109 tests)

**`__tests__/api/auth/signup.test.ts`** (10 tests)
- valid signup returns 200 and creates user
- missing email returns 422
- weak password (< 8 chars) returns 422
- existing email returns 409
- plan query param passes correct plan to user_metadata
- missing invite code returns 422
- invalid invite code format returns 422
- nonexistent invite code returns 403
- expired invite code returns 403
- valid invite code allows signup and marks code as used

**`__tests__/api/auth/login.test.ts`** (4 tests)
- valid credentials return 200 with user data
- invalid credentials return 401
- password reset with valid email returns 200
- password reset with nonexistent email still returns 200 (no user enumeration)

**`__tests__/unit/api/auth-callback.test.ts`** (3 tests)
- valid code exchanges session, signs out, and redirects to /login?verified=true
- missing code redirects to /login without verified param
- failed code exchange still redirects to /login without verified

**`__tests__/unit/api/chat.test.ts`** (5 tests)
- returns 401 if not authenticated
- returns 400 if messages missing
- returns 400 if messages empty
- calls Anthropic with correct system prompt and messages
- extracts JSON from `<extracted>` tags in builder mode response
- detects generate action from extracted JSON

**`__tests__/unit/api/org.test.ts`** (10 tests)
- GET returns 401 when not authenticated
- GET returns org data with completed_onboarding field
- GET returns completed_onboarding true for onboarded orgs
- GET returns 500 on database error
- PATCH returns 401 when not authenticated
- PATCH returns 403 when user is not owner or admin
- PATCH returns 400 when no fields provided
- PATCH updates name successfully
- PATCH updates completed_onboarding successfully
- PATCH returns 500 on database error

**`__tests__/unit/api/generate-proposal.test.ts`** (7 tests)
- returns 401 when not authenticated
- returns 400 when notes are missing
- returns 403 when org ai_enabled is false
- returns 503 when global kill switch is active
- returns job id and status on success
- returns 500 on database error
- passes notes in job payload

**`__tests__/unit/api/extract-text.test.ts`** (7 tests)
- returns 401 when not authenticated
- returns 400 when storage_path is missing
- returns 400 when filename is missing
- returns 403 when org ai_enabled is false
- returns 503 when global kill switch is active
- returns job id and status on success
- returns 500 on database error

**`__tests__/unit/api/jobs-poll.test.ts`** (9 tests)
- returns 401 when not authenticated
- returns 404 when job is not found
- returns queued job status
- returns completed job with result
- returns failed job with error
- failed job response includes error_code field
- completed job response includes null error_code
- retried job shows retry_count in status check
- pollJobUntilDone() returns errorCode from failed job

**`__tests__/unit/api/admin-ai-usage.test.ts`** (7 tests)
- returns 401 for unauthenticated requests
- returns 403 for non-admin org
- returns 200 with aggregated cost data for admin org
- period=7d filters to last 7 days
- response includes by-org breakdown with org names
- response includes error_code distribution
- response includes by-job_type breakdown

**`__tests__/unit/api/billing-checkout.test.ts`** (3 tests)
- success_url points to /settings/billing
- cancel_url points to /settings/billing
- free plan user can initiate checkout and gets URL back

**`__tests__/api/billing/checkout.test.ts`** (4 tests)
- valid plan creates checkout session and returns redirect URL
- invalid plan name returns 400
- unauthenticated request returns 401
- already-subscribed org returns 409

**`__tests__/api/webhooks/stripe.test.ts`** (8 tests)
- checkout.session.completed updates org.plan to correct tier
- checkout.session.completed creates subscription record
- invoice.paid creates invoice record with correct amount
- invoice.payment_failed marks subscription as past_due
- customer.subscription.deleted sets org.plan to free
- invalid Stripe signature returns 400
- duplicate event ID is skipped (idempotent)
- unknown event type returns 200 (acknowledge but ignore)

**`__tests__/api/enforce-limits.test.ts`** (6 tests)
- POST /api/proposals succeeds when under limit
- POST /api/proposals returns 403 when at limit
- 403 response body matches expected shape
- POST /api/generate-proposal returns 403 when AI limit reached
- POST /api/contracts returns 403 when contract limit reached
- starter plan user with same count is NOT blocked (higher limit)

**`__tests__/api/brain-generate.test.ts`** (4 tests)
- creates proposal with brain_status queued and returns proposal_id
- returns 400 when client_name is missing
- returns 401 when not authenticated
- returns 500 when supabase insert fails

**`__tests__/api/brain-settings.test.ts`** (7 tests)
- GET returns org-scoped entries
- GET returns empty array when no entries
- POST creates a valid entry
- POST rejects unknown content_type with 400
- POST rejects short content_text with 400
- DELETE removes own entry
- DELETE returns 401 when not authenticated

**`__tests__/api/proposals/versions.test.ts`** (7 tests)
- GET returns paginated versions (DESC)
- GET returns empty array for no versions
- GET returns 401 without session
- POST creates version with incrementing number
- POST auto save_type updates auto_saved_at
- POST returns 404 for missing proposal
- POST returns 401 without session

**`__tests__/api/proposal-outcome.test.ts`** (6 tests)
- sets outcome = won successfully
- sets outcome = lost successfully
- rejects invalid outcome value
- calls rpc to update deal_history in client_intelligence
- returns 401 when not authenticated
- returns 404 when proposal belongs to another org

**`__tests__/api/analytics.test.ts`** (6 tests)
- returns metrics for default 30d period
- period=7d filters correctly
- document_type=proposal filters results
- IP masking hides last 2 octets
- returns 401 without session
- returns zeros for no data

**`__tests__/api/track.test.ts`** (7 tests)
- POST creates page_view without auth
- POST includes all tracking fields
- PATCH updates duration_seconds
- PATCH updates sections_viewed array
- PATCH empty body returns ok without calling update
- PATCH returns 404 for non-existent page view ID
- PATCH returns 200 for existing page view

---

### Lib / Utilities (8 files, 40 tests)

**`__tests__/lib/tier-limits.test.ts`** (5 tests)
- free tier returns correct limits
- starter tier returns correct limits
- professional tier returns Infinity for most limits, 0 for reports
- enterprise tier returns Infinity for all numeric limits
- unknown plan name throws error

**`__tests__/lib/check-limit.test.ts`** (5 tests)
- free org with 2/3 AI proposals -> allowed: true
- free org with 3/3 AI proposals -> allowed: false
- starter org with 24/25 AI proposals -> allowed: true
- professional org with 999 proposals -> allowed: true (unlimited)
- unknown resource type returns allowed: true

**`__tests__/lib/usage.test.ts`** (4 tests)
- returns correct counts when org has data
- returns all zeros for org with no data
- AI proposals count only includes current billing period
- does not count data from other orgs

**`__tests__/lib/stripe.test.ts`** (6 tests)
- returns correct price ID for starter plan
- returns correct price ID for professional plan
- throws error for free plan (no checkout for free)
- throws error for unknown plan name
- returns existing customer ID without calling Stripe
- creates new Stripe customer when stripe_customer_id is null

**`__tests__/lib/useAutoSave.test.ts`** (7 tests)
- triggers save after debounce delay
- skips save when data unchanged
- saveNow() bypasses debounce
- status transitions: saving -> saved on success
- status: error on save failure
- updates lastSavedAt on success
- creates version POST when createVersions=true

**`__tests__/unit/lib/rate-limit.test.ts`** (12 tests)
- first request is always allowed
- tracks remaining count correctly
- blocks requests after max is reached
- returns resetAt timestamp in the future
- blocked response includes correct resetAt
- different IPs are tracked independently
- different routes are tracked independently
- window resets after expiration (using fake timers)
- max:1 allows exactly one request then blocks
- RATE_LIMITS presets: aiGeneration, auth, standard

**`__tests__/unit/lib/auth-helpers.test.ts`** (11 tests)
- getSessionContext: returns null when user is not authenticated
- getSessionContext: returns null when profile has no active_org_id
- getSessionContext: returns null when user has no membership in active org
- getSessionContext: returns session context for authenticated user with org
- getSessionContext: returns correct role from membership
- requireSession: returns Response(401) when not authenticated
- requireSession: returns SessionContext when authenticated
- requireRole: returns Response(401) when not authenticated
- requireRole: returns Response(403) when role is insufficient
- requireRole: returns SessionContext when role is allowed
- requireRole: allows owner role when member is required

**`__tests__/unit/lib/boots-system-prompt.test.ts`** (6 tests)
- returns a non-empty string
- includes Boots identity in all modes
- builder mode includes extraction instructions
- builder mode for contracts mentions contract-specific fields
- support mode includes escalation contact
- includes product knowledge

**`__tests__/unit/lib/boots-knowledge.test.ts`** (4 tests)
- returns a non-empty string
- includes pricing tier info
- includes support contact info
- includes product features

---

### Middleware (1 file, 14 tests)

**`__tests__/middleware.test.ts`** (14 tests)
- unauthenticated: /proposals -> redirect to /login
- unauthenticated: / -> allowed
- unauthenticated: /pricing -> allowed
- unauthenticated: /privacy -> allowed
- unauthenticated: /terms -> allowed
- unauthenticated: /p/some-slug -> allowed
- unauthenticated: /api/auth/signup -> allowed (passthrough)
- unauthenticated: /api/webhooks/stripe -> allowed (passthrough)
- unauthenticated: /api/generate-proposal -> 401 JSON
- authenticated: /login -> redirect to /dashboard
- authenticated: /signup -> redirect to /dashboard
- authenticated: /login?google=returning -> allowed (OAuth flow)
- authenticated: /proposals -> allowed
- unauthenticated: unknown route -> redirect to /login

---

### Integration Tests (3 files, 50 tests)

**`__tests__/integration/job-pipeline.test.ts`** (12 tests)
*Requires real Supabase credentials in .env.local*
- CHECK constraint: can insert generate_proposal, parse_readme, extract_text jobs
- CHECK constraint: rejects unknown job_type
- CHECK constraint: job defaults to queued status
- claim_next_job() RPC: claims queued generate_proposal job
- claim_next_job() RPC: claims queued extract_text job
- claim_next_job() RPC: returns null when no queued jobs
- claim_next_job() RPC: skips non-queued jobs
- claim_next_job() RPC: claims oldest queued job first
- RLS: org A cannot see org B jobs
- RLS: user can cancel own org job

**`__tests__/integration/rls-policies.test.ts`** (26 tests)
*Requires real Supabase credentials in .env.local*
- proposals: Org B cannot SELECT/UPDATE/DELETE/INSERT Org A proposals
- proposals: Org B only sees its own proposals
- contracts: Org B cannot SELECT/UPDATE/DELETE/INSERT Org A contracts
- contracts: Org B only sees its own contracts
- clients: Org B cannot SELECT/UPDATE/DELETE/INSERT Org A clients
- services: Org B cannot SELECT/UPDATE/DELETE Org A services
- reports: Org B cannot SELECT/UPDATE/DELETE/INSERT Org A reports
- reports: Org B only sees its own reports
- public: anon client can see published proposals by slug
- public: anon client cannot see draft proposals
- public: anon client cannot see unpublished reports

**`__tests__/integration/tenant-isolation.test.ts`** (12 tests)
*Requires real Supabase credentials in .env.local*
- proposals: each org can create, see, update, delete only its own
- clients: each org can create, see, update only its own
- contracts: each org can create, see, update only its own
- org_id enforcement: cannot create proposal/contract/client/report with mismatched org_id

---

## Worker Tests (69 tests, 8 files)

**`worker/__tests__/unit/extract-json.test.ts`** (17 tests)
- parses bare JSON object
- parses JSON in ```json fences, ``` fences, surrounding prose
- parses nested JSON objects
- handles whitespace/newlines
- throws on empty string, no JSON, bare array, malformed JSON
- repairs trailing commas before } and ]
- repairs nested trailing commas
- repairs truncated JSON (missing closing braces, mid-array)
- uses greedy regex for outermost braces
- handles JSON in fences with extra whitespace

**`worker/__tests__/unit/jobs.test.ts`** (12 tests)
- writeResult(): calculates actual_cost_cents, writes actual_tokens, skips cost without tokens
- sanitizeErrorForUser(): billing, rate_limit, auth, timeout, ai_overloaded, unknown codes
- shouldRetry(): true for retryable, false for non-retryable
- requeueForRetry(): resets status to queued, clears started_at

**`worker/__tests__/unit/handlers/generate-proposal.test.ts`** (7 tests)
- throws when notes are missing
- throws when job is cancelled
- returns parsed JSON from Claude response
- handles Claude response with JSON in fences
- throws when Claude returns no text block
- throws when Claude returns malformed JSON
- calls Claude with correct model and notes

**`worker/__tests__/unit/handlers/generate-contract.test.ts`** (6 tests)
- calls Anthropic with contract system prompt
- injects org branding into prompt
- returns parsed contract JSON on success
- throws on missing notes
- respects job cancellation
- handles malformed Claude response

**`worker/__tests__/unit/handlers/extract-text.test.ts`** (11 tests)
- throws when storage_path/filename is missing
- throws on download error, no data, empty content, legacy .doc
- extracts text from .txt, .md, .pdf (via unpdf), .docx (via mammoth)
- result has correct shape

**`worker/__tests__/unit/handlers/parse-readme.test.ts`** (4 tests)
- throws when readme is missing
- throws when job is cancelled
- returns parsed JSON from Claude response
- throws when Claude returns malformed response

**`worker/__tests__/unit/handlers/token-tracking.test.ts`** (6 tests)
- generate-proposal returns { data, tokens } shape
- generate-contract returns { data, tokens } shape
- parse-readme returns { data, tokens } shape
- extract-text returns { data } without tokens
- token values match message.usage from mock
- handler result data field contains expected proposal fields

**`worker/__tests__/unit/handlers/dynamic-prompt.test.ts`** (6 tests)
- web_app includes all 10 sections
- marketing excludes Architecture and Tech Stack
- consulting renames Features to Approach
- design renames Architecture to Design System
- org branding overrides company name
- null branding uses Boots AI defaults

---

## Skipped Tests (5)

These are in `__tests__/pages/generate.test.tsx` — skipped due to test environment limitations with file upload mocking.

---

## Common Gotchas

1. **Integration tests need real Supabase**: `job-pipeline`, `rls-policies`, and `tenant-isolation` tests require `.env.local` with valid Supabase credentials. They hit the real database.

2. **Production worker races**: Integration tests that insert + claim jobs can race with the production worker on Fly.io. Tests handle this gracefully but may occasionally behave differently depending on worker activity.

3. **`claim_next_job()` default params**: The RPC's default `p_job_types` may not include all job types. When testing non-default types like `extract_text`, pass `p_job_types` explicitly.

4. **React act() warnings**: Some pricing page tests produce `act()` warnings from async state updates. These are cosmetic — tests still pass correctly.

5. **Mock patterns for Supabase**: Most API tests mock `@/lib/supabase` with `createSupabaseServer` and/or `supabaseAdmin`. The mock chain must match the actual query builder pattern (`.from().select().eq().single()` etc.).

6. **`window.location.href` vs `router.push()`**: Tests for auth redirects must account for full page reloads (`window.location.href`) not client-side navigation.
