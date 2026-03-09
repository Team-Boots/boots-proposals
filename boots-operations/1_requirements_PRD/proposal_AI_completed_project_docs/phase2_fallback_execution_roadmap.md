# Phase 2 PRD: SaaS Product Build

> **Product:** Boots Portal (boots-proposal-system)
> **Phase:** 2 of 4 — SaaS Product
> **Author:** Generated from Phase 1 retrospective + SAAS_ROADMAP.md
> **Date:** February 10, 2026
> **Prerequisite:** Phase 1 complete (multi-tenant DB, Supabase Auth, RLS, CI/CD, 90 tests passing) + Vercel timeout resolution (see Prerequisites below)
> **Timeline:** Weeks 3-5 (75-85 hours estimated)

---

## Phase 2 Prerequisites (Resolve BEFORE Starting Build)

> **BLOCKER:** Phase 2 cannot begin until the Vercel function timeout issue is resolved. Every AI-powered feature in Phase 2 (and Phase 3, 4) depends on this.

### The Problem
Claude API proposal generation takes 30-60+ seconds. Vercel Hobby plan hard-limits serverless functions at 10 seconds. The `maxDuration: 60` setting in `vercel.json` is **silently ignored** on Hobby/Free plans. This was discovered late in Phase 1 when the agent team shipped two speculative "fixes" without diagnosing the root cause. See PHASE1_LESSONS_LEARNED.md section 6 for the full post-mortem.

### Decision Required: Pick One

| # | Option | What It Means | Cost | Recommendation |
|---|--------|--------------|------|----------------|
| A | **Upgrade to Vercel Pro** | `maxDuration: 60` works. Quick unblock. Doesn't solve the architecture problem — 60s ceiling could still be hit by report generation. | $20/mo per team member | Quick fix only. Not long-term. |
| B | **Client-side generation via proxy** | Browser calls Anthropic API through a thin server proxy that injects the API key. No serverless timeout. | Free but requires secure proxy design to protect API key. | Viable for MVP. |
| C | **Background job pattern** | API route creates a job record, returns job ID immediately. Supabase Edge Function (or worker) runs the AI generation async. Client polls for completion. | Architecture change (add job queue table, polling UI, edge function). | **Recommended.** Solves the timeout problem permanently for all AI features. |
| D | **Reduce generation scope** | Make Claude generate less content so it finishes in <10s. | Degrades the product. | Not recommended. |

### Why This Matters for Phase 2
Phase 2 adds onboarding Step 4 (guided first proposal creation), which calls Claude for proposal generation. If the timeout isn't resolved, a new user's very first experience is a stalled, failing generation. That kills signup-to-value conversion.

### Action Items Before Phase 2 Build Starts
1. **Damara:** Confirm current Vercel plan (vercel.com → Settings → Billing)
2. **Damara:** Choose Option A, B, or C from above
3. **Engineering (first Phase 2 task):** Implement the chosen option
4. **Verify:** Generate a full proposal from a multi-page PDF on production — must complete without timeout

---

## Problem Statement

Boots Portal completed Phase 1: the database is multi-tenant, auth uses Supabase, RLS isolates tenants, and CI/CD exists. But there is no self-service product. Users cannot sign up, there is no dashboard, no settings, no onboarding, and no public landing page. The app still looks and navigates like a single-tenant admin tool. Without Phase 2, there is no SaaS product to monetize.

Phase 1 also exposed serious orchestration failures in the agent-team build process. Eight specific mistakes caused 3+ round-trips with the owner to fix integration bugs that should have been caught internally. The most damaging: the agent team shipped two speculative "fixes" for the Vercel timeout without diagnosing the root cause, only admitting the real constraint when the owner demanded transparency. Phase 2 is UI-heavy, meaning every deliverable must work in a real browser. The orchestration plan must be redesigned to prevent the same class of failures.

**Who is affected:** The business owner (cannot launch or sell the product), and future customers (cannot sign up or use the product).

**Impact of not solving:** No revenue path. The entire 10-week roadmap stalls at a backend-only prototype.

---

## Goals

1. **Self-service signup works end-to-end.** A new user can visit the landing page, sign up with email+password, complete onboarding, and create their first proposal — without any manual database intervention.
2. **Dashboard provides org-scoped visibility.** Logged-in users see their proposals, contracts, clients, and activity in a unified dashboard filtered to their organization.
3. **Settings suite enables org management.** Users can update org branding, invite team members, manage roles, and update their account.
4. **Landing page converts visitors to signups.** A public-facing page with hero, features, pricing, and CTAs that communicates the value proposition.
5. **Zero integration bugs ship to the owner.** All agent-delivered work is smoke-tested before declaring complete. No repeat of Phase 1's 3-bugs-in-5-minutes scenario.
6. **40%+ test coverage.** E2E tests cover signup, login, proposal CRUD, and dashboard rendering.

---

## Non-Goals

1. **Billing / Stripe integration.** That is Phase 3. No payment UI, no plan limits, no upgrade flows in Phase 2.
2. **Transactional emails beyond verification.** Welcome emails, invite emails, and notification emails are Phase 3. Email verification on signup IS in scope (P0).
3. **E-signatures or invoicing.** Listed in enhancements but out of scope for Phase 2.
4. **Report Builder UI redesign.** The Report Builder works as-is. No changes in Phase 2.
5. **Mobile-first responsive polish.** Basic responsiveness is acceptable. Full mobile polish is Phase 4.
6. **OAuth providers beyond email+password.** Google OAuth and magic link are Phase 2 stretch goals, not requirements.

---

## User Stories

### New Visitor
- As a visitor, I want to see a landing page that explains what Boots Portal does so I can decide whether to sign up.
- As a visitor, I want to see pricing tiers so I can understand what I get at each level.
- As a visitor, I want to click "Get Started" and reach a signup form so I can create an account.

### New User (Signup + Onboarding)
- As a new user, I want to sign up with my email and password so I can create an account.
- As a new user, I want auto-provisioning to create my org, profile, and membership so I don't have to configure anything manually.
- As a new user, I want a 4-step onboarding wizard (org details, branding, first client, first proposal) so I know what to do next.
- As a new user, I want to reach my dashboard within 60 seconds of signing up so I feel productive immediately.

### Authenticated User (Dashboard)
- As a user, I want a sidebar-based layout with navigation to proposals, contracts, clients, services, and reports so I can access everything from one place.
- As a user, I want a dashboard with overview stats (proposal count, contract count, client count, page views) so I can see my business at a glance.
- As a user, I want an activity feed showing recent actions so I know what happened since my last visit.
- As a user, I want empty states with CTAs when I have no data so I know how to get started.

### Org Admin (Settings)
- As an org owner, I want to update my organization name, logo, and branding colors so my proposals and contracts reflect my brand.
- As an org owner, I want to invite team members by email so they can collaborate in my org.
- As an org owner, I want to assign roles (admin, member, viewer) so I can control what team members can do.
- As an org owner, I want to remove team members so I can manage access.
- As a user, I want to update my profile (name, password) and delete my account so I have control over my data.

---

## Requirements

### P0 — Must-Have

#### 2.1 UI Architecture
| # | Requirement | Acceptance Criteria |
|---|------------|-------------------|
| 2.1.1 | Build `AppSidebar` component | Org header with logo/name, nav links (Dashboard, Proposals, Contracts, Clients, Services, Reports), user footer with name + logout. Collapses on smaller screens. |
| 2.1.2 | Build `AppLayout` wrapper | Sidebar + topbar + scrollable content area. All authenticated pages render inside this layout. |
| 2.1.3 | Build `TopBar` component | Breadcrumb trail + user menu dropdown + quick action button ("New Proposal"). |
| 2.1.4 | Migrate URL structure | `/` serves the public landing page. `/dashboard` is the authenticated home. `/login` and `/signup` are public auth pages. All existing routes (`/proposals`, `/contracts`, etc.) render inside `AppLayout`. |
| 2.1.5 | Update proxy matcher | All new routes (`/dashboard`, `/settings/*`, `/onboarding/*`) added to `config.matcher` in `proxy.ts`. Verified with curl test against each route. |
| 2.1.6 | Remove `PortalHeader` component | Delete `components/PortalHeader.tsx` entirely. All navigation moves to `AppSidebar`. Remove all imports/references to `PortalHeader` across the codebase. |

#### 2.2 Auth Pages & Onboarding
| # | Requirement | Acceptance Criteria |
|---|------------|-------------------|
| 2.2.1 | Build login page | Email + password form. Uses `@supabase/ssr` `createBrowserClient`. After successful login, redirects with `window.location.href = '/dashboard'`. Shows error on bad credentials. |
| 2.2.2 | Build signup page | Email, password, full name, org name. Calls Supabase Auth `signUp` with `emailRedirectTo` pointing to `/auth/callback`. Auto-provisioning trigger creates org + profile + membership. After signup, shows "Check your email to verify your account" message. User clicks verification link → lands on `/auth/callback` → redirects to `/onboarding`. |
| 2.2.5 | Email verification flow | Supabase Auth email verification enabled. Signup sends verification email. User cannot log in until email is verified. `/auth/callback` route handles the verification token exchange. Show clear error message if user tries to log in with unverified email. |
| 2.2.3 | Build forgot-password page | Email input. Calls `resetPasswordForEmail`. Shows confirmation message. |
| 2.2.4 | Build 4-step onboarding wizard | Step 1: Org details (name, industry dropdown). Industry options: "Consulting Agency", "Small Business Owner", "Freelancer — Developer", "Freelancer — Designer", "Freelancer — Consultant", "Local Service Business", "Other". Step 2: Branding (logo upload, primary color). Step 3: Add first client (name, email). Step 4: Create first proposal (guided). Each step saves to DB. Can skip steps. Redirects to `/dashboard` on completion. |

#### 2.3 Dashboard
| # | Requirement | Acceptance Criteria |
|---|------------|-------------------|
| 2.3.1 | Build dashboard page | 4 `OverviewCard` stats: total proposals, total contracts, total clients, total page views. Data fetched from org-scoped API routes. |
| 2.3.2 | Build `ActivityFeed` component | Shows 10 most recent actions (created proposal, published contract, new client added, etc.) with timestamps. Org-scoped. |
| 2.3.3 | Build `EmptyState` component | Shown when org has zero proposals/contracts/clients. Includes CTA button ("Create your first proposal"). |
| 2.3.4 | Build `StatusBadge` component | Colored pills for draft/published/signed/active/completed status values. Reusable across proposals, contracts. |

#### 2.4 Settings Suite
| # | Requirement | Acceptance Criteria |
|---|------------|-------------------|
| 2.4.1 | Build `SettingsLayout` | Sub-navigation (Organization, Team, Account, Billing placeholder) + content area. Renders inside `AppLayout`. |
| 2.4.2 | Organization settings | Edit org name, upload logo, set primary/accent colors, set default footer text. Saves to `organizations.settings` JSONB column. `useBrand()` hook reads from this. |
| 2.4.3 | Team settings | List current org members with roles. Invite by email (creates invite record). Change member roles. Remove members. Only owner/admin can access. |
| 2.4.4 | Account settings | Edit display name, change password, delete account (with confirmation modal). |

#### 2.5 Landing Page
| # | Requirement | Acceptance Criteria |
|---|------------|-------------------|
| 2.5.1 | Build public landing page | Hero section with headline + CTA. Features grid with 6 specific features: 1) **Clients** — client management and CRM-lite, 2) **Proposals** — AI-powered proposal generation from meeting notes, 3) **Contracts** — one-click proposal-to-contract conversion, 4) **Documents** — PDF/DOCX upload and AI extraction, 5) **Builder** — AI report builder for complex structured documents, 6) **Settings** — white-label branding, team management, extensions and integrations. How-it-works (3 steps). Pricing table (4 tiers). FAQ accordion. Footer CTA. |
| 2.5.2 | Build `PricingTable` component | 4 tiers: Free, Pro ($29/mo), Business ($79/mo), Enterprise (Contact Us). Feature comparison per tier. "Get Started" button on each. |
| 2.5.3 | Build `PublicLayout` | Header (logo + "Login" + "Get Started" buttons) + footer (links, copyright). Used by landing page, login, signup, legal pages. |
| 2.5.4 | Light theme for public pages | CSS variables for light background, dark text. Public pages use light theme. Authenticated app keeps dark theme. |

#### 2.6 White-Label System
| # | Requirement | Acceptance Criteria |
|---|------------|-------------------|
| 2.6.1 | Create `BrandProvider` context | React context that reads org branding from the session/org data. Provides `useBrand()` hook returning `{ name, logo, primaryColor, accentColor, footerText }`. |
| 2.6.2 | Replace all `BRAND` imports | Every component currently importing from `config/brand.ts` switches to `useBrand()`. Fallback to defaults when no org branding is set. |

### P1 — Nice-to-Have

| # | Requirement | Notes |
|---|------------|-------|
| P1.1 | Google OAuth on login/signup | Add "Sign in with Google" button. Requires Supabase Auth Google provider setup. |
| P1.2 | Magic link login | "Email me a login link" option on login page. |
| P1.3 | Org switcher in sidebar | For users who belong to multiple orgs. Dropdown in sidebar header to switch `active_org_id`. |
| P1.4 | `DataTable` component | Sortable, filterable table component for proposals list, clients list, team members list. |

### P2 — Future Considerations

| # | Requirement | Phase |
|---|------------|-------|
| P2.1 | Billing settings page (Stripe) | Phase 3 |
| P2.2 | ~~Email verification on signup~~ | ~~Phase 3~~ — **MOVED TO P0 (Req 2.2.5)** per Damara's decision 02-10-26 |
| P2.3 | Role-based route protection (viewer can't edit) | Phase 3 |
| P2.4 | Audit logging for settings changes | Phase 3 |

---

## Success Metrics

### Leading Indicators (change within Phase 2)
- Signup-to-dashboard time < 60 seconds (measure from form submit to dashboard render)
- Zero build errors when deploying to Vercel production
- Zero agent-delivered bugs found by the owner during acceptance testing
- All new routes return 401 JSON (not 500) when hit without auth (verified by curl)

### Lagging Indicators (measurable after Phase 2)
- 40%+ code coverage (up from current baseline)
- E2E test suite covers: signup → login → dashboard → create proposal → publish → view public link
- All 10 Phase 1 build rules documented and enforced in every agent's output

---

## Agent Team Orchestration Plan for Phase 2

> This section replaces the ad-hoc agent spawning used in Phase 1. Every change addresses a specific Phase 1 failure.

### Team Structure

| Agent | Role | Owns Files | Does NOT Touch |
|-------|------|-----------|---------------|
| **Lead** | Coordination only (delegate mode) | No code files | Everything |
| **layout-builder** | AppSidebar, AppLayout, TopBar, PublicLayout, URL migration | `components/AppSidebar.tsx`, `components/AppLayout.tsx`, `components/TopBar.tsx`, `components/PublicLayout.tsx`, `app/layout.tsx`, `app/dashboard/layout.tsx` | Auth pages, settings, landing page |
| **auth-ui-builder** | Login, signup, forgot-password, onboarding wizard | `app/login/page.tsx`, `app/signup/page.tsx`, `app/forgot-password/page.tsx`, `app/onboarding/*` | Sidebar, dashboard, settings |
| **dashboard-builder** | Dashboard page, OverviewCards, ActivityFeed, EmptyState, StatusBadge | `app/dashboard/page.tsx`, `components/OverviewCard.tsx`, `components/ActivityFeed.tsx`, `components/EmptyState.tsx`, `components/StatusBadge.tsx` | Auth pages, settings, landing page |
| **settings-builder** | SettingsLayout, org/team/account settings, BrandProvider | `app/settings/*`, `components/BrandProvider.tsx`, `lib/brand-context.tsx` | Auth pages, dashboard, landing page |
| **landing-builder** | Landing page, PricingTable, light theme CSS | `app/page.tsx` (root), `components/PricingTable.tsx`, `styles/public-theme.css` | Authenticated pages |
| **verify-agent** | Smoke testing, integration testing, curl verification | `__tests__/` only | No production code |

### Orchestration Rules

#### Rule 1: Delegate Mode for the Lead
The lead runs in delegate mode (Shift+Tab after team creation). It coordinates, assigns tasks, and synthesizes — it does NOT write code. This prevents the Phase 1 problem of the lead implementing instead of coordinating.

#### Rule 2: Plan Approval Required
Every agent must submit a plan before writing code. The lead reviews the plan against the PHASE1_LESSONS_LEARNED.md rules. Specifically checks:
- No server imports in client component files
- Uses `@supabase/ssr` `createBrowserClient` for any browser-side auth
- Uses `window.location.href` after auth state changes (not `router.push`)
- New routes added to `proxy.ts` matcher
- All fetch calls check `res.ok` before `res.json()`
- API routes use return-based auth pattern

#### Rule 3: Task Granularity (5-6 Tasks Per Agent)
Each agent gets 5-6 specific, small tasks — not one giant workstream.

**layout-builder tasks:**
1. Create `AppSidebar` component with nav links and org header
2. Create `AppLayout` wrapper (sidebar + topbar + content)
3. Create `TopBar` with breadcrumb and user menu
4. Create `PublicLayout` (header + footer for marketing pages)
5. Migrate URL structure: `/` → landing, `/dashboard` → auth home
6. Update `proxy.ts` matcher with all new routes

**auth-ui-builder tasks:**
1. Rebuild login page using `@supabase/ssr` (replace existing)
2. Create signup page with email/password/name/org fields
3. Create forgot-password page
4. Create onboarding step 1: org details form
5. Create onboarding step 2: branding (logo + colors)
6. Create onboarding steps 3-4: first client + first proposal

**dashboard-builder tasks:**
1. Create `OverviewCard` component (stat display)
2. Create `StatusBadge` component (status pills)
3. Create `EmptyState` component (zero-data CTA)
4. Create `ActivityFeed` component (recent actions)
5. Build dashboard page composing all components
6. Wire dashboard to org-scoped API data

**settings-builder tasks:**
1. Create `SettingsLayout` with sub-navigation
2. Create `BrandProvider` context + `useBrand()` hook
3. Build organization settings page (name, logo, colors)
4. Build team settings page (list members, invite, roles)
5. Build account settings page (profile, password, delete)
6. Replace all `BRAND` imports with `useBrand()` across codebase

**landing-builder tasks:**
1. Create light-theme CSS variables for public pages
2. Build hero section + CTA
3. Build features grid (6 features)
4. Build how-it-works + FAQ sections
5. Build `PricingTable` component (4 tiers)
6. Assemble full landing page

**verify-agent tasks (runs after each batch):**
1. Curl every new route without auth → confirm 401 JSON response
2. Curl every public route → confirm 200
3. Walk signup flow: visit `/signup`, fill form, verify redirect to `/onboarding`
4. Walk login flow: visit `/login`, enter test credentials, verify redirect to `/dashboard`
5. Verify dashboard renders with correct org-scoped data
6. Verify settings save and persist on reload

#### Rule 4: Build Order With Integration Checkpoints

```
BATCH 1 (parallel):
  layout-builder: tasks 1-4 (components only, no routing yet)
  landing-builder: tasks 1-5 (full landing page)

  → CHECKPOINT 1: verify-agent checks landing page renders, components exist

BATCH 2 (parallel, depends on Batch 1):
  layout-builder: tasks 5-6 (URL migration + proxy matcher)
  auth-ui-builder: tasks 1-3 (login, signup, forgot-password)

  → CHECKPOINT 2: verify-agent tests login/signup flows end-to-end

BATCH 3 (parallel, depends on Batch 2):
  auth-ui-builder: tasks 4-6 (onboarding wizard)
  dashboard-builder: tasks 1-6 (full dashboard)
  settings-builder: tasks 1-2 (SettingsLayout + BrandProvider)

  → CHECKPOINT 3: verify-agent tests onboarding → dashboard flow

BATCH 4 (depends on Batch 3):
  settings-builder: tasks 3-6 (org/team/account settings + BRAND migration)

  → CHECKPOINT 4: verify-agent tests settings save/load, brand rendering

FINAL: Full E2E smoke test
  verify-agent: complete signup → onboarding → dashboard → create proposal → settings
```

#### Rule 5: CLAUDE.md Contains All 12 Build Rules
Before spawning any agent, update CLAUDE.md with all 12 rules from PHASE1_LESSONS_LEARNED.md: (1) separate server/browser modules, (2) use `@supabase/ssr`, (3) `window.location.href` after auth, (4) proxy matcher updates, (5) `res.ok` checks, (6) return-based auth, (7) no raw PDF sends, (8) smoke test requirement, (9) Vercel timeout awareness, (10) test user credentials, (11) diagnose before fixing — no speculative fixes, (12) escalate constraints immediately — never hide problems from the owner. Every agent reads CLAUDE.md at startup.

#### Rule 6: No Two Agents Touch the Same File
File ownership is explicit in the table above. If an agent needs something from another agent's file, they send a message requesting the interface — they don't edit the file directly.

#### Rule 7: Commit Between Batches
After each checkpoint passes, commit and deploy to Vercel preview. Verify the preview works before starting the next batch. This keeps the blast radius small. If Batch 2 breaks something, you only roll back Batch 2, not the entire Phase 2.

#### Rule 8: Diagnose Before Fixing — No Speculative Fixes
If an agent hits a constraint it cannot code around (platform limits, plan-tier restrictions, external API behavior), the agent must **STOP and explain the constraint to the lead**. The agent must NOT:
- Ship a "fix" without confirming the root cause
- Ship two consecutive fixes that both fail
- Assume environment details (Vercel plan, API tier, resource limits) without asking

The correct sequence is: diagnose → explain the constraint → present options with tradeoffs → wait for the owner's decision. This rule exists because the Phase 1 agent team shipped two blind fixes for the Vercel timeout problem, wasting time and eroding trust. See PHASE1_LESSONS_LEARNED.md section 6-7.

---

## Open Questions

| # | Question | Owner | Status | Resolution (02-10-26) |
|---|---------|-------|--------|----------------------|
| 1 | Should signup require email verification? | Product (Damara) | **Closed** | Yes — email verification is required. Moved from Phase 3 to Phase 2 P0. Supabase Auth `signUp` with `emailRedirectTo` for verification link. |
| 2 | What 6 features go on the landing page features grid? | Product (Damara) | **Closed** | 1) Clients 2) Proposals 3) Contracts 4) Documents 5) Builder 6) Settings (includes future extensions/integrations) |
| 3 | What industries for the onboarding "industry" field? | Product (Damara) | **Closed** | Consulting Agencies, Small Business Owners, Freelancers (developers, designers, consultants), Local Service Businesses |
| 4 | Logo upload: Supabase Storage or base64 in settings JSONB? | Engineering | **Closed** | Assigned to engineering team to decide implementation approach. |
| 5 | Should `PortalHeader` be replaced by `AppSidebar`? | Design (Damara) | **Closed** | Yes — fully replace `PortalHeader` with `AppSidebar`. Remove `PortalHeader` component entirely. |
| 6 | Known bugs in `enhancements-issues.md` — fix in Phase 2 or separate sprint? | Product (Damara) | **Closed** | Believed to be already fixed. Verify in bug tracker and close if confirmed. |

---

## Timeline Considerations

- **Hard dependency:** Phase 1 must remain stable. Any Phase 2 change that breaks existing proposal/contract/report flows is a P0 blocker.
- **Proxy matcher is the #1 integration risk.** Every new route must be added. Suggest layout-builder owns this file exclusively and other agents submit route additions as messages.
- **BrandProvider migration (replacing BRAND imports) touches many files.** Schedule this last (Batch 4) after all new components are built, so there are no moving targets.
- **Vercel preview deploys after each batch.** Do not wait until all of Phase 2 is done to deploy. Catch production-only issues early (cookie behavior, timeouts, bundling).

---

## Phase 1 Mistakes → Phase 2 Safeguards

| Phase 1 Mistake | Phase 2 Safeguard |
|----------------|-------------------|
| No smoke test before declaring done | Dedicated verify-agent runs after every batch |
| Auth guard pattern was wrong (throw vs return) | Plan approval requires confirming return-based pattern |
| Server/browser code mixed in one file | CLAUDE.md Rule 1: separate modules, plan review enforces it |
| Login page pointed at old JWT endpoint | Auth-ui-builder has explicit instruction: use `@supabase/ssr` only |
| 3 iterations to get login working | verify-agent tests login end-to-end before moving to next batch |
| Agents didn't test integration seams | Checkpoints after every batch specifically test cross-agent boundaries |
| Lead implemented instead of coordinating | Delegate mode enforced from session start |
| Tasks too coarse (1 per agent) | 5-6 granular tasks per agent with clear deliverables |
| No file ownership rules | Explicit file ownership table, no shared files |
| Localhost passed, production broke | Vercel preview deploy after each batch, verify-agent tests production URL |
| **Agent shipped 2 blind fixes for Vercel timeout without diagnosing root cause** | **Rule 8: Diagnose before fixing. Stop and explain constraints. No speculative fixes.** |
| **Agent lacked transparency — only admitted real problem when owner demanded it** | **Rule 8 + CLAUDE.md instruction: escalate constraints immediately, never ship fixes you can't explain** |

---

## Appendix: Spawn Prompts

These are the exact prompts to use when spawning each agent. Each includes the specific context that was missing in Phase 1.

### layout-builder
```
You are building the authenticated app layout for Boots Portal. Read CLAUDE.md and
PHASE1_LESSONS_LEARNED.md first. You own: components/AppSidebar.tsx,
components/AppLayout.tsx, components/TopBar.tsx, components/PublicLayout.tsx,
app/layout.tsx, app/dashboard/layout.tsx. Do NOT touch auth pages, settings,
dashboard content, or landing page files. The app uses Tailwind CSS with a dark
theme (CSS variables in globals.css). The sidebar needs: org header (logo + name),
nav links (Dashboard, Proposals, Contracts, Clients, Services, Reports), and user
footer (name + logout button). AppLayout wraps sidebar + topbar + scrollable
content. You MUST add every new route to proxy.ts config.matcher. Submit your plan
before writing any code.
```

### auth-ui-builder
```
You are building auth pages and onboarding for Boots Portal. Read CLAUDE.md and
PHASE1_LESSONS_LEARNED.md first — especially Rules 1-3 and 6. You own: app/login/,
app/signup/, app/forgot-password/, app/onboarding/. CRITICAL: use @supabase/ssr
createBrowserClient for ALL browser-side Supabase calls. NEVER import from
lib/supabase.ts (it has server-only imports). After login/signup success, use
window.location.href (NOT router.push) for redirect. The existing login page at
app/login/page.tsx needs to be rebuilt. Check res.ok before res.json() on every
fetch. Test user: damara@bootsagentai.com / boots2026!. Submit your plan before
writing any code.
```

### dashboard-builder
```
You are building the main dashboard for Boots Portal. Read CLAUDE.md and
PHASE1_LESSONS_LEARNED.md first. You own: app/dashboard/page.tsx,
components/OverviewCard.tsx, components/ActivityFeed.tsx, components/EmptyState.tsx,
components/StatusBadge.tsx. The dashboard renders INSIDE AppLayout (built by
layout-builder). Fetch data from existing API routes: /api/proposals, /api/contracts,
/api/clients. All data is org-scoped via RLS. Use @supabase/ssr createBrowserClient
if you need direct Supabase access. Check res.ok before res.json(). Show empty states
with CTAs when org has no data. Submit your plan before writing any code.
```

### settings-builder
```
You are building the settings suite and white-label system for Boots Portal. Read
CLAUDE.md and PHASE1_LESSONS_LEARNED.md first. You own: app/settings/*,
components/BrandProvider.tsx, lib/brand-context.tsx. Build SettingsLayout with
sub-nav (Organization, Team, Account). BrandProvider is a React context that reads
org branding and provides useBrand() hook. After BrandProvider works, replace all
imports from config/brand.ts with useBrand(). Org settings save to
organizations.settings JSONB column. Team settings: list members, invite by email,
change roles, remove. Account: edit name, change password, delete account. Only
owner/admin roles can access team settings (check ctx.role). Submit your plan before
writing any code.
```

### landing-builder
```
You are building the public landing page for Boots Portal. Read CLAUDE.md first.
You own: app/page.tsx (root route), components/PricingTable.tsx,
styles/public-theme.css. The landing page is PUBLIC (no auth required). It uses
PublicLayout (built by layout-builder) with a LIGHT theme. Create CSS variables for
light backgrounds and dark text. Sections: hero with headline + CTA, features grid
(6 items), how-it-works (3 steps), PricingTable (Free/Pro $29/Business $79/Enterprise),
FAQ accordion, footer CTA. The "Get Started" buttons link to /signup. The "Login"
button links to /login. Use Tailwind CSS. No server-side data fetching needed.
Submit your plan before writing any code.
```

### verify-agent
```
You are the quality gate for Phase 2 of Boots Portal. Your job is to verify that
other agents' work actually functions in a real browser and on production. Read
PHASE1_LESSONS_LEARNED.md — you exist because Phase 1 had zero verification.
After each batch completes, run these checks:
1. curl every new route without auth cookies — must return 401 JSON, not 500
2. curl every public route — must return 200
3. Test signup: visit /signup, submit form, verify redirect to /onboarding
4. Test login: visit /login, use test credentials (damara@bootsagentai.com /
   boots2026!), verify redirect to /dashboard
5. Verify dashboard shows org-scoped data
6. Verify settings save and persist on page reload
7. Check for build errors: run `npm run build` and report any failures
8. Check for TypeScript errors: run `npx tsc --noEmit`
Report ALL failures to the lead. Do NOT mark tasks complete if any check fails.
You do NOT write production code — only test files in __tests__/.
```

---

*This PRD is the single source of truth for Phase 2. The SAAS_ROADMAP.md defines what to build. This document defines how to build it safely given the lessons from Phase 1.*


#Claudes assessment from reviewing code after Phase 1 

 Comprehensive Codebase Exploration Report

       Current Project State Overview

       The boots-proposal-system is a multi-tenant SaaS application built with:
       - Frontend/Control Plane: Next.js 16 on Vercel
       - Database: Supabase (PostgreSQL) with multi-tenancy support
       - Currently Monolithic: All AI generation happens synchronously in Vercel API routes
       - Authentication: Supabase Auth with RLS policies

       ---
       1. Current Directory Structure

       /Users/agentboots/AI/services/boots-proposal-system/
       ├── app/                          # Next.js app directory
       │   ├── api/                       # API routes (all synchronous currently)
       │   │   ├── generate-proposal/
       │   │   ├── generate-contract/
       │   │   ├── extract-text/
       │   │   ├── parse-readme/
       │   │   ├── proposals/
       │   │   ├── contracts/
       │   │   ├── reports/
       │   │   ├── clients/
       │   │   ├── services/
       │   │   ├── templates/
       │   │   └── health/
       │   ├── auth/                      # Auth pages
       │   ├── proposals/                 # UI pages
       │   ├── contracts/
       │   ├── reports/
       │   └── clients/
       ├── components/                    # React components
       ├── lib/                           # Shared utilities
       │   ├── auth-helpers.ts           # Session context + requireSession()
       │   ├── supabase.ts               # Supabase client setup
       │   ├── types.ts                  # ~600 lines of shared type definitions
       │   └── sanitize.ts
       ├── config/                        # Brand config
       ├── supabase/
       │   └── migrations/               # 6 SQL migrations
       │       ├── 001_create_templates_table.sql
       │       ├── 002_create_multi_tenancy_tables.sql
       │       ├── 003_add_org_id_to_existing_tables.sql
       │       ├── 004_rls_policies.sql
       │       ├── 005_auto_provisioning_triggers.sql
       │       └── 006_fix_public_view_policies.sql
       ├── .github/workflows/
       │   └── pr.yml                    # PR validation only (lint, typecheck, build)
       ├── package.json                   # Single-app package (no monorepo yet)
       ├── tsconfig.json                  # Single tsconfig
       ├── vercel.json                    # Vercel configuration
       ├── phase0_docs_initial_planning/
       ├── phase1_docs_agent_team_lessons_learned/
       └── phase2_docs_change_architecture_design_updated_roadmap/
           ├── phase2_monorepo_layout.md
           ├── phase2_apps_worker_structure_execution_plane.md
           ├── phase2_simple_mental_model.md
           ├── phase2_docker-based_architecture_execution_roadmap.md
           ├── phase2_fallback_execution_roadmap.md
           ├── phase2_agent_self_check_template_kill_switch_runbook.md
           ├── phase2_agent_stop_rules_poster_internal_sop.md
           └── BUG_TRACKER.md

       Key Finding: NO apps/ directory exists yet. The project is currently a single Next.js app, not a monorepo.

       ---
       2. Worker/Docker Status

       NO existing worker code or Docker setup found:
       - ✗ No apps/worker/ directory
       - ✗ No Dockerfile anywhere
       - ✗ No docker-compose.yml
       - ✗ No .dockerignore
       - ✗ No turbo.json (no Turborepo setup)
       - ✗ No background job queue patterns in current code

       The project is entirely synchronous request-response in Vercel serverless environment.

       ---
       3. Planned Worker Structure (from Phase 2 Docs)

       The project has well-documented plans for the worker:

       File: phase2_apps_worker_structure_execution_plane.md

       Planned apps/worker/ structure:

       apps/worker/
         src/
           index.ts                      # Worker entrypoint + poller + shutdown hooks

           config/
             env.ts                      # Zod-validated env vars
             pricing.ts                  # Model pricing config (locked)
             limits.ts                   # Per-job/per-org caps, safety multipliers

           db/
             client.ts                   # Supabase admin client
             jobs.repo.ts                # Claim job, update status, write results
             orgs.repo.ts                # Read org settings, budgets, kill flags
             audit.repo.ts               # Write audit logs

           jobs/
             types.ts                    # Job type union, status enum, payload
             router.ts                   # job_type -> handler routing
             state.ts                    # State transition + invariants
             claim.ts                    # Atomic claim (queued -> running)
             finalize.ts                 # Complete/fail/cancel + reconciliation

           handlers/
             proposal.generate.ts
             contract.generate.ts
             report.generate.ts
             extract.parse.ts

           guardrails/
             estimate.tokens.ts
             estimate.cost.ts
             enforce.guardrails.ts       # Hard checks (job cap, budget, model allowed)

           kill_switch/
             check.ts                    # Global/org/job cancellation checks
             cancel.ts                   # Cooperative cancellation

           llm/
             client.ts                   # Provider wrapper
             prompts/
             adapters/

           extract/
             pdf.ts
             html.ts
             chunk.ts

           telemetry/
             logger.ts
             metrics.ts
             sentry.ts

           utils/
             sleep.ts
             retry.ts
             idempotency.ts
             errors.ts

           tests/

         Dockerfile
         .dockerignore
         package.json
         tsconfig.json
         .env.example
         README.md

       ---
       4. Planned Monorepo Layout (from Phase 2 Docs)

       File: phase2_monorepo_layout.md

       Planned final structure:

       boots-portal/
         apps/
           web/                    # Next.js (Vercel) - control plane
           worker/                 # Dockerized - execution plane

         packages/
           shared/                 # Types + constants only (NO runtime coupling)
             src/
               types/
               constants/
               zod/

         infra/
           docker/
             docker-compose.yml
           scripts/
             seed-dev.sql
           docs/
             runbooks/

         .github/
           workflows/
             pr.yml
             deploy-worker.yml     # (planned)

         package.json (monorepo root)
         tsconfig.base.json
         turbo.json (if using Turborepo)

       ---
       5. Database & Multi-Tenancy Setup

       Current Migrations (in /supabase/migrations/):

       1. 001_create_templates_table.sql: Template system (6.3 KB)
       2. 002_create_multi_tenancy_tables.sql:
         - organizations - plans (free/starter/professional/enterprise), branding, stripe
         - profiles - extends auth.users
         - org_members - join table with roles (owner/admin/member/viewer)
         - subscriptions - stripe integration
         - invoices - billing
       3. 003_add_org_id_to_existing_tables.sql: Backfill existing tables with org_id
       4. 004_rls_policies.sql: Row-Level Security with helper functions:
         - active_org_id() - gets user's org from profile
         - has_role() - RBAC checks
         - RLS policies on all tables
       5. 005_auto_provisioning_triggers.sql: Auto-create profile/default org on signup
       6. 006_fix_public_view_policies.sql: Public view access for published content

       Key Types (from lib/types.ts):

       - ProposalRecord, ContractRecord, ReportRecord - with full schemas
       - Organization, OrgMember, Profile, Subscription
       - PLAN_LIMITS - free/starter/professional/enterprise resource caps
       - Multi-tenant context support

       ---
       6. Current API Route Patterns

       All in app/api/:

       Synchronous AI Endpoints (these will become async jobs):

       - POST /api/generate-proposal - streams response (130 lines)
         - Uses client.messages.stream() with Claude Sonnet 4.5
         - Max 16384 tokens
         - Sets Vercel timeout to 60s in vercel.json
         - Returns streamed JSON with proposal structure
       - POST /api/generate-contract - non-streamed (140 lines)
         - Accepts multipart form-data (PDF/DOCX/JSON)
         - Uses unpdf for PDF extraction
         - Uses mammoth for DOCX extraction
         - Returns contract JSON
         - Sets Vercel timeout to 60s
       - POST /api/extract-text (80 lines)
         - PDF/DOCX/TXT/MD support
         - Stores in Supabase Storage (documents bucket)
         - Returns extracted text
       - POST /api/parse-readme, POST /api/reports/generate - similar patterns

       Data Endpoints:

       - GET/POST /api/proposals
       - GET/POST /api/contracts
       - GET/POST /api/reports
       - GET/POST /api/clients
       - GET/POST /api/services
       - GET/POST /api/templates

       All follow same pattern:
       const ctx = await requireSession();  // Gets { userId, orgId, role }
       const supabase = await createSupabaseServer();
       // Filter by org_id for RLS

       ---
       7. CI/CD & Deployment

       .github/workflows/pr.yml:
       - lint
       - typecheck
       - build

       vercel.json:
       - Sets maxDuration: 60 for long-running AI endpoints
       - Security headers (X-Frame-Options, CSP, etc.)
       - Deployed to iad1 region

       No deploy-worker.yml yet (planned in Phase 2)

       ---
       8. Current Tech Stack

       package.json dependencies:
       {
         "@anthropic-ai/sdk": "^0.73.0",
         "@supabase/ssr": "^0.8.0",
         "@supabase/supabase-js": "^2.95.3",
         "next": "16.1.6",
         "react": "19.2.3",
         "unpdf": "^1.4.0",
         "mammoth": "^1.11.0",
         "lucide-react": "^0.563.0",
         "dompurify": "^3.3.1",
         "@sentry/nextjs": "^10.38.0"
       }

       No job queue library (Bull, Temporal, Inngest, etc.) currently installed.

       ---
       9. Key Observations & Pain Points

       Current Issues (why Phase 2 is needed):

       1. Vercel 60s timeout - Proposal generation can exceed this, hence the streaming workaround
       2. All AI in browser/Vercel - No persistent queue, no retry logic, no guardrails
       3. No cost tracking - Unbounded Claude API calls possible
       4. No kill switch - Can't stop a running generation
       5. No idempotency - Duplicate requests = duplicate charges
       6. Single-threaded execution - No parallel job processing
       7. No audit trail - Who requested what, when, for how much?

       Phase 2 Solution Architecture:
       - Control Plane (Vercel): UI, auth, validation, job submission, status polling
       - Execution Plane (Worker): Persistent polling, AI calls, cost enforcement, kill switches
       - Communication: Database-driven (proposals/contracts/reports tables + new jobs table)

       ---
       10. Planned vs. Current State Summary
       ┌───────────────┬───────────────────────┬──────────────────────────────────────────────────┐
       │    Aspect     │        Current        │                Planned (Phase 2)                 │
       ├───────────────┼───────────────────────┼──────────────────────────────────────────────────┤
       │ Architecture  │ Monolithic Next.js    │ Monorepo: apps/web + apps/worker                 │
       ├───────────────┼───────────────────────┼──────────────────────────────────────────────────┤
       │ Job Model     │ Sync request-response │ Async job queue (DB polling or pg_notify)        │
       ├───────────────┼───────────────────────┼──────────────────────────────────────────────────┤
       │ Docker        │ None                  │ Worker containerized                             │
       ├───────────────┼───────────────────────┼──────────────────────────────────────────────────┤
       │ Guardrails    │ None                  │ Cost, token, rate limits                         │
       ├───────────────┼───────────────────────┼──────────────────────────────────────────────────┤
       │ Kill Switch   │ None                  │ Global/org/job cancellation                      │
       ├───────────────┼───────────────────────┼──────────────────────────────────────────────────┤
       │ CI/CD         │ pr.yml only           │ pr.yml + deploy-worker.yml                       │
       ├───────────────┼───────────────────────┼──────────────────────────────────────────────────┤
       │ Shared Code   │ One tsconfig          │ packages/shared with strict boundaries           │
       ├───────────────┼───────────────────────┼──────────────────────────────────────────────────┤
       │ Queue Backend │ N/A                   │ PostgreSQL polling (MVP) → Redis/PG Notify later │
       └───────────────┴───────────────────────┴──────────────────────────────────────────────────┘
       ---
       11. No Existing Background Patterns Found

       After thorough search:
       - ✗ No Bull, BullMQ, Inngest, Temporal, or other queue libraries
       - ✗ No WebSocket polling infrastructure
       - ✗ No background task runners
       - ✗ No cron jobs
       - ✗ No worker files with while (true) polling
       - ✗ No job status tracking tables

       Everything is currently blocking synchronous Vercel function calls.

       ---
       Summary

       The boots-proposal-system codebase is ready for Phase 2 worker implementation because:

       1. ✓ Well-documented plans exist (phase2_monorepo_layout.md, phase2_apps_worker_structure_execution_plane.md)
       2. ✓ Multi-tenancy foundation is solid (org_id in all tables, RLS policies, auth context)
       3. ✓ API routes are modular and easy to convert to async jobs
       4. ✓ Types are well-defined (ProposalRecord, ContractRecord, etc.)
       5. ✓ No legacy code blocking changes (no existing worker code to refactor)

       Key blockers currently:
       - AI generation routes timeout at 60s
       - No persistent job tracking
       - No cost guardrails
       - No idempotency/retries

       The Phase 2 implementation should:
       - Migrate from apps/web (current state) to proper monorepo structure
       - Implement apps/worker as a Dockerized polling service
       - Create packages/shared with strict type/constant boundaries
       - Add a jobs table for job queuing/tracking
       - Implement guardrails + kill switches in the worker
  ⎿  Done (31 tool uses · 75.0k tokens · 1m 3s)

⏺ Great exploration data. Before I design the plan, I have a few questions that affect the implementation approach.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
←  ☐ Structure  ☐ Worker host  ☐ Scope  ✔ Submit  →

Your phase2_monorepo_layout.md envisions moving the Next.js app into apps/web/ and creating apps/worker/ + packages/shared/. That's a big restructure that touches Vercel
config, git paths, and import paths. Should we do the monorepo restructure now, or keep it simple by adding a worker/ directory at the project root as a standalone service?

❯ 1. Keep simple (Recommended)
     Add worker/ at project root as its own Node.js service with its own package.json. Zero disruption to the existing Next.js app. Monorepo restructure can happen later.
  2. Full monorepo restructure
     Move Next.js into apps/web/, create apps/worker/ + packages/shared/. Cleaner architecture but higher risk - breaks Vercel config, changes all paths.
  3. Type something.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  4. Chat about this
  5. Skip interview and plan immediately
