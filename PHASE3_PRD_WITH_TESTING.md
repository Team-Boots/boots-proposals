# Phase 3 PRD: Production UI & User Onboarding

**Status**: AUTHORITATIVE -- Source of truth for Phase 3 work
**Goal**: Take the Boots Proposal System from "internal tool that works" to "product that strangers can sign up for, use on a free tier, and upgrade to paid."

---

## What Exists Today

### Working
- AI proposal generation via Fly.io worker (60-second turnaround)
- Full CRUD for proposals, contracts, reports, clients, services
- Multi-tenant Supabase with RLS (org-scoped data isolation)
- Public sharing via slug (`/p/`, `/c/`, `/r/`)
- View tracking on public documents
- Template library (save/load proposal templates)
- PDF/DOCX upload with text extraction
- 3-level kill switch (global, org, job)
- Login with email/password

### Not Working / Missing
- No public landing page (root `/` just redirects to `/new`)
- No signup page (API exists at `/api/auth/signup` but no UI)
- No pricing page
- No middleware -- unauthenticated users can visit protected routes and get silent 401s
- No tier enforcement -- everyone gets unlimited everything
- No Stripe integration -- `stripe_customer_id` column exists but is always null
- No onboarding flow for new users
- No usage tracking or limits
- No billing UI
- No error monitoring in production (Sentry stubs exist, not configured)

### Database Foundation Already In Place
- `organizations.plan` enum: free, starter, professional, enterprise
- `organizations.max_members`, `max_proposals`, `max_contracts` columns
- `organizations.stripe_customer_id`, `stripe_subscription_id` columns
- `subscriptions` table: plan, status, period dates, cancel_at
- `invoices` table: amount, currency, status, stripe_invoice_id
- Auto-provisioning trigger: new signup -> profile + org + owner role

---

## Testing Infrastructure

> **IMPORTANT**: Claude Code must read this section FIRST.
> Tests are a deliverable in every phase. No phase is complete until its tests pass.

### Framework & Tools
- **Unit/Integration**: vitest
- **E2E** (Phase 3.4 only): Playwright
- **Test location**: `__tests__/` mirroring source structure
- **Run command**: `npm test`
- **Verbose run**: `npm test -- --reporter=verbose`
- **Single file run**: `npm test -- __tests__/[path].test.ts`

### Test Rules (Claude Code Must Follow These)
1. Every new source file with logic gets a corresponding test file
2. Tests are written IN THE SAME STEP as the feature, not after
3. Every test file must include: happy path, error case, edge case (minimum)
4. Tests must pass before moving to the next task
5. No `.skip()` or `.todo()` without a written justification in a comment
6. After writing tests, run them and show the output
7. For adding new job types, follow the 10-step checklist in `TESTING_STRATEGY.md`

### Unit vs Integration Test Classification
- **Unit test**: All external dependencies (Supabase, Stripe, Anthropic) are mocked. Tests pure logic and request/response shapes. Fast (<1s).
- **Integration test**: Hits real Supabase (or real Stripe in test mode). Tests actual DB constraints, RLS policies, triggers, and RPCs. Slower (~10s+).
- If the test prompt says "Mock X" — it's a unit test, label it `unit`.

### Test File Naming Convention
```
Source: middleware.ts              -> Test: __tests__/middleware.test.ts
Source: app/api/billing/checkout/route.ts -> Test: __tests__/api/billing/checkout.test.ts
Source: app/api/auth/signup/route.ts      -> Test: __tests__/api/auth/signup.test.ts
Source: lib/usage.ts              -> Test: __tests__/lib/usage.test.ts
Source: lib/tier-limits.ts        -> Test: __tests__/lib/tier-limits.test.ts
Source: components/UpgradePrompt.tsx      -> Test: __tests__/components/UpgradePrompt.test.tsx
```

### Test Counts (must match detailed tables below)
- Phase 3.1: 26 tests (11 middleware + 5 signup + 4 login + 3 landing + 3 pricing)
- Phase 3.2: 29 tests (5 tier-limits + 4 usage + 5 check-limit + 6 enforce-limits + 4 UpgradePrompt + 5 UsageWidget)
- Phase 3.3: 22 tests (4 checkout + 8 webhooks + 6 stripe utils + 4 billing page)
- Phase 3.4: 9 unit/integration tests + 3 E2E tests (4 onboarding + 2 empty state + 3 header)

### Definition of Done (applies to every phase)
- [ ] All new code has corresponding tests
- [ ] All tests pass locally (`npm test`)
- [ ] No skipped tests (`.skip` or `.todo` without justification)
- [ ] Test file exists for every new source file with logic
- [ ] `npm run typecheck` passes
- [ ] `npm run lint` passes

---

## Pricing Tiers

| | Free | Starter | Professional | Enterprise |
|---|---|---|---|---|
| **Price** | $0/mo | $29/mo | $79/mo | Custom |
| **AI Proposals/mo** | 3 | 25 | Unlimited | Unlimited |
| **Proposals (total)** | 10 | 100 | Unlimited | Unlimited |
| **Contracts (total)** | 5 | 50 | Unlimited | Unlimited |
| **Reports (total)** | 5 | 50 | Unlimited | Unlimited |
| **Team Members** | 1 | 3 | 10 | Unlimited |
| **Clients** | 5 | 25 | Unlimited | Unlimited |
| **Templates** | 2 (starter) | Unlimited | Unlimited | Custom |
| **Public Sharing** | Yes | Yes | Yes | Yes |
| **PDF Export** | Watermark | Yes | Yes | Yes |
| **Custom Branding** | No | No | Yes | Yes |
| **API Access** | No | No | Yes | Yes |
| **Priority Support** | No | No | Yes | Yes |

*Prices are starting points. Validate with early users before locking.*

---

## Phase 3.1 -- Public Face & Auth Hardening (Week 1)

**Goal**: A stranger can land on the site, understand the product, and create a free account.

### Features

#### Middleware (`middleware.ts`)
- Redirect unauthenticated users from protected routes to `/login`
- Redirect authenticated users from `/login`, `/signup` to `/proposals`
- Allow public routes: `/`, `/pricing`, `/p/`, `/c/`, `/r/`, `/auth/callback`, `/api/webhooks`
- Pass through ALL `/api/*` routes — API routes handle their own auth via `requireSession()` and return JSON 401s. Middleware must NOT redirect API calls to `/login` (that would return HTML to API clients instead of JSON errors).

**Tests required** (`__tests__/middleware.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Unauthenticated user visiting `/proposals` gets redirected to `/login` | unit |
| 2 | Unauthenticated user visiting `/` is allowed through | unit |
| 3 | Unauthenticated user visiting `/pricing` is allowed through | unit |
| 4 | Unauthenticated user visiting `/p/some-slug` is allowed through | unit |
| 5 | Unauthenticated user visiting `/api/auth/signup` is allowed through (API passthrough) | unit |
| 6 | Unauthenticated user visiting `/api/webhooks/stripe` is allowed through (API passthrough) | unit |
| 7 | Unauthenticated user visiting `/api/generate-proposal` is allowed through (API handles own auth) | unit |
| 8 | Authenticated user visiting `/login` gets redirected to `/proposals` | unit |
| 9 | Authenticated user visiting `/signup` gets redirected to `/proposals` | unit |
| 10 | Authenticated user visiting `/proposals` is allowed through | unit |
| 11 | Unknown route (e.g., `/xyz`) for unauthenticated user redirects to `/login` | unit |

#### Signup Page (`/signup`)
- Email, password, full name, company name
- Plan selection (default to Free, pre-select if coming from pricing CTA)
- Terms of service checkbox
- "Already have an account? Log in"
- On success: email verification -> redirect to onboarding

**Tests required** (`__tests__/api/auth/signup.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Valid signup returns 200 and calls Supabase auth.signUp | unit |
| 2 | Signup with missing email returns 422 | unit |
| 3 | Signup with weak password returns 422 with message | unit |
| 4 | Signup with existing email returns 409 | unit |
| 5 | Signup with plan query param passes correct plan to user_metadata | unit |

#### Login Page Polish (`/login`)
- Add "Don't have an account? Sign up" link
- Add "Forgot password?" link
- Password reset flow (`/forgot-password`, `/reset-password`)

**Tests required** (`__tests__/api/auth/login.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Valid credentials return session/redirect | unit |
| 2 | Invalid credentials return 401 | unit |
| 3 | Password reset request with valid email returns 200 | unit |
| 4 | Password reset request with nonexistent email still returns 200 (no user enumeration) | unit |

#### Landing Page (`/`)
- Hero: headline, subheadline, CTA ("Start Free" + "See Pricing")
- 3-4 feature cards
- Social proof section (placeholder)
- Footer with links
- If user is already authenticated, redirect to `/proposals`

**Tests required** (`__tests__/pages/landing.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders hero section with CTA buttons | unit |
| 2 | "Start Free" link points to `/signup` | unit |
| 3 | "See Pricing" link points to `/pricing` | unit |

#### Pricing Page (`/pricing`)
- Tier comparison table
- CTAs per tier
- FAQ section

**Tests required** (`__tests__/pages/pricing.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders all 4 tier columns with correct prices | unit |
| 2 | Free tier CTA links to `/signup` | unit |
| 3 | Paid tier CTAs link to `/signup?plan=starter` etc. | unit |

#### Sentry Error Monitoring
- Configure `sentry.client.config.ts` and `sentry.server.config.ts` with real DSN
- Add Sentry to worker (`worker/src/sentry.ts`)
- Source maps upload in Vercel build

*No automated tests for Sentry config — verify manually by triggering a test error in dev.*

### Phase 3.1 Exit Criteria
- [ ] Unauthenticated user can visit `/`, understand the product, navigate to `/pricing`, sign up
- [ ] Authenticated user is redirected past landing/login pages
- [ ] Protected routes redirect to `/login` for unauthenticated users
- [ ] Sentry captures errors in both frontend and worker

### Phase 3.1 Test Deliverables
- [ ] `__tests__/middleware.test.ts` — 11 tests, all passing
- [ ] `__tests__/api/auth/signup.test.ts` — 5 tests, all passing
- [ ] `__tests__/api/auth/login.test.ts` — 4 tests, all passing
- [ ] `__tests__/pages/landing.test.tsx` — 3 tests, all passing
- [ ] `__tests__/pages/pricing.test.tsx` — 3 tests, all passing
- [ ] **Phase 3.1 total: 26 new tests**
- [ ] Full suite passes: `npm test` returns 0 exit code
- [ ] No regressions in any existing tests

### Phase 3.1 Claude Code Prompts

**Step 1 prompt:**
```
BUILD: Middleware (middleware.ts)

Requirements:
- Redirect unauthenticated users from protected routes to /login
- Redirect authenticated users from /login, /signup to /proposals
- Allow public routes: /, /pricing, /p/*, /c/*, /r/*, /auth/callback, /api/webhooks/*
- Pass through ALL /api/* routes without redirect — API routes handle their own auth via requireSession() and return JSON 401s. Middleware must NOT redirect API calls to /login.
- Use Supabase auth to check session

Test requirements in __tests__/middleware.test.ts:
1. Unauthenticated user visiting /proposals -> redirected to /login
2. Unauthenticated user visiting / -> allowed through
3. Unauthenticated user visiting /pricing -> allowed through
4. Unauthenticated user visiting /p/some-slug -> allowed through
5. Unauthenticated user visiting /api/auth/signup -> allowed through (API passthrough)
6. Unauthenticated user visiting /api/webhooks/stripe -> allowed through (API passthrough)
7. Unauthenticated user visiting /api/generate-proposal -> allowed through (API handles own auth)
8. Authenticated user visiting /login -> redirected to /proposals
9. Authenticated user visiting /signup -> redirected to /proposals
10. Authenticated user visiting /proposals -> allowed through
11. Unknown route for unauthenticated user -> redirected to /login

Mock the Supabase auth session for these tests. Do not call real Supabase.

After building, run: npm test -- __tests__/middleware.test.ts --reporter=verbose
Show me results. Do not proceed until all 11 tests pass.
```

**Step 2 prompt:**
```
BUILD: Signup API + Signup Page (/signup)

Requirements:
- Page: email, password, full name, company name fields
- Plan selection (default Free, pre-select from ?plan= query param)
- Terms checkbox
- "Already have an account? Log in" link
- API: POST /api/auth/signup creates user via Supabase, the auto-provisioning trigger handles profile + org + owner role
- On success: redirect to email verification or onboarding

Test requirements in __tests__/api/auth/signup.test.ts:
1. Valid signup with all fields returns 200 and creates user
2. Missing email returns 422 with validation error
3. Weak password (< 8 chars) returns 422
4. Existing email returns 409
5. ?plan=starter query param results in org.plan = 'starter'

Mock Supabase auth.signUp and database calls. Do not call real Supabase.

After building, run: npm test -- __tests__/api/auth/signup.test.ts --reporter=verbose
Show me results. Do not proceed until all 5 tests pass.
```

**Step 3 prompt:**
```
BUILD: Login Page Polish (/login) + Password Reset Flow

Requirements:
- Add "Don't have an account? Sign up" link to login page
- Add "Forgot password?" link
- /forgot-password page: email input, sends reset link via Supabase
- /reset-password page: new password input, updates via Supabase

Test requirements in __tests__/api/auth/login.test.ts:
1. Valid credentials return session/redirect
2. Invalid credentials return 401
3. Password reset request with valid email returns 200
4. Password reset request with nonexistent email still returns 200 (prevent user enumeration)

Mock Supabase auth calls.

After building, run: npm test -- __tests__/api/auth/login.test.ts --reporter=verbose
Show me results. Do not proceed until all 4 tests pass.
```

**Step 4 prompt:**
```
BUILD: Landing Page (/) and Pricing Page (/pricing)

Requirements:
Landing page:
- Hero section: headline, subheadline, "Start Free" button -> /signup, "See Pricing" button -> /pricing
- 3-4 feature cards (AI proposals, contracts, client management, public sharing)
- Social proof placeholder section
- Footer with links
- Authenticated users redirect to /proposals (handled by middleware)

Pricing page:
- Tier comparison table matching the pricing tiers in the PRD
- CTA per tier: Free = "Get Started" -> /signup, Starter = "Start Free Trial" -> /signup?plan=starter, Professional = "Start Free Trial" -> /signup?plan=professional, Enterprise = "Contact Us"
- FAQ section

Test requirements in __tests__/pages/landing.test.tsx:
1. Renders hero section with both CTA buttons
2. "Start Free" link has href="/signup"
3. "See Pricing" link has href="/pricing"

Test requirements in __tests__/pages/pricing.test.tsx:
1. Renders all 4 tier columns with correct prices ($0, $29, $79, Custom)
2. Free tier CTA links to /signup
3. Paid tier CTAs include ?plan= query params

After building, run: npm test -- __tests__/pages/ --reporter=verbose
Show me results. Do not proceed until all 6 tests pass.
```

**Step 5 prompt:**
```
BUILD: Sentry Error Monitoring

Requirements:
- Configure sentry.client.config.ts with real DSN from env NEXT_PUBLIC_SENTRY_DSN
- Configure sentry.server.config.ts with DSN from env SENTRY_DSN
- Add Sentry to worker (worker/src/sentry.ts)
- Source maps upload in Vercel build via sentry-cli or @sentry/nextjs

No automated tests for this step — Sentry is config-only.
Verify manually: add a temporary throw new Error("Sentry test") in a dev route and confirm it appears in Sentry dashboard.
```

**Phase 3.1 Checkpoint prompt:**
```
Phase 3.1 is complete. Run the full test suite:
npm test -- --reporter=verbose

Show me:
1. Total tests, passed, failed
2. Any failures with file paths and error messages
3. List of all test files and how many tests each has

Do not start Phase 3.2 until everything passes and there are zero regressions.
```

---

## Phase 3.2 -- Tier Enforcement & Usage Tracking (Week 2)

**Goal**: Free tier users hit limits. Paid tiers get more.

### Features

#### Tier Limits Config (`lib/tier-limits.ts`)
- Create a single source of truth for all tier limits
- Map plan name -> { ai_proposals_per_month, max_proposals, max_contracts, max_reports, max_clients, max_members, max_templates }
- Unlimited = `Infinity` or `null` check
- Export: `getTierLimits(plan: string)` function

**Tests required** (`__tests__/lib/tier-limits.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Free tier returns correct limits (3 AI/mo, 10 proposals, 5 contracts, etc.) | unit |
| 2 | Starter tier returns correct limits (25 AI/mo, 100 proposals, etc.) | unit |
| 3 | Professional tier returns unlimited for all resources | unit |
| 4 | Enterprise tier returns unlimited for all resources | unit |
| 5 | Unknown plan name throws error or defaults to free | unit |

#### Usage Counting (`lib/usage.ts`)
- `getOrgUsage(orgId: string)` -> returns current counts for all resource types
- Uses count queries against existing tables (proposals, contracts, reports, clients, profiles)
- AI proposals count: only proposals generated this billing period (use `created_at` filter)

**Tests required** (`__tests__/lib/usage.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Returns correct counts when org has data | unit |
| 2 | Returns all zeros for org with no data | unit |
| 3 | AI proposals count only includes current billing period, not older months | unit |
| 4 | Does not count proposals from other orgs | unit |

#### Usage Check Middleware (`lib/check-limit.ts`)
- `checkLimit(orgId, resourceType)` -> returns { allowed: boolean, current: number, max: number }
- Used by API routes before creating resources

**Tests required** (`__tests__/lib/check-limit.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Free org with 2/3 AI proposals -> allowed: true | unit |
| 2 | Free org with 3/3 AI proposals -> allowed: false, current: 3, max: 3 | unit |
| 3 | Starter org with 24/25 AI proposals -> allowed: true | unit |
| 4 | Professional org (unlimited) with 999 proposals -> allowed: true | unit |
| 5 | Returns allowed: true for resource types without limits on this plan | unit |

#### API Route Enforcement
- Add usage check before:
  - `POST /api/generate-proposal` (AI proposals/mo limit)
  - `POST /api/proposals` (total proposals limit)
  - `POST /api/contracts` (total contracts limit)
  - `POST /api/reports` (total reports limit)
  - `POST /api/clients` (clients limit)

**Tests required** (`__tests__/api/enforce-limits.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | POST /api/proposals succeeds when under limit | unit |
| 2 | POST /api/proposals returns 403 with upgrade_url when at limit | unit |
| 3 | 403 response body includes { error: "limit_reached", limit, current, max, upgrade_url } | unit |
| 4 | POST /api/generate-proposal returns 403 when AI limit reached | unit |
| 5 | POST /api/contracts returns 403 when contract limit reached | unit |
| 6 | Paid plan user is not blocked (different limits apply) | unit |

#### Upgrade Prompt Component (`components/UpgradePrompt.tsx`)
- Inline card (not modal) shown when user hits a limit
- Shows: "You've used X/Y [resource] this month. Upgrade to [next tier] for more."
- Link to `/pricing`

**Tests required** (`__tests__/components/UpgradePrompt.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders with correct current/max values | unit |
| 2 | Shows correct next tier name based on current plan | unit |
| 3 | CTA links to /pricing | unit |
| 4 | Does not render when allowed: true (no limit hit) | unit |

#### Dashboard Usage Widget
- Add usage summary to `/proposals` or new `/dashboard` page
- Show: X/Y proposals used, X/Y AI generations, X/Y team members
- Progress bars with color coding (green < 70%, yellow 70-90%, red > 90%)

**Tests required** (`__tests__/components/UsageWidget.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders all resource types with correct values | unit |
| 2 | Progress bar is green when usage < 70% | unit |
| 3 | Progress bar is yellow when usage 70-90% | unit |
| 4 | Progress bar is red when usage > 90% | unit |
| 5 | Shows "Unlimited" for professional/enterprise resources | unit |

### Phase 3.2 Exit Criteria
- [ ] Free tier user cannot generate more than 3 AI proposals per month
- [ ] Free tier user cannot create more than 10 total proposals
- [ ] Hitting a limit shows a friendly upgrade prompt, not an error
- [ ] Usage is visible in the UI

### Phase 3.2 Test Deliverables
- [ ] `__tests__/lib/tier-limits.test.ts` — 5 tests, all passing
- [ ] `__tests__/lib/usage.test.ts` — 4 tests, all passing
- [ ] `__tests__/lib/check-limit.test.ts` — 5 tests, all passing
- [ ] `__tests__/api/enforce-limits.test.ts` — 6 tests, all passing
- [ ] `__tests__/components/UpgradePrompt.test.tsx` — 4 tests, all passing
- [ ] `__tests__/components/UsageWidget.test.tsx` — 5 tests, all passing
- [ ] Full suite passes (including all Phase 3.1 tests): `npm test` returns 0 exit code
- [ ] No regressions

### Phase 3.2 Claude Code Prompts

**Step 1 prompt:**
```
BUILD: Tier Limits Config (lib/tier-limits.ts)

Requirements:
- Single source of truth for all plan limits
- Export getTierLimits(plan: string) function
- Plans: free, starter, professional, enterprise
- Free limits: 3 AI proposals/mo, 10 proposals total, 5 contracts, 5 reports, 5 clients, 1 member, 2 templates
- Starter limits: 25 AI proposals/mo, 100 proposals, 50 contracts, 50 reports, 25 clients, 3 members, unlimited templates
- Professional/Enterprise: unlimited everything (use Infinity)
- Use a typed object, not magic numbers scattered in code

Test requirements in __tests__/lib/tier-limits.test.ts:
1. Free tier returns { ai_proposals_per_month: 3, max_proposals: 10, max_contracts: 5, ... }
2. Starter tier returns correct values
3. Professional tier returns Infinity for all numeric limits
4. Enterprise tier returns Infinity for all numeric limits
5. Unknown plan name throws error or defaults to free limits

After building, run: npm test -- __tests__/lib/tier-limits.test.ts --reporter=verbose
Show me results. Do not proceed until all 5 tests pass.
```

**Step 2 prompt:**
```
BUILD: Usage Counting (lib/usage.ts)

Requirements:
- Export getOrgUsage(orgId: string) function
- Returns: { ai_proposals_this_month, total_proposals, total_contracts, total_reports, total_clients, total_members, total_templates }
- Uses SELECT COUNT(*) queries against existing tables
- AI proposals count filters by current billing period (created_at >= start of current month)
- All queries scoped to org_id

Test requirements in __tests__/lib/usage.test.ts:
1. Returns correct counts when org has data (mock Supabase responses)
2. Returns all zeros for org with no data
3. AI proposals count only includes current billing period (mock records from this month and last month, only current month counted)
4. Does not include data from other orgs

Mock the Supabase client. Do not call real Supabase.

After building, run: npm test -- __tests__/lib/usage.test.ts --reporter=verbose
Show me results. Do not proceed until all 4 tests pass.
```

**Step 3 prompt:**
```
BUILD: Usage Check Function (lib/check-limit.ts)

Requirements:
- Export checkLimit(orgId: string, resourceType: string) -> { allowed: boolean, current: number, max: number }
- Uses getTierLimits() from lib/tier-limits.ts and getOrgUsage() from lib/usage.ts
- resourceType values: "ai_proposals", "proposals", "contracts", "reports", "clients", "members", "templates"
- If max is Infinity, always return allowed: true

Test requirements in __tests__/lib/check-limit.test.ts:
1. Free org with 2/3 AI proposals -> { allowed: true, current: 2, max: 3 }
2. Free org with 3/3 AI proposals -> { allowed: false, current: 3, max: 3 }
3. Starter org with 24/25 AI proposals -> { allowed: true, current: 24, max: 25 }
4. Professional org with 999 proposals -> { allowed: true, current: 999, max: Infinity }
5. Resource type without a limit on this plan -> { allowed: true }

Mock getTierLimits and getOrgUsage. Test the logic in isolation.

After building, run: npm test -- __tests__/lib/check-limit.test.ts --reporter=verbose
Show me results. Do not proceed until all 5 tests pass.
```

**Step 4 prompt:**
```
BUILD: API Route Limit Enforcement

Requirements:
- Add checkLimit() call to these existing API routes BEFORE the create operation:
  - POST /api/generate-proposal -> check "ai_proposals"
  - POST /api/proposals -> check "proposals"
  - POST /api/contracts -> check "contracts"
  - POST /api/reports -> check "reports"
  - POST /api/clients -> check "clients"
- If not allowed, return 403 with JSON body:
  { error: "limit_reached", limit: "[resource_type]", current: N, max: N, upgrade_url: "/pricing" }
- If allowed, proceed as normal

Test requirements in __tests__/api/enforce-limits.test.ts:
1. POST /api/proposals succeeds (200/201) when user is under limit
2. POST /api/proposals returns 403 when at limit
3. 403 body matches exact shape: { error: "limit_reached", limit: "proposals", current: 10, max: 10, upgrade_url: "/pricing" }
4. POST /api/generate-proposal returns 403 when AI monthly limit reached
5. POST /api/contracts returns 403 when contract limit reached
6. Starter plan user with same count is NOT blocked (higher limit)

Mock auth session, org lookup, and checkLimit responses.

After building, run: npm test -- __tests__/api/enforce-limits.test.ts --reporter=verbose
Show me results. Do not proceed until all 6 tests pass.
```

**Step 5 prompt:**
```
BUILD: UpgradePrompt Component + UsageWidget Component

Requirements:
UpgradePrompt (components/UpgradePrompt.tsx):
- Inline card shown when a limit is hit (not a modal)
- Props: { resourceType, current, max, currentPlan }
- Shows: "You've used {current}/{max} {resourceType} this month. Upgrade to {nextTier} for more."
- Next tier logic: free -> "Starter ($29/mo)", starter -> "Professional ($79/mo)", professional -> "Contact us"
- CTA button links to /pricing

UsageWidget (for dashboard):
- Shows usage bars for each resource type
- Progress bar colors: green (< 70%), yellow (70-90%), red (> 90%)
- Shows "Unlimited" label for professional/enterprise

Test requirements in __tests__/components/UpgradePrompt.test.tsx:
1. Renders with "You've used 3/3 AI proposals" for free plan
2. Shows "Upgrade to Starter ($29/mo)" for free plan user
3. CTA button has href="/pricing"
4. Does not render at all when passed allowed: true

Test requirements in __tests__/components/UsageWidget.test.tsx:
1. Renders all resource types with correct current/max values
2. Bar is green when usage is 50% (< 70%)
3. Bar is yellow when usage is 80% (70-90%)
4. Bar is red when usage is 95% (> 90%)
5. Shows "Unlimited" text instead of bar for professional plan

After building, run: npm test -- __tests__/components/ --reporter=verbose
Show me results. Do not proceed until all 9 tests pass.
```

**Phase 3.2 Checkpoint prompt:**
```
Phase 3.2 is complete. Run the full test suite (includes Phase 3.1 + 3.2):
npm test -- --reporter=verbose

Show me:
1. Total tests, passed, failed
2. Any failures with file paths and error messages
3. List of ALL test files and how many tests each has

Expected: 55 new Phase 3.2 tests + all prior tests passing.
Do not start Phase 3.3 until everything passes and there are zero regressions.
```

---

## Phase 3.3 -- Stripe Integration & Billing (Week 3)

**Goal**: Users can upgrade, pay, and manage their subscription.

### Features

#### Stripe Checkout (`POST /api/billing/checkout`)
- Creates Stripe Checkout Session
- Accepts: { plan: "starter" | "professional" }
- Looks up Stripe price ID from plan name
- Creates or retrieves Stripe customer for the org
- Redirect user to Stripe-hosted checkout page
- On success: redirect to `/settings/billing?success=true`
- On cancel: redirect to `/pricing`

**Tests required** (`__tests__/api/billing/checkout.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Valid plan creates Stripe checkout session and returns redirect URL | unit |
| 2 | Invalid plan name returns 400 | unit |
| 3 | Unauthenticated request returns 401 | unit |
| 4 | Already-subscribed org returns 409 or redirects to customer portal | unit |

#### Stripe Webhooks (`POST /api/webhooks/stripe`)
- Verify Stripe signature
- Handle events:
  - `checkout.session.completed` -> update org.plan, create subscription record
  - `invoice.paid` -> create invoice record, update subscription period
  - `invoice.payment_failed` -> mark subscription past_due
  - `customer.subscription.updated` -> sync plan changes
  - `customer.subscription.deleted` -> downgrade to free

**Tests required** (`__tests__/api/webhooks/stripe.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | checkout.session.completed updates org.plan to correct tier | unit |
| 2 | checkout.session.completed creates subscription record | unit |
| 3 | invoice.paid creates invoice record with correct amount | unit |
| 4 | invoice.payment_failed marks subscription as past_due | unit |
| 5 | customer.subscription.deleted sets org.plan to 'free' | unit |
| 6 | Invalid Stripe signature returns 400 | unit |
| 7 | Duplicate event (same stripe_event_id) is skipped (idempotent) | unit |
| 8 | Unknown event type returns 200 (acknowledge but ignore) | unit |

*Note on webhook testing*: Mock `stripe.webhooks.constructEvent()` to return fabricated event objects. Each test builds its own event payload. The mock must accept raw body + signature header params to verify the handler passes them correctly.

#### Stripe Helper Utilities (`lib/stripe.ts`)
- `getStripePriceId(plan: string)` -> maps plan name to Stripe price ID
- `createOrGetStripeCustomer(org)` -> creates or retrieves customer

**Tests required** (`__tests__/lib/stripe.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | getStripePriceId("starter") returns correct price ID | unit |
| 2 | getStripePriceId("professional") returns correct price ID | unit |
| 3 | getStripePriceId("free") throws error (no checkout for free) | unit |
| 4 | getStripePriceId("invalid") throws error | unit |
| 5 | createOrGetStripeCustomer returns existing customer when stripe_customer_id set | unit |
| 6 | createOrGetStripeCustomer creates new customer when stripe_customer_id is null | unit |

#### Billing Page (`/settings/billing`)
- Current plan + status
- Usage summary (reuse UsageWidget)
- "Change Plan" button -> Stripe Customer Portal
- Invoice history (from `invoices` table)
- "Cancel Subscription" with confirmation

**Tests required** (`__tests__/pages/billing.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders current plan name and status | unit |
| 2 | Shows invoice history when invoices exist | unit |
| 3 | Shows "No invoices" when none exist | unit |
| 4 | "Change Plan" button calls customer portal API | unit |

#### Downgrade Logic
- When subscription cancelled/expired: org.plan -> 'free'
- If over free limits: read-only mode (can view but not create)
- Grace period: 7 days after payment failure before downgrade
- Data is never deleted on downgrade

*Downgrade logic is tested via the webhook tests (subscription.deleted event).*

### Phase 3.3 Exit Criteria
- [ ] User can upgrade from Free to Starter/Professional via Stripe
- [ ] Webhook correctly updates org plan on payment
- [ ] User can view invoices and cancel subscription
- [ ] Downgrade to free preserves all data but enforces limits

### Phase 3.3 Test Deliverables
- [ ] `__tests__/api/billing/checkout.test.ts` — 4 tests, all passing
- [ ] `__tests__/api/webhooks/stripe.test.ts` — 8 tests, all passing
- [ ] `__tests__/lib/stripe.test.ts` — 6 tests, all passing
- [ ] `__tests__/pages/billing.test.tsx` — 4 tests, all passing
- [ ] Full suite passes (3.1 + 3.2 + 3.3): `npm test` returns 0 exit code
- [ ] No regressions

### Phase 3.3 Claude Code Prompts

**Step 1 prompt:**
```
BUILD: Stripe Helper Utilities (lib/stripe.ts)

Requirements:
- Export getStripePriceId(plan: string) -> returns Stripe price ID string
- Maps: starter -> env.STRIPE_STARTER_PRICE_ID, professional -> env.STRIPE_PRO_PRICE_ID
- Throws error for "free" or unknown plan names
- Export createOrGetStripeCustomer(org) -> returns Stripe customer ID
- If org.stripe_customer_id exists, return it
- If null, create new Stripe customer via stripe.customers.create(), save to org, return ID

Test requirements in __tests__/lib/stripe.test.ts:
1. getStripePriceId("starter") returns STRIPE_STARTER_PRICE_ID
2. getStripePriceId("professional") returns STRIPE_PRO_PRICE_ID
3. getStripePriceId("free") throws error
4. getStripePriceId("garbage") throws error
5. createOrGetStripeCustomer with existing stripe_customer_id returns it without calling Stripe
6. createOrGetStripeCustomer with null stripe_customer_id calls stripe.customers.create and returns new ID

Mock the Stripe SDK and Supabase client. Do not use real API keys.

After building, run: npm test -- __tests__/lib/stripe.test.ts --reporter=verbose
Show me results. Do not proceed until all 6 tests pass.
```

**Step 2 prompt:**
```
BUILD: Stripe Checkout API (POST /api/billing/checkout)

Requirements:
- Accepts JSON body: { plan: "starter" | "professional" }
- Requires authenticated session (return 401 if not)
- Gets org for current user
- Calls createOrGetStripeCustomer(org)
- Calls getStripePriceId(plan)
- Creates Stripe Checkout Session with mode: "subscription"
- Returns { url: session.url } for frontend redirect
- Success redirect: /settings/billing?success=true
- Cancel redirect: /pricing

Test requirements in __tests__/api/billing/checkout.test.ts:
1. Valid plan returns { url: "https://checkout.stripe.com/..." }
2. Invalid plan name returns 400
3. No auth session returns 401
4. Org that already has active subscription returns 409

Mock Stripe SDK, Supabase auth, and org lookup.

After building, run: npm test -- __tests__/api/billing/checkout.test.ts --reporter=verbose
Show me results. Do not proceed until all 4 tests pass.
```

**Step 3 prompt:**
```
BUILD: Stripe Webhook Handler (POST /api/webhooks/stripe)

Requirements:
- Verify Stripe webhook signature using STRIPE_WEBHOOK_SECRET
- Handle these events:
  1. checkout.session.completed -> update organizations.plan, create subscriptions record
  2. invoice.paid -> create invoices record, update subscriptions.current_period_end
  3. invoice.payment_failed -> set subscriptions.status = 'past_due'
  4. customer.subscription.updated -> sync plan from Stripe subscription metadata
  5. customer.subscription.deleted -> set org.plan = 'free', set subscriptions.status = 'canceled'
- Store stripe_event_id to deduplicate (skip if already processed)
- Return 200 for all events (including unknown ones)
- Return 400 for invalid signature

Test requirements in __tests__/api/webhooks/stripe.test.ts:
1. checkout.session.completed updates org.plan to "starter"
2. checkout.session.completed creates a subscription record
3. invoice.paid creates an invoice record with correct amount
4. invoice.payment_failed sets subscription status to "past_due"
5. customer.subscription.deleted sets org.plan to "free"
6. Invalid signature returns 400
7. Duplicate event ID (already in DB) returns 200 but skips processing
8. Unknown event type returns 200

Mock Stripe constructEvent, Supabase queries. Each test should set up the specific event payload.

After building, run: npm test -- __tests__/api/webhooks/stripe.test.ts --reporter=verbose
Show me results. Do not proceed until all 8 tests pass.
```

**Step 4 prompt:**
```
BUILD: Billing Page (/settings/billing)

Requirements:
- Show current plan name and subscription status
- Reuse UsageWidget from Phase 3.2
- "Change Plan" button: calls /api/billing/portal to get Stripe Customer Portal URL, redirects
- Invoice history table: date, amount, status, Stripe receipt link
- "Cancel Subscription" button with confirmation dialog
- Build /api/billing/portal route: creates Stripe billing portal session

Test requirements in __tests__/pages/billing.test.tsx:
1. Renders plan name ("Free", "Starter", etc.) and status
2. Shows invoice rows when org has invoices
3. Shows "No invoices yet" when no invoices exist
4. "Change Plan" button triggers portal redirect

Mock fetch calls to /api/billing/portal and Supabase data.

After building, run: npm test -- __tests__/pages/billing.test.tsx --reporter=verbose
Show me results. Do not proceed until all 4 tests pass.
```

**Phase 3.3 Checkpoint prompt:**
```
Phase 3.3 is complete. Run the full test suite (includes Phase 3.1 + 3.2 + 3.3):
npm test -- --reporter=verbose

Show me:
1. Total tests, passed, failed
2. Any failures with file paths and error messages
3. List of ALL test files and how many tests each has

Expected: 77 new Phase 3.1-3.3 tests + all prior tests passing.
Do not start Phase 3.4 until everything passes and there are zero regressions.
```

---

## Phase 3.4 -- Onboarding & Polish (Week 4)

**Goal**: New users feel guided. Existing UI is tight.

### Features

#### Onboarding Flow (first login after signup)
1. Welcome screen: "Let's set up your workspace"
2. Company info: name, logo upload (optional)
3. First action prompt: "Create your first proposal" or "Import existing data"
4. Skip option at every step

**Tests required** (`__tests__/components/Onboarding.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders welcome screen on first step | unit |
| 2 | "Skip" button advances to next step | unit |
| 3 | Completing company info calls API to update org (mock fetch) | unit |
| 4 | Final step redirects to /proposals | unit |

#### Empty States
- All list pages show helpful empty state with CTA
- Not just "No data found"

**Tests required** (`__tests__/components/EmptyState.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders CTA text matching resource type ("Create your first proposal") | unit |
| 2 | CTA button links to correct create route | unit |

#### Navigation Updates
- User avatar/menu dropdown in PortalHeader
- Settings section: Profile, Billing, Team Members
- Current plan badge in header

**Tests required** (`__tests__/components/PortalHeader.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders user avatar and dropdown | unit |
| 2 | Dropdown contains Settings, Billing, Logout links | unit |
| 3 | Plan badge shows current plan name | unit |

#### Polish Pass
- Loading skeletons for all list pages
- Error boundaries with retry buttons
- Mobile responsive check
- Form validation improvements
- Toast notifications

*Polish items are manually verified. No automated tests required for responsive/visual checks.*

### Phase 3.4 Exit Criteria
- [ ] New user has guided first experience
- [ ] Empty states guide users to take action
- [ ] Settings page exists with profile, billing, team management
- [ ] No broken layouts on mobile

### Phase 3.4 Test Deliverables
- [ ] `__tests__/components/Onboarding.test.tsx` — 4 tests, all passing
- [ ] `__tests__/components/EmptyState.test.tsx` — 2 tests, all passing
- [ ] `__tests__/components/PortalHeader.test.tsx` — 3 tests, all passing
- [ ] Full suite passes (3.1 + 3.2 + 3.3 + 3.4): `npm test` returns 0 exit code
- [ ] No regressions

### Phase 3.4 E2E Test Deliverables
- [ ] `e2e/signup-to-proposal.spec.ts` — New user signs up -> completes onboarding -> creates first proposal
- [ ] `e2e/free-tier-limit.spec.ts` — Free user creates proposals until limit -> sees upgrade prompt -> navigates to pricing
- [ ] `e2e/upgrade-flow.spec.ts` — User clicks upgrade -> Stripe checkout session created -> (mock) webhook fires -> plan updates in UI

**E2E Data Seeding Strategy**: Create `e2e/helpers/seed.ts` using the Supabase admin client (service role key from env). Each test seeds its own data in `beforeAll` and cleans up in `afterAll`, same pattern as our integration tests. For `free-tier-limit.spec.ts`, seed a user + org with 3 existing `generate_proposal` jobs (status: completed) so the limit is already hit. Never share state between E2E test files.

### Phase 3.4 Claude Code Prompts

**Step 1 prompt:**
```
BUILD: Onboarding Flow

Requirements:
- Multi-step flow shown on first login (check if org has completed_onboarding flag)
- Step 1: Welcome screen with "Let's set up your workspace"
- Step 2: Company info form (name prefilled from signup, logo upload optional)
- Step 3: First action prompt ("Create your first proposal" or "Import existing data")
- "Skip" button on every step
- On completion: set org.completed_onboarding = true, redirect to /proposals

Test requirements in __tests__/components/Onboarding.test.tsx:
1. Renders welcome screen text on initial render
2. "Skip" button moves to next step
3. Submitting company info calls API to update org
4. Final step redirects to /proposals

After building, run: npm test -- __tests__/components/Onboarding.test.tsx --reporter=verbose
Show me results. Do not proceed until all 4 tests pass.
```

**Step 2 prompt:**
```
BUILD: Empty States + Navigation Updates

Requirements:
Empty States:
- Reusable EmptyState component with props: { resourceType, createRoute, createLabel }
- Use on: proposals, contracts, reports, clients, templates list pages
- Example: "You don't have any proposals yet. Create your first proposal."

Navigation:
- Add user avatar + dropdown menu to PortalHeader
- Dropdown links: Settings (/settings), Billing (/settings/billing), Logout
- Add plan badge next to avatar showing current plan name

Test requirements in __tests__/components/EmptyState.test.tsx:
1. Renders "Create your first proposal" when resourceType="proposal"
2. CTA button links to /proposals/new

Test requirements in __tests__/components/PortalHeader.test.tsx:
1. Renders user avatar and name
2. Dropdown contains links to /settings, /settings/billing, and logout
3. Plan badge shows "Free" for free plan user

After building, run: npm test -- __tests__/components/ --reporter=verbose
Show me results. Do not proceed until all 5 new tests pass.
```

**Step 3 prompt:**
```
BUILD: Polish Pass

Requirements:
- Add loading skeletons to all list pages (proposals, contracts, clients, reports)
- Add ErrorBoundary wrapper with "Something went wrong. Try again." + retry button
- Add toast notifications using a lightweight library (react-hot-toast or similar) for save/delete/publish
- Improve form validation: inline error messages below fields, not alert() popups

No automated tests for this step. These are visual/UX improvements.
After building, run the full test suite to make sure nothing broke:
npm test -- --reporter=verbose
Show me results. Zero failures required.
```

**Step 4 prompt:**
```
BUILD: E2E Tests (Playwright)

Install Playwright if not already set up:
npx playwright install --with-deps chromium

Create 3 E2E test files:

e2e/signup-to-proposal.spec.ts:
1. Visit /
2. Click "Start Free"
3. Fill signup form, submit
4. Complete onboarding steps (or skip)
5. Arrive at /proposals
6. Click "Create Proposal"
7. Verify proposal creation form loads

e2e/free-tier-limit.spec.ts:
1. In beforeAll: use Supabase admin client (from e2e/helpers/seed.ts) to create a test user + org with 3 completed generate_proposal jobs (hitting the free tier AI limit)
2. Login as that user via the /login page
3. Try to generate an AI proposal
4. Verify upgrade prompt appears with correct message
5. Click upgrade link, verify navigation to /pricing
6. In afterAll: clean up seeded data via admin client

e2e/upgrade-flow.spec.ts:
1. Login as free tier user
2. Navigate to /pricing
3. Click "Start Free Trial" on Starter tier
4. Verify /api/billing/checkout is called with plan: "starter"
5. (Don't actually redirect to Stripe — mock the checkout session URL)

Run: npx playwright test --reporter=list
Show me results. All 3 E2E tests must pass.
```

**Phase 3.4 Checkpoint (FINAL) prompt:**
```
Phase 3.4 is complete. This is the FINAL checkpoint for all of Phase 3.

Run everything:
1. npm test -- --reporter=verbose
2. npx playwright test --reporter=list
3. npm run typecheck
4. npm run lint

Show me:
1. Unit/Integration: total tests, passed, failed (expected 242+: 156 existing + 86 new Phase 3)
2. E2E: total tests, passed, failed (expected 3)
3. TypeScript: pass/fail
4. Lint: pass/fail

ALL must pass with zero failures before Phase 3 is marked complete.
```

---

## Out of Scope for Phase 3

These are real features but not needed for launch:
- Custom domains / white-label branding (Phase 4)
- API key generation and external API access (Phase 4)
- Team invitations with email (Phase 4 -- for now, owner-only)
- SSO / OAuth providers beyond email (Phase 4)
- Advanced analytics / reporting dashboard (Phase 4)
- Contract e-signatures (Phase 5)
- Multi-language support (Phase 5)

---

## Technical Decisions

### Stripe vs. Alternatives
**Decision: Stripe.** Database already has `stripe_customer_id` and `stripe_subscription_id` columns. Stripe Checkout + Customer Portal minimizes custom billing UI work. Webhooks handle state sync.

### Middleware Approach
**Decision: Next.js `middleware.ts` at root.** Centralized route protection instead of per-page checks. Catches unauthenticated access at the edge before page loads.

### Usage Counting
**Decision: Query-time counts, not a separate counter table.** For our scale (< 1000 orgs near-term), `SELECT COUNT(*) FROM proposals WHERE org_id = $1` is fast enough. Add a materialized counter table if performance becomes an issue.

### Upgrade Prompts
**Decision: Inline nudges, not hard walls.** Users should feel guided toward upgrading, not punished. Show what they're missing, not what they can't do.

---

## Risk & Mitigation

### Risk: Stripe webhook failures
**Mitigation**: Webhook endpoint must be idempotent. Store `stripe_event_id` to deduplicate. Add retry logic. Sentry alerting on webhook errors.
**Test coverage**: `__tests__/api/webhooks/stripe.test.ts` tests 6 and 7 (invalid signature, duplicate event).

### Risk: Users abuse free tier
**Mitigation**: Rate limits on AI generation (server-side, not just UI). Kill switch can disable AI per-org. Monitor usage patterns via Supabase queries.
**Test coverage**: `__tests__/api/enforce-limits.test.ts` tests all limit enforcement paths.

### Risk: Worker goes down during paid user session
**Mitigation**: Kill switches already exist. Sentry monitoring (Phase 3.1). Fly.io auto-restart on crash. Job timeout (120s) prevents zombie jobs. Users see "generation failed, try again" not infinite spinner.

### Risk: Breaking existing functionality during UI overhaul
**Mitigation**: Ship incrementally per sub-phase. Each phase has exit criteria AND test deliverables. Full test suite runs between every phase. No phase starts until previous tests all pass.
**Test coverage**: Full regression suite (242+ tests by end of Phase 3) runs at every phase checkpoint.

### Backup: "Pull the plug" options
- **Global kill switch**: Disable all AI generation instantly via `system_settings` table
- **Per-org kill switch**: Disable AI for a specific abusive org
- **Vercel rollback**: One-click revert to previous deployment
- **Fly.io rollback**: `fly releases` + `fly deploy --image` to previous version
- **Stripe test mode**: All billing development uses Stripe test keys first

---

## Success Metrics

After Phase 3 is complete:
1. A stranger can find the site, understand the value, sign up, and generate a proposal in under 3 minutes
2. Free users hit tier limits and see upgrade prompts
3. At least one test payment processes end-to-end through Stripe
4. Error monitoring catches issues before users report them
5. The product feels like a real SaaS, not a developer prototype
6. **Test health**: 242+ automated tests (156 existing + 86 new Phase 3), 3 E2E tests, all passing, covering every API route, limit enforcement path, and billing webhook

---

## Final Checklist (Before Marking Phase 3 Complete)

```
[ ] All features from all 4 sub-phases are built
[ ] All test deliverables from all 4 sub-phases exist
[ ] npm test passes with 0 failures (242+ tests: 156 existing + 86 Phase 3)
[ ] npx playwright test passes with 0 failures (3 E2E tests)
[ ] npm run typecheck passes
[ ] npm run lint passes
[ ] No .skip() or .todo() tests without justification
[ ] Test audit completed: reviewed what's tested vs. what's missing
[ ] Sentry confirmed capturing errors in dev
[ ] Stripe test mode payment processes end-to-end
```
