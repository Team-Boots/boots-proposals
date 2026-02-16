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
