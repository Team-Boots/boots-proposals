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

### Landing Page (`/`)
- Hero: headline, subheadline, CTA ("Start Free" + "See Pricing")
- 3-4 feature cards (AI proposals, contracts, client management, public sharing)
- Social proof section (placeholder for testimonials)
- Footer with links
- If user is already authenticated, redirect to `/proposals`

### Pricing Page (`/pricing`)
- Tier comparison table (from matrix above)
- CTA per tier: Free = "Get Started", Starter/Professional = "Start Free Trial", Enterprise = "Contact Us"
- FAQ section (common objections)

### Signup Page (`/signup`)
- Email, password, full name, company name
- Plan selection (default to Free, pre-select if coming from pricing CTA)
- Terms of service checkbox
- "Already have an account? Log in"
- On success: email verification -> redirect to onboarding

### Login Page Polish (`/login`)
- Add "Don't have an account? Sign up" link
- Add "Forgot password?" link
- Password reset flow (`/forgot-password`, `/reset-password`)

### Middleware (`middleware.ts`)
- Redirect unauthenticated users from protected routes to `/login`
- Redirect authenticated users from `/login`, `/signup` to `/proposals`
- Allow public routes: `/`, `/pricing`, `/p/`, `/c/`, `/r/`, `/auth/callback`, `/api/auth`, `/api/health`, `/api/webhooks`

### Sentry Error Monitoring
- Configure `sentry.client.config.ts` and `sentry.server.config.ts` with real DSN
- Add Sentry to worker (`worker/src/sentry.ts`)
- Source maps upload in Vercel build

### Exit Criteria
- [ ] Unauthenticated user can visit `/`, understand the product, navigate to `/pricing`, sign up
- [ ] Authenticated user is redirected past landing/login pages
- [ ] Protected routes redirect to `/login` for unauthenticated users
- [ ] Sentry captures errors in both frontend and worker

---

## Phase 3.2 -- Tier Enforcement & Usage Tracking (Week 2)

**Goal**: Free tier users hit limits. Paid tiers get more.

### Usage Tracking
- Create `org_usage` table or use count queries:
  - AI proposals generated this billing period
  - Total proposals, contracts, reports, clients, templates
  - Team member count
- Add usage check before:
  - `POST /api/generate-proposal` (AI proposals/mo limit)
  - `POST /api/proposals` (total proposals limit)
  - `POST /api/contracts` (total contracts limit)
  - `POST /api/reports` (total reports limit)
  - `POST /api/clients` (clients limit)
  - Invite member flow (team member limit)

### Limit Enforcement Pattern
```
1. User clicks "Generate Proposal"
2. API checks: org.plan -> tier limits -> current usage
3. If under limit: proceed
4. If at limit: return 403 with { error: "limit_reached", limit: "ai_proposals", current: 3, max: 3, upgrade_url: "/pricing" }
5. Frontend shows upgrade prompt (not a hard error -- a nudge)
```

### Upgrade Prompts
- When user hits a limit, show inline upgrade card (not a modal wall)
- "You've used 3/3 AI proposals this month. Upgrade to Starter for 25/mo."
- Link to `/pricing` or direct to Stripe checkout

### Dashboard Usage Widget
- Add usage summary to `/proposals` or new `/dashboard` page
- Show: X/Y proposals used, X/Y AI generations, X/Y team members
- Progress bars with color coding (green/yellow/red)

### Exit Criteria
- [ ] Free tier user cannot generate more than 3 AI proposals per month
- [ ] Free tier user cannot create more than 10 total proposals
- [ ] Hitting a limit shows a friendly upgrade prompt, not an error
- [ ] Usage is visible in the UI

---

## Phase 3.3 -- Stripe Integration & Billing (Week 3)

**Goal**: Users can upgrade, pay, and manage their subscription.

### Stripe Checkout
- Create Stripe products + prices matching tier table
- `POST /api/billing/checkout` -- creates Stripe Checkout Session
- Redirect user to Stripe-hosted checkout page
- On success: redirect to `/billing?success=true`
- On cancel: redirect to `/pricing`

### Stripe Webhooks (`/api/webhooks/stripe`)
- `checkout.session.completed` -> update org.plan, create subscription record
- `invoice.paid` -> create invoice record, update subscription period
- `invoice.payment_failed` -> mark subscription past_due, send warning
- `customer.subscription.updated` -> sync plan changes
- `customer.subscription.deleted` -> downgrade to free

### Billing Page (`/settings/billing`)
- Current plan + status
- Usage summary
- "Change Plan" button -> Stripe Customer Portal
- Invoice history (from `invoices` table)
- "Cancel Subscription" with confirmation

### Downgrade Logic
- When subscription cancelled/expired: org.plan -> 'free'
- If over free limits: read-only mode (can view but not create)
- Grace period: 7 days after payment failure before downgrade
- Data is never deleted on downgrade

### Exit Criteria
- [ ] User can upgrade from Free to Starter/Professional via Stripe
- [ ] Webhook correctly updates org plan on payment
- [ ] User can view invoices and cancel subscription
- [ ] Downgrade to free preserves all data but enforces limits

---

## Phase 3.4 -- Onboarding & Polish (Week 4)

**Goal**: New users feel guided. Existing UI is tight.

### Onboarding Flow (first login after signup)
1. Welcome screen: "Let's set up your workspace"
2. Company info: name, logo upload (optional)
3. First action prompt: "Create your first proposal" or "Import existing data"
4. Skip option at every step

### Empty States
- All list pages (proposals, contracts, clients, etc.) show helpful empty state
- CTA: "Create your first proposal" with illustration
- Not just "No data found"

### Navigation Updates
- Add user avatar/menu dropdown to PortalHeader
- Add "Settings" section: Profile, Billing, Team Members
- Show current plan badge in header (e.g., "Free", "Starter")

### Polish Pass
- Loading skeletons for all list pages (not just spinners)
- Error boundaries with retry buttons
- Mobile responsive check on all pages
- Form validation improvements (inline errors, not alerts)
- Toast notifications for save/delete/publish actions

### Exit Criteria
- [ ] New user has guided first experience
- [ ] Empty states guide users to take action
- [ ] Settings page exists with profile, billing, team management
- [ ] No broken layouts on mobile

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

## Risk & Backup Plan

### Risk: Stripe webhook failures
**Mitigation**: Webhook endpoint must be idempotent. Store `stripe_event_id` to deduplicate. Add retry logic. Sentry alerting on webhook errors.

### Risk: Users abuse free tier
**Mitigation**: Rate limits on AI generation (server-side, not just UI). Kill switch can disable AI per-org. Monitor usage patterns via Supabase queries.

### Risk: Worker goes down during paid user session
**Mitigation**: Kill switches already exist. Sentry monitoring (Phase 3.1). Fly.io auto-restart on crash. Job timeout (120s) prevents zombie jobs. Users see "generation failed, try again" not infinite spinner.

### Risk: Breaking existing functionality during UI overhaul
**Mitigation**: Ship incrementally per sub-phase. Each phase has exit criteria. Existing API routes don't change -- only adding new pages and middleware. Run `npm test` before each deploy.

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
