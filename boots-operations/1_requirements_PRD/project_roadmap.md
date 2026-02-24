# Boots Portal SaaS Transformation Roadmap

> Master plan synthesized from 6 specialist deliverables
> Date: February 2026 | Project: boots-proposal-system
> Current state: Single-tenant admin portal on Vercel + Supabase
> Target state: Multi-tenant SaaS with billing, white-label, CI/CD, monitoring

---

## Executive Summary

Boots Portal is a working proposal/contract management tool deployed on Vercel (`boots-proposals.vercel.app`) with Supabase (`gqqzaphchpedaczatonq`). It currently operates as a single-tenant admin tool with one shared password. This roadmap transforms it into a production-grade, multi-tenant SaaS product across 4 phases over 10 weeks, followed by a 90-day go-to-market execution plan.

**What already works and stays intact:**
- ProposalEditor, ContractEditor, ReportEditor (all mature, tested by real use)
- AI generation via Claude API
- Public shareable views (`/p/`, `/c/`, `/r/`)
- SafeHtml rendering, file upload, drag-and-drop
- Dark theme aesthetic, CSS variables, component library

**What must be built:**
- Multi-tenancy (org isolation at every layer)
- Real auth (Supabase Auth replacing single-password JWT)
- Billing (Stripe subscriptions, plan limits)
- Self-service onboarding (signup, org creation, wizard)
- Landing page, dashboard, settings suite
- CI/CD, monitoring, testing infrastructure
- Legal documents (ToS, Privacy Policy, DPA)

---

## Phase 1: Foundation (Weeks 1-2)

> Goal: Database is multi-tenant, auth is real, CI/CD exists. No UI changes yet.

### 1.1 Database Migration

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Create `organizations`, `profiles`, `org_members`, `subscriptions`, `invoices`, `audit_log` tables | ARCHITECTURE S4, Migration 001 | 2h |
| Add `org_id` column + FK to all 7 existing tables, backfill with default org | ARCHITECTURE S4, Migration 002 | 3h |
| Write RLS policies for all 13 tables (SELECT/INSERT/UPDATE/DELETE per role) | ARCHITECTURE S4, Migration 003 | 4h |
| Create auto-provisioning triggers (new user -> profile + org + membership) | ARCHITECTURE S4, Migration 004 | 2h |
| Create `auth.active_org_id()` helper function for RLS | ARCHITECTURE S2 | 1h |
| Add composite indexes: `(org_id, status)` on proposals/contracts | INFRASTRUCTURE S6.2 | 30m |
| Create Supabase Auth user for existing admin, link to default org | ARCHITECTURE S9 Phase 1 | 1h |

**Dependencies:** None. This is the critical path start.
**Validation:** Run RLS isolation tests (tenant A cannot see tenant B's data).

### 1.2 Auth Migration

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Rewrite `lib/supabase.ts` -> `createBrowserClient()`, `createSupabaseServer()`, keep `supabaseAdmin()` | ARCHITECTURE S3 | 2h |
| Create `lib/auth-helpers.ts` with `getSessionContext()`, `requireSession()`, `requireRole()` | ARCHITECTURE S3 | 2h |
| Rewrite `proxy.ts` for Supabase session cookies, new public routes | ARCHITECTURE S3 | 2h |
| Rewrite `app/api/auth/route.ts` (sign-in with Supabase Auth) | ARCHITECTURE S3 | 1h |
| Create `app/api/auth/signup/route.ts` (sign-up + org creation) | ARCHITECTURE S3 | 1h |
| Create `app/auth/callback/route.ts` (OAuth callback) | ARCHITECTURE S3 | 1h |
| Update ALL 29 API routes to use `requireSession()` + org-scoped queries | ARCHITECTURE S5 | 8h |
| Remove `jsonwebtoken` dependency, delete `lib/auth.ts` | ARCHITECTURE S9 Phase 2 | 30m |

**Dependencies:** 1.1 (database must have org tables + RLS first).
**Validation:** Login/logout works with email+password. API routes return only current org's data.

### 1.3 CI/CD & Infrastructure Foundation

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Set up Supabase CLI + migration workflow (`supabase/migrations/`) | INFRASTRUCTURE S1.3 | 1h |
| Create GitHub Actions PR pipeline (lint -> typecheck -> build) | INFRASTRUCTURE S2 | 2h |
| Configure Vercel env vars properly (scoped per environment) | INFRASTRUCTURE S1.2 | 1h |
| Add `app/api/health/route.ts` health check endpoint | INFRASTRUCTURE S5.5 | 30m |
| Update `vercel.json` with regions, security headers, function config | INFRASTRUCTURE S4.1 | 1h |
| Set up GitHub secrets for CI/CD (VERCEL_TOKEN, SUPABASE_ACCESS_TOKEN, etc.) | INFRASTRUCTURE Appendix A | 30m |
| Install Sentry SDK, create config files | INFRASTRUCTURE S5.3 | 1h |

**Dependencies:** None. Can run in parallel with 1.1 and 1.2.
**Validation:** PRs trigger lint+typecheck+build in GitHub Actions. Health endpoint returns 200.

### 1.4 Test Infrastructure Setup

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Install vitest, RTL, playwright, coverage deps | TESTING S1 | 30m |
| Create `vitest.config.ts` and `playwright.config.ts` | TESTING S2 | 1h |
| Set up `__tests__/` directory structure, helpers, factories, mocks | TESTING S2 | 2h |
| Write auth unit tests | TESTING S3 P2 | 2h |
| Write proxy/route protection tests | TESTING S3 P9 | 2h |
| Write SafeHtml XSS prevention tests | TESTING S3 P8 | 1h |
| Write RLS tenant isolation tests (P1 - highest priority) | TESTING S3 P1 | 4h |
| Add test npm scripts to `package.json` | TESTING S2 | 30m |
| Add unit tests to CI pipeline | INFRASTRUCTURE S2 | 30m |

**Dependencies:** 1.1 and 1.2 (need real auth + org tables to test RLS).
**Validation:** `npm test` passes. CI runs tests on every PR. RLS tests prove isolation.

### Phase 1 Deliverables

- [ ] Multi-tenant database with RLS (all 13 tables org-scoped)
- [ ] Supabase Auth replacing single-password JWT
- [ ] All 29 API routes org-scoped
- [ ] GitHub Actions CI pipeline (lint + typecheck + build + test)
- [ ] Health check endpoint + Sentry error tracking
- [ ] RLS isolation test suite passing
- [ ] Existing functionality preserved (proposals, contracts, reports all still work)

**Phase 1 Total Effort:** ~45-50 hours
**Critical Path:** Database migration -> Auth migration -> API route updates -> Validation

---

## Phase 2: SaaS Product (Weeks 3-5)

> Goal: Users can sign up, create orgs, manage their workspace. The product looks and feels like a SaaS.

### 2.1 UI Architecture

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Build `AppSidebar` component (org header, nav links, user footer) | DESIGN S5 | 4h |
| Build `AppLayout` wrapper (sidebar + topbar + content area) | DESIGN S8.2 | 2h |
| Build `TopBar` (breadcrumb + user menu + quick actions) | DESIGN S5 | 2h |
| Add `BrandProvider` context, `useBrand()` hook | ARCHITECTURE S6 | 3h |
| Replace all `BRAND` imports with `useBrand()` | ARCHITECTURE S6 | 2h |
| Migrate URL structure (`/` -> landing, `/dashboard` -> auth home) | ARCHITECTURE S9 URL Structure | 3h |

**Dependencies:** Phase 1 complete (auth + org context needed).

### 2.2 Auth Pages & Onboarding

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Build login page (email/password + Google OAuth + magic link) | DESIGN S4 | 4h |
| Build signup page (email, password, name, org name) | DESIGN S4 | 3h |
| Build forgot-password page | DESIGN S4 | 1h |
| Build 4-step onboarding wizard (org details, branding, first client, first proposal) | DESIGN S4 | 6h |
| Add org switcher to sidebar (for users in multiple orgs) | DESIGN S5 | 2h |
| Build user profile dropdown | DESIGN S5 | 1h |
| Build sign in with Google on login page

**Dependencies:** 2.1 (needs AppLayout).

### 2.3 Dashboard

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Build dashboard page with `OverviewCard` stats (proposals, contracts, clients, views) | DESIGN S5 | 3h |
| Build `ActivityFeed` component (recent actions timeline) | DESIGN S5 | 2h |
| Build `StatusBadge` component (draft/published/signed pills) | DESIGN S5 | 1h |
| Build `EmptyState` component (for new orgs with no data) | DESIGN S5 | 1h |

**Dependencies:** 2.1 (needs AppLayout + TopBar).

### 2.4 Settings Suite

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Build `SettingsLayout` (sub-nav + content area) | DESIGN S6 | 2h |
| Organization settings (name, logo, branding colors, defaults) | DESIGN S6 | 4h |
| Team settings (invite members, manage roles, remove members) | DESIGN S6 | 4h |
| Account settings (profile, password change, delete account) | DESIGN S6 | 2h |
| Add `DataTable` component (sortable, filterable, bulk actions) | DESIGN S9.3 | 3h |

**Dependencies:** 2.1 (needs AppLayout).

### 2.5 Landing Page

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Build public landing page (hero, features grid, how-it-works, pricing, FAQ, CTA) | DESIGN S3 | 6h |
| Build `PricingTable` component (4 tiers: Free/Pro/Business/Enterprise) | DESIGN S3 | 3h |
| Light theme CSS variables for public pages | DESIGN S2.1 | 1h |
| `PublicLayout` (header + footer for marketing pages) | DESIGN S8.2 | 2h |

**Dependencies:** None (can start early in Phase 2).

### 2.6 API Coverage Tests

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Write API route tests for all CRUD endpoints (proposals, contracts, clients, services, reports) | TESTING S3 P3 | 6h |
| Write E2E auth flow tests (signup -> login -> dashboard) | TESTING Phase 3 | 3h |
| Write E2E proposal CRUD lifecycle | TESTING Phase 3 | 3h |
| Achieve 40% code coverage threshold | TESTING Phase 2 | - |

**Dependencies:** 2.2 (needs auth pages for E2E tests).

### Phase 2 Deliverables

- [ ] Self-service signup + onboarding wizard
- [ ] Sidebar-based dashboard layout
- [ ] Organization and team management
- [ ] Public landing page with pricing
- [ ] URL structure migrated (/ = landing, /dashboard = auth home)
- [ ] White-label branding system (BrandProvider + useBrand)
- [ ] 40%+ test coverage, E2E auth + proposal flows passing

**Phase 2 Total Effort:** ~75-85 hours
**Critical Path:** AppLayout -> Auth pages -> Onboarding -> Dashboard -> Settings

---

## Phase 3: Monetization & Growth (Weeks 6-8)

> Goal: Users can pay. Plan limits are enforced. The product is ready for public launch.

### 3.1 Stripe Billing Integration

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Create Stripe products + prices (Starter $29/mo, Professional $79/mo, annual variants) | INFRASTRUCTURE S5.1 | 1h |
| Build `app/api/webhooks/stripe/route.ts` handling 5 events | INFRASTRUCTURE S5.1 | 4h |
| Build checkout flow (Stripe Checkout Session -> redirect) | ARCHITECTURE S6 | 3h |
| Build billing settings page (current plan, usage, upgrade/downgrade, invoices) | DESIGN S6 | 4h |
| Build `UsageMeter` component (progress bars for plan limits) | DESIGN S9.3 | 2h |
| Enforce plan limits in API routes (proposal count, user seats, storage) | ARCHITECTURE S6 | 4h |
| Handle failed payments (grace period, downgrade flow) | LEGAL S1.4 | 2h |

**Plan Limits to Enforce:**

| Feature | Free | Pro ($29) | Business ($79) | Enterprise |
|---------|------|-----------|-----------------|------------|
| Proposals/mo | 3 | 25 | Unlimited | Unlimited |
| Users | 1 | 3 | 10 | Unlimited |
| Contracts | 1/mo | Unlimited | Unlimited | Unlimited |
| White-label | No | Basic | Full + custom domain | Full |
| AI generations | 3/mo | 20/mo | 100/mo | Unlimited |
| Storage | 100MB | 1GB | 10GB | Custom |

**Dependencies:** Phase 2 complete (needs settings suite + dashboard).
**Validation:** Stripe test mode end-to-end: signup -> free -> upgrade -> webhook -> plan active.

### 3.2 Email Infrastructure

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Install Resend, verify domain (DNS records) | INFRASTRUCTURE S5.2 | 1h |
| Build transactional email templates (welcome, invite, billing, proposal viewed) | INFRASTRUCTURE S5.2 | 3h |
| Implement email sending in key flows (signup, invite, payment failed, proposal notifications) | INFRASTRUCTURE S5.2 | 2h |

**Dependencies:** 3.1 (billing emails depend on Stripe integration).

### 3.3 Legal Implementation

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Get ToS, Privacy Policy, DPA reviewed by attorney | LEGAL (entire doc) | External |
| Build `/terms`, `/privacy`, `/acceptable-use` static pages | LEGAL S1-5 | 2h |
| Add ToS checkbox to signup flow | LEGAL S1 | 30m |
| Implement cookie consent banner | LEGAL S4 | 2h |
| Add data export functionality (GDPR right to portability) | LEGAL S6 | 3h |
| Add account deletion flow (GDPR right to erasure) | LEGAL S6 | 2h |

**Dependencies:** 2.2 (needs signup page for ToS checkbox).

### 3.4 Monitoring & Observability

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Set up PostHog analytics (page views, funnels, feature flags) | INFRASTRUCTURE S5.4 | 2h |
| Set up BetterUptime monitoring (4 checks) | INFRASTRUCTURE S5.5 | 1h |
| Implement audit logging (key operations -> audit_log table) | ARCHITECTURE S4 | 3h |
| Create alerting channels (Slack #ops-alerts, email digest) | INFRASTRUCTURE S7.4 | 1h |
| Set up production deploy workflow in GitHub Actions | INFRASTRUCTURE S2 | 2h |

**Dependencies:** Phase 1 CI/CD foundation.

### 3.5 Security Hardening

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Implement rate limiting in proxy.ts (per-org, per-route) | INFRASTRUCTURE S7.2 | 3h |
| Add CSP and security headers in vercel.json | INFRASTRUCTURE S4.1 | 1h |
| Run OWASP Top 10 security checklist | TESTING S6 | 2h |
| Write Stripe webhook tests | TESTING S3 P6 | 2h |
| Write billing/plan limit tests | TESTING S3 P5 | 2h |
| Write multi-tenant isolation E2E tests | TESTING Phase 4 | 3h |
| Raise coverage threshold to 60% | TESTING Phase 5 | - |

**Dependencies:** 3.1 (billing tests need Stripe integration).

### Phase 3 Deliverables

- [ ] Stripe billing live (test mode validated, production keys ready)
- [ ] Plan limits enforced across all API routes
- [ ] Transactional email working (Resend)
- [ ] Legal pages published (attorney-reviewed ToS, Privacy Policy)
- [ ] Cookie consent, data export, account deletion (GDPR-ready)
- [ ] PostHog analytics, BetterUptime monitoring, Sentry alerting
- [ ] Rate limiting, security headers, audit logging
- [ ] 60%+ test coverage, billing + security tests passing
- [ ] Production deploy pipeline automated

**Phase 3 Total Effort:** ~55-60 hours (excluding attorney review)
**Critical Path:** Stripe integration -> Plan limits -> Billing UI -> Launch readiness

---

## Phase 4: Launch & Scale (Weeks 9-10 + Ongoing)

> Goal: Product Hunt launch, first paying customers, growth engine running.

### 4.1 Pre-Launch Polish (Week 9)

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| Mobile responsive polish (sidebar collapse, touch targets) | DESIGN S7 | 4h |
| Load testing with k6 (establish baselines, fix bottlenecks) | TESTING S5 | 3h |
| Final QA pass on signup -> onboarding -> first proposal -> share flow | TESTING | 2h |
| Set up custom domain (bootsportal.com or similar) | INFRASTRUCTURE S4.2 | 1h |
| Upgrade to Vercel Pro + Supabase Pro | INFRASTRUCTURE S6.1 | 30m |
| Switch Stripe from test mode to live mode | INFRASTRUCTURE S5.1 | 30m |
| Implement "Powered by Boots Portal" viral badge on free-tier proposals | MARKETING S6 | 1h |
| Create proposal templates for top 5 industries | MARKETING S4 | 3h |
| Set up Stripe live webhooks | INFRASTRUCTURE S5.1 | 30m |

**Dependencies:** Phase 3 complete.

### 4.2 Launch Execution (Week 10)

| Task | Source Doc | Est. Effort |
|------|-----------|-------------|
| **Pre-launch (Week -4 to -1 before public launch):** | MARKETING S4 | |
| Set up landing page email capture | MARKETING S4 | 1h |
| Launch private beta with 20 users | MARKETING S4 | 2h |
| Record product demo video (2-3 min) | MARKETING S4 | 3h |
| Create comparison landing pages (vs PandaDoc, vs Proposify) | MARKETING S4 | 4h |
| Build email list to 500+ | MARKETING S4 | Ongoing |
| **Launch day:** | MARKETING S4 | |
| Product Hunt launch (Tuesday/Wednesday, 12:01 AM PT) | MARKETING S4 | 4h |
| Social blitz (Twitter/X, LinkedIn, Reddit, Hacker News) | MARKETING S4 | 2h |
| Launch announcement email to entire list | MARKETING S4 | 1h |
| Respond to every Product Hunt comment within 30 min | MARKETING S4 | 4h |
| Submit to BetaList, SaaSHub, AlternativeTo, G2 | MARKETING S4 | 2h |

**Dependencies:** 4.1 complete. Product must be production-ready.

### 4.3 Post-Launch Growth (Month 1-3)

| Task | Source Doc | Timeline |
|------|-----------|----------|
| Publish 2 blog posts/week (SEO-optimized, 20 topics planned) | MARKETING S5 | Ongoing |
| LinkedIn content series "Proposal Tips" (3x/week) | MARKETING S4 | Ongoing |
| Launch referral program (1 month Pro free per referral) | MARKETING S6 | Month 1 |
| Set up outbound email sequences targeting agencies on Clutch.co | MARKETING S4 | Month 1 |
| Google Ads + LinkedIn Ads ($2K/mo test budget) | MARKETING S4 | Month 2 |
| Integration partnerships (HubSpot, Pipedrive, FreshBooks) | MARKETING S4 | Month 2 |
| Template marketplace (free + premium templates) | MARKETING S4 | Month 3 |
| Agency partner program (20% discount for 5+ referrals) | MARKETING S6 | Month 3 |
| Conversion funnel optimization (A/B test onboarding, pricing page) | MARKETING S4 | Month 3 |

### Phase 4 Deliverables

- [ ] Product live on custom domain with Stripe live billing
- [ ] Product Hunt launch executed
- [ ] 500+ signups in first week (target)
- [ ] 50 paying customers by Month 3 ($2K MRR target)
- [ ] Content engine running (2 posts/week, social presence)
- [ ] Referral + viral growth loops active

---

## Cross-Phase Dependencies

```
Phase 1                    Phase 2                    Phase 3                    Phase 4
────────                   ────────                   ────────                   ────────
DB Migration ──────────┐
                       ├── Auth Pages ──────────┐
Auth Migration ────────┤                        ├── Billing Integration ───── Launch
                       ├── AppLayout ───────────┤
CI/CD Foundation ──────┤                        ├── Legal Pages
                       ├── Dashboard            │
Test Infrastructure ───┤                        ├── Monitoring ──────────── Scale
                       ├── Settings Suite ──────┤
                       │                        ├── Security Hardening
                       ├── Landing Page ────────┤
                       │                        ├── Email Infrastructure
                       └── API Tests ───────────┘
```

**The critical path is:** DB Migration -> Auth Migration -> API Routes -> AppLayout -> Auth Pages -> Billing -> Launch

Everything else can be parallelized around this spine.

---

## Effort Summary

| Phase | Weeks | Estimated Hours | Key Milestone |
|-------|-------|----------------|---------------|
| Phase 1: Foundation | 1-2 | 45-50h | Multi-tenant DB + auth + CI/CD |
| Phase 2: SaaS Product | 3-5 | 75-85h | Self-service signup, dashboard, settings, landing |
| Phase 3: Monetization | 6-8 | 55-60h | Billing, legal, monitoring, security |
| Phase 4: Launch | 9-10 | 30-35h | Production launch + growth engine |
| **Total** | **10 weeks** | **~205-230h** | **Live SaaS with paying customers** |

**Post-launch ongoing:**
- Content marketing: ~10h/week
- Customer support: ~5h/week
- Feature development: ~15h/week
- Infrastructure maintenance: ~2h/week

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| RLS policy bug exposes tenant data | Low | Critical | P1 isolation tests run on every PR. 3-layer defense: proxy, API, DB. |
| Existing data breaks during migration | Medium | High | Backfill with default org. Run migration on branch DB first. Keep existing auth working until new auth is validated. |
| Stripe webhook failures lose payment events | Medium | High | Idempotent webhook handler. Stripe retry policy (3 days). Manual reconciliation endpoint. |
| AI generation costs spike unexpectedly | Medium | Medium | Per-org rate limits. Plan-based generation caps. Monitor Anthropic billing daily. |
| Supabase free tier limits hit before revenue | Low | Medium | Upgrade to Pro at ~50 orgs ($25/mo). Well within early revenue projections. |
| Zero paying customers after launch | Medium | High | Validate with 20 beta users pre-launch. Keep free tier generous. Focus on activation metric (time to first proposal < 10 min). |
| Legal documents not reviewed by attorney | High | Medium | Templates are production-quality but MUST be reviewed. Budget $500-1500 for attorney review. Do not launch without this. |
| Scope creep during build | High | Medium | This roadmap is the scope. No features beyond what's listed. Resist adding "one more thing" before launch. |

---

## Success Criteria

### Phase 1 Exit Criteria
- [ ] New user can sign up with email+password via Supabase Auth
- [ ] New user automatically gets a profile, org, and membership
- [ ] API routes return only the current org's data (verified by tests)
- [ ] Existing admin can log in and see all their existing data
- [ ] CI pipeline runs lint + typecheck + build + tests on every PR
- [ ] RLS isolation tests pass (tenant A cannot access tenant B)

### Phase 2 Exit Criteria
- [ ] Complete signup -> onboarding -> first proposal flow works end-to-end
- [ ] Dashboard shows accurate stats for the current org
- [ ] Org settings (name, logo, branding) persist and render correctly
- [ ] Team invites work (invite -> accept -> member appears)
- [ ] Landing page renders with pricing table and CTAs
- [ ] 40%+ test coverage

### Phase 3 Exit Criteria
- [ ] Stripe checkout completes and webhook provisions the subscription
- [ ] Plan limits are enforced (free user hitting 3 proposals/mo gets blocked)
- [ ] Upgrade/downgrade works and updates limits immediately
- [ ] Legal pages live at /terms, /privacy with cookie consent
- [ ] Data export and account deletion work (GDPR)
- [ ] PostHog tracking events for key flows
- [ ] Production deploy is fully automated (merge to main -> deploy)
- [ ] 60%+ test coverage

### Phase 4 Exit Criteria
- [ ] Product live on custom domain with real Stripe billing
- [ ] First 20 beta users onboarded and providing feedback
- [ ] Product Hunt launch executed with 100+ upvotes
- [ ] 50 paying customers within 90 days ($2K MRR)
- [ ] Content pipeline producing 2 posts/week
- [ ] Monitoring alerts functioning (Sentry, BetterUptime)

---

## Cost Projections

### Build Phase (Weeks 1-10)

| Item | Cost |
|------|------|
| Vercel Pro (needed for 60s timeout) | $20/mo |
| Supabase Free -> Pro (upgrade ~Week 6) | $0-25/mo |
| Custom domain | $12/year |
| Attorney review of legal docs | $500-1,500 (one-time) |
| Stripe (test mode) | $0 |
| **Total build phase** | **~$100-200** |

### Operating Costs at Scale

| Users | Monthly Infra | Estimated MRR | Gross Margin |
|-------|--------------|---------------|--------------|
| 100 | $46 | $1,500 | 97% |
| 1,000 | $400 | $20,000 | 98% |
| 10,000 | $4,000 | $250,000 | 98% |

Source: INFRASTRUCTURE S6.4

---

## Revenue Targets

| Milestone | Target | Timeline |
|-----------|--------|----------|
| First paying customer | $29+ MRR | Week 11 (launch week) |
| 50 paying customers | $2,000 MRR | Month 3 |
| 250 paying customers | $10,000 MRR | Month 6 |
| 800 paying customers | $40,000 MRR | Month 12 |

Source: MARKETING S7

---

## Competitive Position

Boots Portal's unfair advantages vs. PandaDoc, Proposify, HoneyBook, Qwilr:

1. **AI-native generation** -- Full proposals from briefs, not just AI "assist"
2. **Proposal-to-contract pipeline** -- No competitor natively links proposals to contracts
3. **White-label at $29/mo** -- Competitors gate this behind $49-65/user enterprise plans
4. **Flat pricing, not per-user** -- 5-person agency pays $79/mo vs $145-325/mo on competitors
5. **HoneyBook's 89% price hike** -- Wave of displaced customers actively seeking alternatives

Source: MARKETING S1

---

## Reference Documents

| Document | Lines | Contents |
|----------|-------|----------|
| `SAAS_ARCHITECTURE.md` | 1,681 | Multi-tenant model, auth, DB schema, API redesign, white-label, migrations |
| `SAAS_DESIGN.md` | 1,171 | Component system, landing page, onboarding, dashboard, settings, responsive |
| `SAAS_LEGAL.md` | 708 | ToS, Privacy Policy, DPA, Cookie Policy, AUP, GDPR/CCPA requirements |
| `SAAS_MARKETING.md` | 660 | Positioning, pricing, competitive analysis, 90-day launch plan, content strategy, metrics |
| `SAAS_TESTING.md` | 2,153 | Test stack, infrastructure, 9 prioritized test categories, load testing, security checklist |
| `SAAS_INFRASTRUCTURE.md` | 1,410 | Environments, CI/CD, third-party services, scaling plan, security, disaster recovery |

---

*This roadmap should be treated as the single source of truth for the SaaS transformation. Individual specialist documents contain implementation details. When in doubt, this roadmap defines priority and sequencing.*
