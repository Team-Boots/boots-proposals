# Boots Proposal System

AI-powered proposal generation platform for Boots On The Ground AI.

## Architecture

- **Control Plane** -- Next.js 16 on Vercel (UI, auth, job orchestration)
- **Execution Plane** -- Docker worker on Fly.io (Claude AI calls, PDF parsing)
- **Database / Auth** -- Supabase (Postgres + RLS, multi-tenant orgs)

```
User -> Vercel (create job) -> Supabase jobs table -> Fly.io worker (Claude) -> result
         |                                                                        |
         +-- polls /api/jobs/[id] <-----------------------------------------------+
```

## Local Development

```bash
# 1. Install dependencies
npm install
cd worker && npm install && cd ..

# 2. Set up env
cp .env.local.example .env.local
# Fill in SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY

# For the worker:
cp worker/.env.example worker/.env
# Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY

# 3. Run the frontend
npm run dev

# 4. Run the worker (separate terminal)
cd worker && npm run dev
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm test` | Run unit + integration tests (vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |

## Worker

The worker is a standalone Node.js service in `worker/`. It polls the Supabase `jobs` table, claims work via `claim_next_job()` RPC, processes with Claude, and writes results back.

```bash
cd worker
npm run dev     # local dev with ts-node
npm run build   # compile to dist/
fly deploy      # deploy to Fly.io
```

## Deployment

- **Frontend**: Auto-deploys to Vercel on push to `main`
- **Worker**: `cd worker && npm run build && fly deploy`
- **Database**: Migrations in `supabase/migrations/`, applied via Supabase dashboard or CLI

## Project Structure

```
app/                  # Next.js App Router pages + API routes
components/           # React components (ProposalEditor, etc.)
lib/                  # Shared utilities (auth, supabase client, jobs polling)
config/               # Brand configuration
worker/               # Fly.io worker service
  src/
    handlers/         # Job type handlers (generate-proposal)
    index.ts          # Poll loop + graceful shutdown
    config.ts         # Zod-validated env vars
    kill-switch.ts    # 3-level circuit breaker
supabase/migrations/  # Database migrations (002-007)
__tests__/            # Unit + integration tests
```


# Boots Proposal System - Project Memory - Stole from .claude memory from root user agentboots .claude/Projects

## Architecture
- **Control Plane**: Next.js on Vercel (UI, auth, validation, job orchestration)
- **Execution Plane**: Docker worker on Fly.io (`boots-proposal-worker`, region `ord`, 256MB shared CPU)
- **Database/Auth**: Supabase (`gqqzaphchpedaczatonq`, us-east-1) with RLS + multi-tenant orgs
- **Production URL**: https://boots-proposals.vercel.app
- **Pattern**: Vercel API routes create jobs instantly -> worker polls `claim_next_job()` RPC -> processes with Claude -> writes result -> frontend polls `/api/jobs/[id]`

## Key File Paths
- `lib/auth-helpers.ts` - `requireSession()` returns `SessionContext | Response` (return-based, NOT throw)
- `lib/supabase.ts` - Server-only Supabase clients (imports `cookies` from `next/headers`)
- `lib/jobs.ts` - Frontend `pollJobUntilDone()` utility
- `components/ProposalEditor.tsx` - Main editor, calls `/api/generate-proposal` then polls
- `app/api/generate-proposal/route.ts` - Thin job creator (~40 lines), returns `{ id, status: 'queued' }`
- `app/api/jobs/route.ts` - POST creates jobs, `app/api/jobs/[id]/route.ts` GET polls status
- `worker/src/index.ts` - Poll loop with graceful SIGTERM/SIGINT shutdown
- `worker/src/handlers/generate-proposal.ts` - SYSTEM_PROMPT + Claude `messages.create()` (not streaming)
- `worker/src/config.ts` - Zod-validated env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`
- `worker/src/kill-switch.ts` - 3-level: global `system_settings`, org `ai_enabled`, job `cancelled`
- `worker/fly.toml` - Fly.io config (POLL_INTERVAL_MS=2000, MAX_JOB_DURATION_MS=120000)
- `worker/src/handlers/extract-text.ts` - Downloads from Storage + unpdf/mammoth text extraction
- `supabase/migrations/` - Migrations 002-009 (007 = jobs table, 008 = storage upload policy, 009 = extract_text job type)

## Debugging Lessons (Phase 1 + 2)
- **dotenv in workers**: Worker uses `import 'dotenv/config'` at top of `config.ts`. Fly.io secrets set via `fly secrets set`. Locally use `worker/.env`.
- **Spinner state bug**: `isProcessing` must be set to `false` in ALL exit paths (success, error, cancellation). Missing a path = infinite spinner.
- **Auth sessions expire across environments**: Switching between localhost and production invalidates Supabase sessions. Always re-login after switching.
- **`window.location.href` not `router.push()`**: After auth state changes, must do full page reload so cookies are sent.
- **`res.ok` before `res.json()`**: Production returns HTML error pages on 502/504. Always check `res.ok` first with `.catch()` fallback.
- **Never send raw PDFs to Claude**: Use `unpdf` for text extraction (zero tokens) then send text. Raw PDF = ~1,600 tokens/page.
- **Vercel Hobby = 10s hard limit**: `maxDuration` in `vercel.json` is silently ignored on Hobby/Free. This drove the entire worker architecture.
- **`FOR UPDATE SKIP LOCKED`**: The `claim_next_job()` RPC uses this for safe concurrent worker polling.
- **Adding a new job type requires 3 DB changes**: (1) `jobs_job_type_check` CHECK constraint on the table, (2) `claim_next_job()` RPC default `p_job_types` array, (3) worker code `index.ts` switch + `jobs.ts` type union. ALWAYS query the actual DB schema (`pg_constraint`, `pg_proc`) before adding new job types — never assume from code alone.

## Deployment Patterns
- **Fly.io worker**: `cd worker && npm run build && fly deploy` (secrets already set)
- **Vercel frontend**: Auto-deploys from `main` branch pushes
- **Supabase migrations**: Use Supabase MCP `apply_migration` tool or `supabase db push`
- **Always smoke test production after deploy**: Vercel has different timeout, bundling, and cookie behavior than localhost

## Database Schema (Migration 007)
- `jobs` table: id, org_id, created_by, job_type, status (queued/running/completed/failed/cancelled), payload (jsonb), result (jsonb), error, token/cost tracking, timestamps
- `system_settings` table: key/value for global kill switch
- `organizations.ai_enabled` boolean for per-org kill switch
- RLS: authenticated users scoped to `active_org_id()`, service role bypasses

## Test Account
- Email: damara@bootsagentai.com / Password: boots2026!
- Org: Boots On The Ground AI (00000000-0000-0000-0000-000000000001), role: owner

## Database Schema - Billing/Tier Columns (Already Exist, Not Wired Up)
- `organizations.plan` enum: free, starter, professional, enterprise
- `organizations.max_members`, `max_proposals`, `max_contracts` INT columns
- `organizations.stripe_customer_id`, `stripe_subscription_id` UNIQUE
- `subscriptions` table: plan, status (active/past_due/cancelled/trialing), period dates, cancel_at
- `invoices` table: amount_cents, currency, status, stripe_invoice_id, invoice_url
- Auto-provisioning trigger: new signup -> profile + org (default free) + owner role

## Known Issues & Remaining Gaps

**Source of truth for all bugs**: `BUG_TRACKER.md` (BUG-001 through BUG-010)

**Critical (P0):** BUG-007 — Session expired error blocks all proposal generation
**Degraded UX (P1):** BUG-008 (client creation doesn't save), BUG-009 (client requires services first)
**Cosmetic (P2):** BUG-010 (nav order wrong)
**Needs verification:** BUG-001 through BUG-005 (pre-Phase 2, believed fixed)

**Remaining Phase 3 gap:** Onboarding component (`components/Onboarding.tsx`) exists but is never imported or rendered — users skip onboarding after signup.

## Process Rules (Established Phase 4)

**No commit/push unless ALL three conditions are met:**
1. All tests pass (`npm test` in app root + `cd worker && npm test`)
2. `BUG_TRACKER.md` reviewed and updated (new bugs added, existing bugs re-verified)
3. User signoff and approval obtained

**Test-first policy:**
- Every new feature must have tests defined in the PRD before implementation
- Every new job type follows the 10-step checklist in `__tests__/TESTING_STRATEGY.md`
- Bug fixes require a failing test FIRST, then the fix
- Phase 4 was built without tests — retroactive tests defined in `PHASE4_PRD.md` must pass before Phase 5

**Key documentation files:**
- `AI_ENGINE_PRD.md` — **Core engine**: Worker + Claude API pipeline, job lifecycle, prompt engine, all generation paths
- `BUG_TRACKER.md` — Active bugs, verification checklists, Phase 1 history
- `PHASE4_PRD.md` — Phase 4 spec + 55 retroactive test definitions
- `PDF_FEATURE_PRD.md` — PDF export pipeline (current browser print-to-PDF + future server-side spec)
- `ARCHITECTURE.md` — System overview + architectural review notes
- `__tests__/TESTING_STRATEGY.md` — Test rules, job type checklist, test inventory
- `__tests__/PRD_TEMPLATE_WITH_TESTING.md` — Standard PRD format with testing sections

## Phase History
- **Phase 1**: Multi-tenant SaaS foundation (Supabase Auth + RLS, 7 tenant-scoped tables, 90 tests)
- **Phase 2.1+2.2**: Docker worker for 60-second proposals (jobs table, Fly.io worker, poll pattern)
- **Repo cleanup**: Archived planning docs to `~/AI/services/boots-proposal-system-archive/`, removed dead code + security risk (.env.vercel-check)
- **Phase 3 PRD written**: `PHASE3_PRD.md` -- landing page, signup, pricing tiers, Stripe, onboarding (4 sub-phases)
- **Phase 4**: ProposalWizard, auto-save, version history, dynamic prompts, branding, templates, analytics (5 sub-phases: 4A-4E). Shipped without tests. Retroactive test specs in `PHASE4_PRD.md` (55 tests across 9 files). Production testing revealed: session expiration blocks generation (BUG-007), client creation doesn't save (BUG-008), service dependency UX issue (BUG-009), nav order wrong (BUG-010).
- **Phase 4 PRD written retroactively**: `PHASE4_PRD.md` — documents all 5 sub-phases + test specifications
- **PDF Feature PRD**: `PDF_FEATURE_PRD.md` — browser print-to-PDF current state + future Puppeteer server-side spec
- Archive location: `~/AI/services/boots-proposal-system-archive/` (phase0, phase1, phase2 docs)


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


```

