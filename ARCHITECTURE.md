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


#02-13-26 Boots On The Ground AI Feedback:

What's Working Well
                                                                                                                        
  Split-plane architecture - Separating the Vercel API layer from the Fly.io worker is the right call. Long-running AI
  jobs would timeout on Vercel's serverless functions (10-60s limits). This gives you:
  - Responsive frontend
  - No cold-start issues for AI tasks
  - Independent scaling

  Regional alignment - Vercel (iad1) and Supabase (us-east-1) are both in Virginia. That's ~1-5ms latency between them.
  Good.

  Supabase RLS for multi-tenancy - This is the right pattern. Org isolation at the database level is more secure than
  app-level filtering.

  Simple polling model - 2-second polling is pragmatic. It works, it's debuggable, and you can optimize later.

  ---
  #Areas I'd Watch

  ###1. Worker Region Mismatch

 ## Vercel (iad1, Virginia) ←→ Supabase (us-east-1, Virginia)  ✅ ~2ms
  ## Fly.io (ord, Chicago)   ←→ Supabase (us-east-1, Virginia)  ⚠️  ~30-40ms

  Every 2-second poll from Chicago to Virginia adds latency. Not critical now, but consider:

  # Move worker to iad (Ashburn, VA) to match
  fly regions set iad

  2. Polling vs Push

  Your current flow:
  Browser → polls Vercel → queries Supabase → returns status
           (every 2s)      (every 2s)

  At scale, this creates unnecessary load. Consider Supabase Realtime:

  // Frontend subscribes to job status
  const channel = supabase
    .channel('job-status')
    .on('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'jobs',
      filter: `id=eq.${jobId}`
    }, (payload) => {
      if (payload.new.status === 'completed') {
        // Fetch result
      }
    })
    .subscribe()

  This eliminates frontend polling entirely. Worker updates DB, Supabase pushes to browser.

  3. No Queue = Fragile Job Handling

  What happens when:
  - Worker crashes mid-job?
  - Anthropic rate-limits you?
  - You need to retry a failed generation?

  Right now you're rolling your own job management. Consider:
  ┌────────────────┬────────┬─────────────────────────────────────────┐
  │     Option     │ Effort │                 Benefit                 │
  ├────────────────┼────────┼─────────────────────────────────────────┤
  │ Inngest        │ Low    │ Serverless, built-in retries, dashboard │
  ├────────────────┼────────┼─────────────────────────────────────────┤
  │ Trigger.dev    │ Low    │ Similar to Inngest, good DX             │
  ├────────────────┼────────┼─────────────────────────────────────────┤
  │ BullMQ + Redis │ Medium │ More control, self-hosted               │
  └────────────────┴────────┴─────────────────────────────────────────┘
  // With Inngest - automatic retries, visibility
  export const generateProposal = inngest.createFunction(
    {
      id: 'generate-proposal',
      retries: 3,
      onFailure: async ({ error }) => {
        // Alert or fallback
      }
    },
    { event: 'proposal/generate' },
    async ({ event, step }) => {
      const extracted = await step.run('extract', () =>
        extractFromMinutes(event.data.minutes)
      )

      const proposal = await step.run('generate', () =>
        generateWithClaude(extracted)
      )

      return proposal
    }
  )

  4. Missing Observability Layer

  You have Sentry for errors, but I don't see:
  - AI cost tracking - How much is each proposal costing you in Claude tokens?
  - Job duration metrics - Are you hitting that 60-second target?
  - Success/failure rates - What % of generations fail?

  Consider adding:

  // Lightweight tracking in your worker
  const start = Date.now()

  const result = await anthropic.messages.create({...})

  await supabase.from('ai_metrics').insert({
    job_id: jobId,
    model: 'claude-sonnet-4-5-20250514',
    input_tokens: result.usage.input_tokens,
    output_tokens: result.usage.output_tokens,
    duration_ms: Date.now() - start,
    cost_usd: calculateCost(result.usage)
  })

  Or use Helicone/Langfuse as a proxy for automatic tracking.

  5. No Caching Layer

  For multi-tenant SaaS, you'll likely want Redis for:
  - Rate limiting per org
  - Template caching
  - Session data (if you scale past single Vercel region)

  Upstash Redis integrates well with your stack:

  import { Redis } from '@upstash/redis'

  const redis = Redis.fromEnv()

  // Cache templates per org
  const template = await redis.get(`template:${orgId}:${templateId}`)
    ?? await fetchAndCacheTemplate(orgId, templateId)

  ---
  Architecture Grade
  ┌────────────────────────┬───────┬──────────────────────────────────────────┐
  │         Aspect         │ Grade │                  Notes                   │
  ├────────────────────────┼───────┼──────────────────────────────────────────┤
  │ Separation of concerns │ A     │ Worker/API split is clean                │
  ├────────────────────────┼───────┼──────────────────────────────────────────┤
  │ Database design        │ A-    │ RLS is right, 15 tables seems reasonable │
  ├────────────────────────┼───────┼──────────────────────────────────────────┤
  │ Auth                   │ A     │ Supabase Auth + cookies is solid         │
  ├────────────────────────┼───────┼──────────────────────────────────────────┤
  │ AI integration         │ B+    │ Works, but no retry/queue layer          │
  ├────────────────────────┼───────┼──────────────────────────────────────────┤
  │ Observability          │ B-    │ Sentry covers errors, missing metrics    │
  ├────────────────────────┼───────┼──────────────────────────────────────────┤
  │ Scalability            │ B     │ Polling will need replacement at scale   │
  ├────────────────────────┼───────┼──────────────────────────────────────────┤
  │ Cost efficiency        │ B     │ No AI cost tracking visible              │
  └────────────────────────┴───────┴──────────────────────────────────────────┘
  ---
  What I'd Prioritize

  If you're pre-product-market-fit: Ship. This architecture is fine. Don't over-engineer.

  If you're scaling (100+ orgs):
  1. Add Supabase Realtime (eliminate polling)
  2. Move Fly.io worker to iad region
  3. Add AI cost tracking
  4. Consider Inngest for job reliability

  If you're going enterprise:
  1. Add Redis caching layer
  2. Implement proper queue (Inngest/Trigger.dev)
  3. Multi-region workers
  4. SOC 2 compliance prep (audit logs, etc.)


  Revised Architecture Grade                                                                                            
  Aspect: Separation of concerns
  Before: A                                                                                                             
  After: A                                                                                                            
  What Changed: No change
  ────────────────────────────────────────
  Aspect: Database design
  Before: A-
  After: A
  What Changed: FOR UPDATE SKIP LOCKED job claiming, idempotent webhooks, auto-provisioning triggers
  ────────────────────────────────────────
  Aspect: Auth
  Before: A
  After: A
  What Changed: Confirmed solid - middleware gate + Supabase triggers
  ────────────────────────────────────────
  Aspect: AI integration
  Before: B+
  After: A-
  What Changed: Kill switches (3 levels), prompt caching, proper error paths
  ────────────────────────────────────────
  Aspect: Billing/Monetization
  Before: N/A
  After: A
  What Changed: Idempotent webhooks, multi-event handling, tier enforcement with upgrade UX
  ────────────────────────────────────────
  Aspect: Observability
  Before: B-
  After: B
  What Changed: page_views tracking, error paths exist - still missing AI cost metrics
  ────────────────────────────────────────
  Aspect: Scalability
  Before: B
  After: B+
  What Changed: Postgres-based queue is solid for current scale
  ────────────────────────────────────────
  Aspect: Cost efficiency
  Before: B
  After: A-
  What Changed: Prompt caching, tier limits prevent runaway usage
  ---
  What Impressed Me

  1. Job Claiming Pattern
  claim_next_job() RPC
  (FOR UPDATE SKIP LOCKED)
  This is the right way to do Postgres-as-queue. Row-level locking prevents race conditions between multiple workers.
  You've essentially built a lightweight BullMQ in SQL.

  2. Three-Level Kill Switches
  1. Global (system_settings)  -- "AI is down, stop everything"
  2. Org (ai_enabled)          -- "This customer is suspended"
  3. Job (cancelled)           -- "User cancelled mid-generation"
  This shows operational maturity. Most early-stage products don't have this.

  3. Idempotent Webhook Handling
  Check idempotency (stripe_webhook_events table)
  You're preventing duplicate charge processing. This is critical for billing integrity.

  4. Auto-Provisioning on Signup
  Supabase trigger → CREATE profile + CREATE org + CREATE org_member (owner)
  Database triggers for this are cleaner than app-level orchestration.

  5. Tier Enforcement UX
  403 { error: 'limit_reached', current: 3, max: 3, upgrade_url: '/pricing' }
      Frontend shows UpgradePrompt component
  Structured error with upgrade path. This is the right pattern for conversion.

  ---
  Remaining Gaps
  ┌───────────────────────────────────────┬─────────────────────┬──────────────────────────────────────┐
  │                  Gap                  │     Risk Level      │             When to Fix              │
  ├───────────────────────────────────────┼─────────────────────┼──────────────────────────────────────┤
  │ No AI cost tracking per org/job       │ Medium              │ Before enterprise                    │
  ├───────────────────────────────────────┼─────────────────────┼──────────────────────────────────────┤
  │ Polling (1.5s frontend, 2s worker)    │ Low                 │ When you hit 1000+ concurrent jobs   │
  ├───────────────────────────────────────┼─────────────────────┼──────────────────────────────────────┤
  │ Single worker region (ord)            │ Low                 │ When you need <50ms latency globally │
  ├───────────────────────────────────────┼─────────────────────┼──────────────────────────────────────┤
  │ No retry count/backoff on failed jobs │ Medium              │ After first AI outage                │
  ├───────────────────────────────────────┼─────────────────────┼──────────────────────────────────────┤
  │ No audit logs                         │ High for enterprise │ Before SOC 2 / enterprise sales      │
  └───────────────────────────────────────┴─────────────────────┴──────────────────────────────────────┘
  ---
  Revised Priorities

  Pre-Product-Market-Fit Checklist

  Focus on:
  ┌──────────┬───────────────────────────┬────────────────────────────────────────────────────────────────────┐
  │ Priority │           Task            │                                Why                                 │
  ├──────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────┤
  │ 1        │ Ship and get feedback     │ Architecture is solid enough                                       │
  ├──────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────┤
  │ 2        │ Add job retry logic       │ AI APIs fail; you need retry_count and exponential backoff         │
  ├──────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────┤
  │ 3        │ Add AI cost tracking      │ Simple input_tokens, output_tokens, cost_usd columns on jobs table │
  ├──────────┼───────────────────────────┼────────────────────────────────────────────────────────────────────┤
  │ 4        │ Move worker to iad region │ 5-minute fix, reduces latency by ~30ms                             │
  └──────────┴───────────────────────────┴────────────────────────────────────────────────────────────────────┘
  // Simple addition to your worker
  await supabase.from('jobs').update({
    status: 'completed',
    result: proposal,
    input_tokens: response.usage.input_tokens,
    output_tokens: response.usage.output_tokens,
    cost_usd: calculateCost(response.usage), // ~$0.003/1K input, $0.015/1K output for Sonnet
    completed_at: new Date().toISOString()
  }).eq('id', jobId)

  Enterprise Readiness Checklist
  ┌──────────┬─────────────────────────┬────────┬─────────────────────────────────────────────┐
  │ Priority │          Task           │ Effort │                     Why                     │
  ├──────────┼─────────────────────────┼────────┼─────────────────────────────────────────────┤
  │ 1        │ Audit logs              │ Medium │ Every enterprise buyer asks for this        │
  ├──────────┼─────────────────────────┼────────┼─────────────────────────────────────────────┤
  │ 2        │ SSO (SAML/OIDC)         │ Medium │ Required for enterprise security teams      │
  ├──────────┼─────────────────────────┼────────┼─────────────────────────────────────────────┤
  │ 3        │ Supabase Realtime       │ Low    │ Replace polling, reduce DB load             │
  ├──────────┼─────────────────────────┼────────┼─────────────────────────────────────────────┤
  │ 4        │ Usage dashboard per org │ Low    │ Show customers their AI spend               │
  ├──────────┼─────────────────────────┼────────┼─────────────────────────────────────────────┤
  │ 5        │ Data residency options  │ High   │ EU customers may require EU-only processing │
  ├──────────┼─────────────────────────┼────────┼─────────────────────────────────────────────┤
  │ 6        │ SOC 2 Type II           │ High   │ Required for regulated industries           │
  ├──────────┼─────────────────────────┼────────┼─────────────────────────────────────────────┤
  │ 7        │ SLA monitoring          │ Medium │ Uptime guarantees need proof                │
  └──────────┴─────────────────────────┴────────┴─────────────────────────────────────────────┘
  // Audit log pattern
  await supabase.from('audit_logs').insert({
    org_id: orgId,
    user_id: userId,
    action: 'proposal.generated',
    resource_type: 'proposal',
    resource_id: proposalId,
    metadata: { input_length: notes.length, model: 'claude-sonnet-4-5' },
    ip_address: request.headers.get('x-forwarded-for'),
    user_agent: request.headers.get('user-agent'),
    created_at: new Date().toISOString()
  })

  ---
  Bottom Line

  The architecture is better than 90% of early-stage SaaS. The Postgres job queue with SKIP LOCKED, kill
  switches, and idempotent webhooks show you understand distributed systems.

  Don't over-engineer now. Your current gaps (polling, single region, no audit logs) are fine for pre-PMF. Fix them
  when:
  - Polling: You have 500+ concurrent users
  - Multi-region: You have paying customers in EU/APAC
  - Audit logs: First enterprise asks for security questionnaire

---

## Session Summary: 2026-02-20 — AI Brain UI Overhaul + Timeout Safety

### What We Did

#### 1. Schema Inspection (Supabase MCP)
- Confirmed `agent_runs` table is in the Realtime publication
- Confirmed `agent_runs_org_isolation` RLS policy scopes all queries by `org_id`
- Discovered missing index on `agent_runs(proposal_id)` — applied migration 019 to fix
- Verified all 5 brain status values match between DB CHECK constraint and frontend code

#### 2. New API Route: `/api/brain/status/[id]`
- Created REST polling fallback endpoint — used when Supabase Realtime WebSocket drops
- Returns `{ agent_run, brain_status }` scoped to the authenticated user's org
- Used `requireSession()` + `createSupabaseServer()` pattern (matches all existing routes)

#### 3. AgentProgressDisplay — Full Redesign (63 → ~170 lines)
Replaced flat single-card status display with a **5-stage pipeline stepper** designed as the hero UI:

| Stage | Status Value | Description |
|-------|-------------|-------------|
| 0 | `thinking` | Researching — pulls client & org context |
| 1 | `strategizing` | Strategizing — builds positioning & angle |
| 2 | `writing` | Drafting — writes the proposal |
| 3 | `reviewing` | Reviewing — AI quality check (Haiku) |
| 4 | `done` | Complete — redirects to editor |

- Dark navy header with live elapsed timer (`m:ss` format via `useEffect`)
- Completed stages: green checkmark icon
- Active stage: pulsing navy dot + gold spinner + full `current_step` text displayed
- Upcoming stages: gray/muted dots
- Failed state: red `AlertTriangle` on the failing stage, rest grayed out
- Amber `needs_human_review` banner shown when status = `done` and review flag is set

#### 4. proposals/page.tsx — Dual Channel Resilience
- **Realtime**: `postgres_changes` subscription on `agent_runs` filtered by `proposal_id`
- **Fallback polling**: REST polls `/api/brain/status/${id}` every 3s alongside Realtime
- `handleRunUpdate()` is idempotent — whichever channel fires first wins
- `finished` flag prevents double-redirect/double-error-toast
- Progress card wrapped in centered `max-w-xl` container with gold border + shadow for visual weight
- MAX_POLLS raised from 20 → 110 (covers 330s = 30s beyond the 300s server timeout)

#### 5. lib/supabase.ts — Database Generics Fix
- Added `import type { Database }` and changed `createClient()` to `createClient<Database>()`
- Required for TypeScript to recognize `postgres_changes` as a valid Realtime event type

#### 6. boots-brain Timeout Safety (Critical Fix)
**Problem**: `MAX_AGENT_DURATION_SECONDS` was configured but never actually enforced.

**Fix — main.py**: Wrapped pipeline execution in `asyncio.wait_for(asyncio.to_thread(...), timeout=max_agent_duration_seconds)`. Used `to_thread` because Anthropic SDK calls are synchronous/blocking — without a thread executor, asyncio can't interrupt mid-call.

**Fix — per-agent Anthropic timeouts**:
| Agent | Model | Timeout |
|-------|-------|---------|
| Strategist | claude-sonnet-4-6 (extended thinking) | 60s |
| Writer | claude-sonnet-4-6 (8192 max tokens) | 90s |
| Reviewer | claude-haiku-4-5 (1024 max tokens) | 30s |

**Fix — fly.toml**: Raised `MAX_AGENT_DURATION_SECONDS` from `120` → `300` (5 min wall-clock hard limit with 2.5× headroom for cold Claude API starts).

**Fix — config.py**: Synchronized defaults with fly.toml values (`max_agent_duration_seconds=300`, `reviewer_max_iterations=1`).

**Fix — test_config.py**: Updated assertions to match corrected defaults.

### Order of Operations: User Click → Proposal Saved

```
[User] clicks "Generate with Brain" → fills BrainGenerateModal → submits
        ↓
POST /api/brain/generate (Vercel, <200ms)
  - requireSession() auth check
  - INSERT INTO proposals (brain_status='queued', brain_dump=<user text>)
  - Return { id: proposal_id }
        ↓
Frontend:
  1. Opens Supabase Realtime channel subscribed to agent_runs WHERE proposal_id = id
  2. Starts fallback REST poll every 3s to /api/brain/status/{id}
  3. Renders AgentProgressDisplay (shows "Dispatching agents…")
        ↓
boots-brain (Fly.io, ord, poll every 3s):
  claim_next_brain_proposal() RPC — FOR UPDATE SKIP LOCKED
        ↓
  asyncio.wait_for(asyncio.to_thread(run_agent_pipeline), timeout=300s)
        ↓
  Agent pipeline (each stage updates agent_runs → Realtime pushes to browser):
  1. Context Node (thinking)    — pulls org_brain + client_intelligence from DB
  2. Strategist (strategizing)  — claude-sonnet-4-6 + extended thinking, 60s timeout
  3. Writer (writing)           — claude-sonnet-4-6, max_tokens 8192, 90s timeout
  4. Reviewer (reviewing)       — claude-haiku-4-5, max_tokens 1024, 30s timeout
  5. Commit Node (done)         — writes final proposal JSON back to proposals table
        ↓
Frontend sees status='done' (via Realtime or fallback poll)
  - Clears interval + removes Realtime channel
  - 1.5s delay → router.push('/edit/{proposal_id}')
        ↓
[User] lands in ProposalEditor with completed AI-generated proposal
```

### Files Changed (Commit: `acc2250`)
| File | Change Type |
|------|-------------|
| `supabase/migrations/019_agent_runs_proposal_index.sql` | New migration |
| `app/api/brain/status/[id]/route.ts` | New API route |
| `components/AgentProgressDisplay.tsx` | Full redesign |
| `app/proposals/page.tsx` | Fallback polling + hero wrapper |
| `lib/supabase.ts` | Database generic fix |
| `boots-brain/main.py` | asyncio.wait_for timeout enforcement |
| `boots-brain/agents/strategist.py` | 60s Anthropic timeout |
| `boots-brain/agents/writer.py` | 90s Anthropic timeout |
| `boots-brain/agents/reviewer.py` | 30s Anthropic timeout |
| `boots-brain/fly.toml` | MAX_AGENT_DURATION_SECONDS 120→300 |
| `boots-brain/config.py` | Synced defaults with fly.toml |
| `boots-brain/tests/test_config.py` | Updated assertions |

### Test Counts After This Session
- JS (app): 337 passing, 2 known deferred failures (Pro tier pricing tests)
- Python (boots-brain): 20/20 passing

### Pending: Deploy boots-brain to Fly.io
The Python service changes (timeout enforcement, per-agent Anthropic timeouts, MAX_AGENT_DURATION_SECONDS=300) are committed to git but **not yet deployed** to the live Fly.io service. Frontend auto-deployed via Vercel. Fly.io requires manual deploy:

```bash
cd boots-brain && fly deploy
```

---

## Session Summary: 2026-02-20 — Generate with Boots Redesign + Bug Fixes

### What We Fixed

#### Bug 1: Silent Data Loss (writer.py field name mismatches)
Brain-generated proposals landed in the editor with empty cards, blank pricing rows, and broken architecture sections because `writer.py` output field names didn't match TypeScript types.

**6 sections fixed** (`boots-brain/agents/writer.py`):

| Section | Old (broken) | Fixed (TypeScript-matching) |
|---------|-------------|----------------------------|
| `executive_summary.cards` | `{"title","value","description"}` | `{"icon","title","text"}` |
| `features.items` | `{"title","description","icon"}` | `{"title","text"}` |
| `architecture.rows` | `{"layer","technology","rationale"}` | `{"boxes":[{"label","sub","type"}]}` |
| `timeline` items | `{"phase","duration","deliverables","milestone"}` | `{"phase","title","duration","details","completed"}` |
| `pricing.rows` | `{"item","description","amount"}` | `{"phase","includes","amount"}` |
| `about_section.stats` | `{"label","value"}` | `{"number","label"}` |

Added regression test: `test_writer_prompt_uses_correct_field_names` in `test_agents.py`.

#### Bug 2: Anthropic Timeout (APITimeoutError in production)
Strategist had 60s timeout; extended thinking + cold API starts need more headroom. Writer had 90s but complex proposals need more.

**Timeouts increased** (`boots-brain/agents/strategist.py` + `writer.py`):
- Strategist: 60s → **120s**
- Writer: 90s → **120s**
- Reviewer: stays 30s (Haiku, fast)
- Total worst-case: 270s < 300s wall clock ✓

### What We Built

#### New: `/generate` Page (`app/generate/page.tsx`)
Full-screen two-phase experience replacing the buried BrainGenerateModal:

**Phase 1 — Input**: Dark navy background, paw print logo, client dropdown, large textarea, "Generate with Boots →" button.

**Phase 2 — Agent Feed**: Live pipeline view while generation runs. Compact horizontal pill stepper + `AgentConversationFeed` showing real-time agent outputs from `internal_log`.

Flow:
```
User clicks "Generate with Boots" on /proposals
  → navigates to /generate
  → selects client, types context
  → POSTs to /api/brain/generate
  → phase switches to 'generating'
  → Realtime + fallback poll channels open
  → AgentConversationFeed shows context → strategy → writing → review
  → on done: 1.5s → router.push('/edit/{id}')
```

#### New: `AgentConversationFeed` component (`components/AgentConversationFeed.tsx`)
Renders `agent_runs.internal_log` as a live card feed. Each agent type (context, strategist, writer, reviewer) has a distinct rendered output — positioning, tone, key themes for strategist; gaps for reviewer; etc.

#### Updated: `AgentProgressDisplay` (`components/AgentProgressDisplay.tsx`)
- Renamed "Generating with Brain" → "Generating with Boots"
- Added `internal_log` to `AgentRun` interface
- Embeds `AgentConversationFeed` below stage stepper

### Files Changed (this session)

| File | Action |
|------|--------|
| `boots-brain/agents/writer.py` | Field names fixed + timeout 90→120s |
| `boots-brain/agents/strategist.py` | Timeout 60→120s |
| `boots-brain/tests/test_agents.py` | New regression test for field names |
| `app/generate/page.tsx` | **Created** — full-screen generate experience |
| `components/AgentConversationFeed.tsx` | **Created** — live agent conversation display |
| `components/AgentProgressDisplay.tsx` | Added feed + renamed Brain→Boots |
| `app/proposals/page.tsx` | Button navigates to /generate, removed modal state |
| `components/BrainGenerateModal.tsx` | **Deleted** — logic moved to /generate |
| `__tests__/components/BrainGenerateModal.test.tsx` | **Deleted** — component gone |
| `lib/types.ts` | Added brain fields to ProposalRecord |
| `__tests__/pages/proposals-brain.test.tsx` | Updated for navigation test |
| `__tests__/pages/generate.test.tsx` | **Created** |
| `__tests__/components/AgentConversationFeed.test.tsx` | **Created** |

### Test Counts After This Session
- JS (app): ~344+ passing, 2 known deferred (Pro tier pricing)
- Python (boots-brain): **21/21** passing (new regression guard added)

### Deployment Steps (after tests pass)
1. `cd boots-brain && fly deploy` — deploys writer field fix + 120s timeouts
2. `git push origin main` — Vercel auto-deploys new /generate page + components

### Smoke Test Checklist
- [ ] Navigate to `/generate`
- [ ] Select a client, type 3-4 sentences of context
- [ ] Click "Generate with Boots" — verify phase transition (form → feed)
- [ ] Agent feed shows context → strategy → drafting → review cards
- [ ] On done: redirects to `/edit/{id}`
- [ ] ProposalEditor shows populated content (no empty sections)
- [ ] Pricing rows have `phase`/`includes` fields (not empty)
- [ ] Fly.io logs: no `APITimeoutError`

---

## Session Summary: 2026-02-20 — Brain Memory System (Really Build the Brain)

### What We Built

This session wired the brain's infrastructure into an actual learning system. Three layers:

---

#### Phase A: Train the Brain UI

Users can now teach the brain about their company before generating a proposal.

**New page: `/settings/brain`** — "Train the Brain"
- Add knowledge entries by category: Services, Pricing, Voice, Case Studies, Proposal Patterns
- Contextual helper text per category guides what to write
- Entries grouped by category, deletable individually
- Every entry is loaded into the Context Node at generation time

**New API routes:**
- `GET /api/settings/brain` — lists all `org_brain` entries for the active org
- `POST /api/settings/brain` — creates an entry (validates `content_type` enum + min 10 chars)
- `DELETE /api/settings/brain/[id]` — removes an entry (org-scoped via RLS)

**Settings nav updated:** Brain icon added to `/settings/` sidebar.

---

#### Phase B: Memory Write-Back (The Flywheel)

After every successful brain generation, the brain now writes back what it learned.

**New agent: `memory_node.py`** — runs silently after `commit_node` (non-fatal)
- Extracts psychographic insights from the strategist's output: preferred tone, key themes, risks noted, pricing strategy used
- Builds a deal history entry with the proposal ID, date, positioning, and `outcome: 'pending'`
- Calls `upsert_client_intel()` to persist to `client_intelligence`

**New functions in `memory/client_intel.py`:**
- `upsert_client_intel(db, org_id, client_name, new_psychographics, deal_entry)` — read-then-update pattern; merges psychographics (new scalars win, lists concat+dedup), appends deal entry
- `_merge_psychographics(existing, new_insights)` — shallow merge logic

**Orchestrator updated:** calls `run_memory_node(state, db)` after `run_commit_node`, wrapped in try/except so memory failure never blocks proposal delivery.

**DB prerequisite:** Migration `020` added `UNIQUE(org_id, client_name)` to `client_intelligence` to make UPSERT safe.

**The flywheel effect:**
- Day 1: Brain has no data on "TechFlow"
- Day 1 (after gen): Brain writes tone = "direct", themes = ["AI reliability"], pricing = "mid-market"
- Day 30 (next proposal): Context Node loads that data → Strategist references it → better positioning automatically

---

#### Phase C: Win/Loss Outcome Tracking

Users can now mark proposals as Won, Lost, or Pending — closing the reinforcement loop.

**New UI:** Won/Lost/Pending pills appear on brain-generated proposal cards (`generated_by_brain = true`). Clicking updates immediately (optimistic) and patches the server.

**New API: `PATCH /api/proposals/[id]/outcome`**
- Validates outcome ∈ `{won, lost, pending}`
- Updates `proposals.deal_outcome`
- Calls `update_deal_outcome()` RPC to update the matching entry in `client_intelligence.deal_history` (JSONB array element update by `proposal_id`)

**New RPC: `update_deal_outcome(p_org_id, p_proposal_id, p_outcome)`** — SECURITY DEFINER function that does the JSONB array element update safely.

**Proposals API updated:** `GET /api/proposals` now returns `deal_outcome` and `generated_by_brain` fields.

---

### Migrations Applied to Production

| # | Name | What It Does |
|---|------|-------------|
| 020 | `client_intel_unique` | UNIQUE(org_id, client_name) on client_intelligence — required for safe upsert |
| 021 | `deal_outcome` | Adds `deal_outcome` column to proposals + index |
| 022 | `update_deal_outcome_rpc` | SQL function for JSONB deal history element update |

---

### Data Flow: Full Brain Generation with Memory

```
User navigates to /generate
  → selects client, types context
  → POST /api/brain/generate
      - INSERT INTO proposals (brain_status='queued')
      - Return { proposal_id }
        ↓
boots-brain (Fly.io) picks up via claim_next_brain_proposal()
        ↓
  Context Node — reads org_brain entries (from /settings/brain)
               + reads client_intelligence for this client
        ↓
  Strategist   — claude-sonnet-4-6 + extended thinking (120s timeout)
               → outputs: tone, positioning, key_themes, risks, pricing_strategy
        ↓
  Writer       — claude-sonnet-4-6 (120s timeout, 8192 max tokens)
               → outputs full proposal JSON matching TypeScript types
        ↓
  Reviewer     — claude-haiku-4-5 (30s timeout, 1024 max tokens)
               → quality check, needs_human_review flag
        ↓
  Commit Node  — writes proposal JSON to proposals table
        ↓
  Memory Node  — (silent, non-fatal)
               → upserts psychographics to client_intelligence
               → appends deal_entry (outcome='pending') to deal_history
        ↓
Frontend sees status='done' (Realtime or fallback poll)
  → 1.5s delay → router.push('/edit/{proposal_id}')
        ↓
User marks outcome Won/Lost on proposals page
  → PATCH /api/proposals/{id}/outcome
  → updates proposals.deal_outcome
  → updates client_intelligence.deal_history entry via RPC
```

---

### Files Changed (Commit: `4a96da3`)

| File | Action |
|------|--------|
| `supabase/migrations/020_client_intel_unique.sql` | New migration |
| `supabase/migrations/021_deal_outcome.sql` | New migration |
| `supabase/migrations/022_update_deal_outcome_rpc.sql` | New migration |
| `app/api/settings/brain/route.ts` | Created — GET + POST |
| `app/api/settings/brain/[id]/route.ts` | Created — DELETE |
| `app/settings/brain/page.tsx` | Created — Train the Brain UI |
| `app/settings/layout.tsx` | Modified — Brain nav item added |
| `app/api/proposals/[id]/outcome/route.ts` | Created — PATCH outcome |
| `app/api/proposals/route.ts` | Modified — returns deal_outcome + generated_by_brain |
| `app/proposals/page.tsx` | Modified — outcome pills for brain proposals |
| `boots-brain/agents/memory_node.py` | Created |
| `boots-brain/memory/client_intel.py` | Modified — upsert + merge functions added |
| `boots-brain/agents/orchestrator.py` | Modified — memory_node call added |
| `boots-brain/tests/test_memory_node.py` | Created — 8 new tests |
| `__tests__/api/brain-settings.test.ts` | Created — 7 tests |
| `__tests__/api/proposal-outcome.test.ts` | Created — 6 tests |
| `__tests__/pages/brain-settings.test.tsx` | Created — 5 tests |

### Test Counts After This Session
- JS (app): **360 passing**, 2 known deferred (Pro tier pricing)
- Python (boots-brain): **29/29 passing** (21 prior + 8 new)

### Deployed
- `git push origin main` → Vercel auto-deployed (commit `4a96da3`)
- `fly deploy` → boots-brain updated on Fly.io (both machines healthy)

