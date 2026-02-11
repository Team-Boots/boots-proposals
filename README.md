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
