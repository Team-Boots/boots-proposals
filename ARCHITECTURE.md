# Boots Proposal System - Architecture

## System Overview

The Boots Proposal System is a multi-tenant SaaS platform for AI-powered business proposal generation. It uses a split-plane architecture to handle long-running AI tasks while keeping the frontend responsive.

```
                        BOOTS PROPOSAL SYSTEM
    ====================================================================

    +------------------+          +---------------------------+
    |   BROWSER        |          |   VERCEL (iad1)           |
    |   (User)         |--HTTP--->|   Next.js 16              |
    |                  |          |   React 19 + Tailwind CSS |
    |   - Landing /    |          |                           |
    |   - Signup       |          |   middleware.ts            |
    |   - Login        |          |   (cookie auth gate)      |
    |   - Portal UI    |          |                           |
    |   - Editors      |          |   API Routes (app/api/)   |
    |   - Pricing      |          |   - Auth                  |
    |   - Billing      |          |   - Job Creators          |
    +------------------+          |   - Job Polling           |
           |    |                 |   - CRUD                  |
           |    |                 |   - Billing               |
           |    |                 |   - Webhooks              |
           |    |                 |                           |
           |    |                 |   Sentry (@sentry/nextjs) |
           |    |                 +---------------------------+
           |    |                        |           |
           |    |                        |           |
           |    v                        v           v
    +------------------+   +------------------+  +---------+
    |   SUPABASE       |   |   STRIPE         |  | SENTRY  |
    |   (us-east-1)    |   |                  |  | (SaaS)  |
    |                  |   |   Checkout       |  |         |
    |   Auth           |   |   Portal        |  | Errors  |
    |   Postgres + RLS |   |   Webhooks --+  |  | only    |
    |   Storage        |   |              |  |  +---------+
    |   RPCs           |   +--------------+--+
    +------------------+                  |
           ^                              |
           |                              v
    +------------------+     POST /api/webhooks/stripe
    |   FLY.IO (ord)   |
    |                  |
    |   Docker Worker  |
    |   polls every 2s |
    |                  |
    |   Handlers:      |
    |   - Proposals -->|--------> ANTHROPIC CLAUDE API
    |   - Extract Text |          claude-sonnet-4-5
    |   - Parse README |
    |                  |
    |   Sentry Node    |
    +------------------+
```

---

## Tech Stack

| Component | Technology | Where it Runs | Purpose |
|-----------|-----------|---------------|---------|
| **Frontend** | Next.js 16, React 19, Tailwind CSS | Vercel (iad1) | UI, routing, API routes |
| **Auth** | Supabase Auth | Supabase (us-east-1) | Email/password, session cookies |
| **Database** | PostgreSQL + RLS | Supabase (us-east-1) | 15+ tables, multi-tenant org isolation |
| **File Storage** | Supabase Storage | Supabase (us-east-1) | PDF/DOCX uploads |
| **Worker** | Node.js in Docker | Fly.io (ord, Chicago) | Long-running AI + extraction jobs |
| **AI** | Anthropic Claude API (claude-sonnet-4-5) | Anthropic Cloud | Proposal/contract/report generation |
| **Billing** | Stripe (Checkout, Portal, Webhooks) | Stripe Cloud | Subscriptions, invoices, plan management |
| **Monitoring** | Sentry | Sentry Cloud | Error tracking (frontend + worker) |
| **Build/Test** | Vite (vitest), Playwright | Local / CI | Unit tests, E2E tests |
| **CSS** | Tailwind CSS v4 | Bundled by Next.js | Utility-first styling |

---

## Data Flows

### 1. Proposal Generation (AI)

```
User types notes in ProposalEditor
        |
        v
POST /api/generate-proposal
  - requireSession() (auth check)
  - checkLimit(orgId, 'ai_proposals') (tier enforcement)
  - INSERT INTO jobs (status: 'queued', job_type: 'generate_proposal')
  - Return { id, status: 'queued' }
        |
        v
Frontend polls GET /api/jobs/{id} every 1.5s
        |                                           |
        |                                           v
        |                              FLY.IO WORKER (polls every 2s)
        |                                claim_next_job() RPC
        |                                (FOR UPDATE SKIP LOCKED)
        |                                           |
        |                                  Check kill switches:
        |                                  1. Global (system_settings)
        |                                  2. Org (ai_enabled)
        |                                  3. Job (cancelled)
        |                                           |
        |                                           v
        |                              Anthropic Claude claude-sonnet-4-5
        |                                messages.create()
        |                                16384 max tokens
        |                                prompt caching enabled
        |                                           |
        |                                           v
        |                              writeResult(jobId, proposal)
        |                              or writeError(jobId, err)
        |                                           |
        v                                           |
Frontend sees status: 'completed'  <----------------+
Renders proposal in editor
```

### 2. File Upload + Text Extraction

```
User drops PDF/DOCX in ProposalEditor
        |
        v
Browser uploads to Supabase Storage
  (supabase.storage.from('documents').upload())
        |
        v
POST /api/extract-text
  - requireSession()
  - INSERT INTO jobs (job_type: 'extract_text')
  - Return { id }
        |
        v
Frontend polls GET /api/jobs/{id}
        |
        v                    FLY.IO WORKER
        |                      claim job
        |                         |
        |                    Download from Supabase Storage
        |                         |
        |                    PDF -> unpdf (text extraction)
        |                    DOCX -> mammoth (HTML to text)
        |                    TXT -> Buffer.toString()
        |                         |
        |                    writeResult(jobId, { text, filename })
        |                         |
        v                         |
Frontend receives text <----------+
Optionally chains to generate_proposal
```

### 3. Stripe Billing Flow

```
User clicks "Upgrade" on /pricing
        |
        v
POST /api/billing/checkout
  - requireSession()
  - getStripePriceId(plan) -> env STRIPE_STARTER_PRICE_ID
  - createOrGetStripeCustomer(org)
  - stripe.checkout.sessions.create({ mode: 'subscription' })
  - Return { url }
        |
        v
Browser redirects to Stripe Checkout
  User enters payment info
        |
        v
Stripe fires webhook: checkout.session.completed
        |
        v
POST /api/webhooks/stripe
  - Verify signature (STRIPE_WEBHOOK_SECRET)
  - Check idempotency (stripe_webhook_events table)
  - UPDATE organizations SET plan = 'starter'
  - INSERT INTO subscriptions
        |
        v
User returns to /settings/billing?success=true
  Sees updated plan + usage widget

Other webhook events:
  invoice.paid           -> INSERT invoices, update subscription period
  invoice.payment_failed -> SET subscription status = 'past_due'
  subscription.updated   -> Sync plan from Stripe metadata
  subscription.deleted   -> Downgrade org to 'free'
```

### 4. Authentication Flow

```
User visits /proposals (protected)
        |
        v
middleware.ts checks sb-*-auth-token cookie
  Cookie missing?
    YES -> redirect to /login
    NO  -> check Supabase getUser()
             Valid?
               YES -> allow through
               NO  -> redirect to /login
        |
        v
/login page: signInWithPassword()
  Success -> set cookie -> redirect to /proposals
  Failure -> show error

Signup auto-provisions:
  Supabase trigger -> CREATE profile + CREATE org + CREATE org_member (owner)
```

### 5. Public Sharing Flow

```
User clicks "Publish" on proposal
        |
        v
POST /api/proposals/{id}/publish
  - Generate unique slug
  - SET status = 'published'
        |
        v
Public URL: /p/{slug}
  (no auth required, middleware allows /p/* prefix)
        |
        v
ViewTracker component fires POST /api/track
  - INSERT INTO page_views (no auth required)
  - Tracks: document type, slug, referrer, user agent
```

### 6. Tier Enforcement Flow

```
User clicks "Generate Proposal"
        |
        v
POST /api/generate-proposal
  - requireSession() -> { orgId, plan }
  - checkLimit(orgId, 'ai_proposals')
      |
      +-> getTierLimits(plan) -> { ai_proposals_per_month: 3 }
      +-> getOrgUsage(orgId)  -> { ai_proposals_this_month: 3 }
      |
      v
  current >= max?
    YES -> 403 { error: 'limit_reached', current: 3, max: 3, upgrade_url: '/pricing' }
           Frontend shows UpgradePrompt component
    NO  -> proceed with job creation
```

---

## Database Schema (Key Tables)

```
organizations
  - id, name, plan (free/starter/professional/enterprise)
  - stripe_customer_id, stripe_subscription_id
  - ai_enabled (kill switch), completed_onboarding
  - max_members, max_proposals, max_contracts

profiles
  - id (= auth.users.id), full_name, email
  - active_org_id (FK -> organizations)

org_members
  - org_id, user_id, role (owner/admin/member)

jobs
  - id, org_id, created_by, job_type, status
  - payload (JSONB), result (JSONB), error
  - actual_tokens, created_at, completed_at

proposals / contracts / reports
  - id, org_id, title, content, status
  - slug (for public sharing), published_at

clients / services / templates
  - id, org_id, name, ...

subscriptions
  - org_id, stripe_subscription_id, plan, status
  - current_period_start, current_period_end

invoices
  - org_id, stripe_invoice_id, amount_cents, status

stripe_webhook_events
  - stripe_event_id (UNIQUE), event_type, processed_at

system_settings
  - key, value (global kill switch: ai_enabled = true/false)

page_views
  - document_type, document_slug, referrer, user_agent
```

**RLS**: All tables use Row Level Security scoped to `active_org_id()`. Service role key bypasses RLS (used by worker).

---

## Deployment Architecture

```
+-------------------+     git push main     +-------------------+
|   Local Dev       |--------------------->|   Vercel           |
|   (npm run dev)   |   auto-deploy        |   (production)     |
+-------------------+                      +-------------------+

+-------------------+     fly deploy       +-------------------+
|   worker/         |--------------------->|   Fly.io           |
|   (npm run dev)   |   manual deploy      |   (production)     |
+-------------------+                      +-------------------+

+-------------------+     apply_migration  +-------------------+
|   supabase/       |--------------------->|   Supabase         |
|   migrations/     |   MCP or CLI         |   (production)     |
+-------------------+                      +-------------------+
```

- **Frontend**: Auto-deploys to Vercel on push to `main`
- **Worker**: Manual deploy via `cd worker && npm run build && fly deploy`
- **Database**: Migrations via Supabase MCP `apply_migration` or `supabase db push`
- **Stripe**: Test mode for development, live mode for production

---

## Kill Switch Hierarchy

```
Level 1: GLOBAL    system_settings WHERE key = 'ai_enabled'
                   Disables ALL AI generation for ALL orgs
                        |
Level 2: ORG       organizations.ai_enabled = false
                   Disables AI for a specific org
                        |
Level 3: JOB       jobs.status = 'cancelled'
                   Cancels a specific running job
```

Worker checks all 3 levels before processing each job.

---

## Mermaid Diagram

```mermaid
graph TB
    subgraph Browser["Browser"]
        UI["Next.js Frontend<br/>React 19 + Tailwind"]
        Upload["File Upload<br/>(Supabase Storage)"]
    end

    subgraph Vercel["Vercel (iad1)"]
        MW["middleware.ts<br/>Cookie Auth Gate"]
        Auth_API["/api/auth/*<br/>signup, login, logout"]
        Job_API["/api/generate-proposal<br/>/api/extract-text<br/>/api/parse-readme<br/>(thin job creators)"]
        Poll_API["/api/jobs/[id]<br/>Poll status"]
        CRUD_API["/api/proposals<br/>/api/contracts<br/>/api/reports<br/>/api/clients"]
        Billing_API["/api/billing/*<br/>checkout, portal"]
        Webhook_API["/api/webhooks/stripe"]
        Sentry_FE["Sentry<br/>@sentry/nextjs"]
    end

    subgraph Supabase["Supabase (us-east-1)"]
        SB_Auth["Auth<br/>Email/Password"]
        DB[("Postgres + RLS<br/>15+ tables")]
        Storage["Storage<br/>documents bucket"]
        RPC["RPCs<br/>claim_next_job()<br/>active_org_id()"]
    end

    subgraph Fly["Fly.io (ord)"]
        Worker["Docker Worker<br/>Poll loop (2s)<br/>256MB shared CPU"]
        Sentry_W["Sentry<br/>@sentry/node"]
    end

    subgraph External["External Services"]
        Claude["Anthropic Claude API<br/>claude-sonnet-4-5"]
        Stripe["Stripe<br/>Checkout + Portal"]
        Sentry_SaaS["Sentry Dashboard"]
    end

    UI -->|"HTTP"| MW
    Upload -->|"upload()"| Storage
    MW --> Auth_API
    MW --> Job_API
    MW --> Poll_API
    MW --> CRUD_API
    MW --> Billing_API

    Auth_API --> SB_Auth
    Job_API -->|"INSERT job"| DB
    Poll_API -->|"SELECT job"| DB
    CRUD_API --> DB
    Billing_API -->|"Create session"| Stripe
    Webhook_API -->|"Update org/sub"| DB

    Stripe -->|"Webhooks POST"| Webhook_API

    Worker -->|"claim_next_job()"| RPC
    RPC --> DB
    Worker -->|"Download files"| Storage
    Worker -->|"writeResult/Error"| DB
    Worker -->|"messages.create()"| Claude

    Sentry_FE --> Sentry_SaaS
    Sentry_W --> Sentry_SaaS

    UI -.->|"pollJobUntilDone()"| Poll_API

    style Vercel fill:#000,stroke:#fff,color:#fff
    style Supabase fill:#3ECF8E,stroke:#2B9F6F,color:#fff
    style Fly fill:#7B3FE4,stroke:#5A2DAA,color:#fff
    style External fill:#f5f5f5,stroke:#ccc
```
