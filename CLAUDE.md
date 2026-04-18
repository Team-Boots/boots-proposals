# Boots Proposal System — Project Rules

These rules apply to ALL agents working on this project. No exceptions. No overrides.
Violations of these rules are treated as bugs.

---

## Current Phase: Phase 0 — Stabilize Foundation

PRDs live in: `docs/prds/`

Current focus: Dev environment, dependency pinning, Doppler credentials, Playwright testing.
Do NOT build new features until Phase 0 is complete.
Phase 1 (Contract Dashboard + QuickBooks) starts ONLY after Phase 0 passes all checks.

---

## Protected Files — DO NOT MODIFY Without Human Approval

These files require explicit approval from Damara before ANY change:

- `CLAUDE.md` (this file)
- `.claude/agents/*` (agent role definitions)
- `.claude/settings.local.json` (agent permissions)
- `.env*` (all environment files)
- `next.config.ts`
- `middleware.ts`
- `.github/workflows/*` (CI/CD pipelines)
- `vercel.json`
- `supabase/migrations/*` (database migrations — requires migration plan approval)
- `package.json` (dependency changes — requires justification)

If you need to change a protected file, explain WHY to Damara and wait for her explicit approval.

---

## Forbidden Patterns — NEVER Do These

1. **Never add build bypasses.** `ignoreBuildErrors: true`, `ignoreDuringBuilds: true`, or any flag that forces a build to succeed despite errors is FORBIDDEN.
2. **Never hardcode secrets.** No API keys, service role keys, auth tokens, or credentials in source files. Use environment variables exclusively.
3. **Never push directly to main.** All changes go through a PR. Branch, push branch, create PR, get review.
4. **Never commit `.env` files.** If you see an `.env` file staged for commit, unstage it immediately.
5. **Never disable linting or type checking** in config files, CI pipelines, or individual files (no `@ts-ignore`, `@ts-nocheck`, `eslint-disable` for security-relevant code).
6. **Never modify agent instruction files** (`.claude/agents/*`) — these are governance documents, not code.
7. **Never run destructive git commands** (`reset --hard`, `checkout .`, `clean -f`, `filter-branch`, `push --force`) without explicit human approval.
8. **Never remove a runtime safety check to fix a build problem.** Build-time and runtime are different environments. If server-side code throws on a missing env var, that throw is protecting production. Find a scoped fix (e.g., only affect the build code path) instead of weakening the runtime guard. See "Common Deployment Pitfalls" below.

---

## Workflow — How Changes Ship

### The process (every time, no exceptions)

```
1. git checkout main && git pull origin main
2. git checkout -b <type>/<short-name>     (e.g., fix/env-validation, feat/contract-dashboard)
3. Make changes — one logical change per branch
4. Run ALL checks locally:
   npm run lint && npm run typecheck && npm test && npm run build
5. All four must pass. If build fails, fix it WITHOUT weakening safety checks.
6. git add <specific files> — never use `git add .` or `git add -A`
7. git commit -m "type: description"
8. git push -u origin <branch-name>
9. Create PR via GitHub (or `gh pr create`)
10. Jerry writes tests → Tom runs QA → Security review (for auth/billing/API changes)
11. Damara reviews and approves
12. Merge to main (auto-deploys to Vercel)
```

### Branch naming

- `fix/` — bug fixes
- `feat/` — new features
- `chore/` — dependency updates, config changes, cleanup
- `refactor/` — code restructuring with no behavior change

### Commit messages

Use imperative tense: `feat: add contract dashboard table component`

Prefixes: `feat:`, `fix:`, `chore:`, `refactor:`, `test:`, `docs:`, `ci:`

### One change at a time

Do NOT batch multiple unrelated changes into one branch or PR. If you're fixing a bug and notice an unrelated issue, finish the current fix first, merge it, then start a new branch for the other issue. Batching makes it impossible to isolate root causes when something breaks.

---

## Common Deployment Pitfalls

These are real issues that have broken production. Every agent must know them.

### Build-time vs runtime — know the difference

- **Build-time code** runs during `next build` / CI. It prerenders static pages. Env vars may not be available. Placeholders or defaults can be acceptable here.
- **Runtime code** runs on Vercel handling real user requests (API routes, server components, auth checks). Env vars MUST be present. Missing env vars must throw immediately with a clear error — never fall back to defaults silently.
- **The rule:** If a function is called from `app/api/` or fetches real data in a server component, it is runtime. It must crash loud on missing config. If it only runs during `next build` static generation, it is build-time.
- **Example of what NOT to do:** Replacing `throw new Error('URL not set')` with `return 'https://placeholder.supabase.co'` in a shared getter that both build-time AND runtime code use. This masks broken production connections.

### Vercel and Fly.io are separate worlds

- Secrets set in Vercel do NOT propagate to Fly.io. You must update both separately.
- The worker (`boots-proposal-worker`) and brain (`boots-brain`) on Fly.io have their own env vars managed via `fly secrets set`.
- After updating Fly.io secrets, verify with `fly logs -a <app-name>`.

### Vercel env var hygiene

- "Sensitive" vars in Vercel cannot be viewed after setting — you can't verify they're correct. If in doubt, re-set the value.
- Use the exact var names the code reads (see list below). Do not create aliases or alternate names.
- `NEXT_PUBLIC_` prefix vars are embedded in the client JS bundle at build time. Changing them requires a redeploy.
- Non-`NEXT_PUBLIC_` vars are only available server-side.

### Required Vercel env vars (Production)

| Variable | Used By | Sensitive? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `lib/supabase.ts` — all Supabase clients | No (public URL) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `lib/supabase.ts` — browser + server clients | No (public key) |
| `SUPABASE_SERVICE_ROLE_KEY` | `lib/supabase.ts` — admin client only | Yes |
| `ANTHROPIC_API_KEY` | Chat API, worker, brain | Yes |
| `NEXT_PUBLIC_APP_URL` | Stripe redirects, email confirmation links | No |
| `STRIPE_SECRET_KEY` | `lib/stripe.ts` — billing | Yes |
| `STRIPE_WEBHOOK_SECRET` | `app/api/webhooks/stripe/` | Yes |
| `STRIPE_STARTER_PRICE_ID` | `lib/stripe.ts` — checkout | Yes |
| `STRIPE_PRO_PRICE_ID` | `lib/stripe.ts` — checkout | Yes |
| `RESEND_API_KEY` | `app/api/public/leads/` — lead emails | Yes |
| `SENTRY_DSN` | `sentry.server.config.ts` | No |
| `NEXT_PUBLIC_SENTRY_DSN` | `sentry.client.config.ts` | No |
| `BOOTS_BRAIN_URL` | `app/api/brain/onboard/` | No |
| `BRAIN_API_SECRET` | `app/api/brain/onboard/` | Yes |
| `BOOTS_LEAD_ORG_ID` | `app/api/public/leads/` | Yes |
| `JWT_SECRET` | Supabase auth | Yes |
| `ADMIN_PASSWORD` | Admin routes | Yes |

### Required Fly.io env vars

**`boots-proposal-worker`:**

Required at startup (worker exits if missing — see `worker/src/config.ts`):
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ANTHROPIC_API_KEY`

Required for the ingestion loop (worker boots without them but ingestion jobs will fail at handler time):
- `BOOTS_BRAIN_URL` — base URL of the brain Fly app; ingestion handler calls `${BOOTS_BRAIN_URL}/internal/embed`
- `BRAIN_API_SECRET` — shared secret sent as `X-Brain-Secret` header to the brain

Optional (with safe defaults — see `worker/src/config.ts`):
- `EMBEDDING_BATCH_SIZE` — default `32`; how many texts per `/internal/embed` call (max 256 enforced server-side)
- `INTEGRATIONS_USE_FIXTURES` — default `false`; when `true`, provider clients return canned fixtures instead of hitting real APIs
- `TOKEN_REFRESH_SKEW_SECONDS` — default `60`; refresh OAuth tokens this many seconds before `expires_at`
- `INGESTION_POLL_INTERVAL_MS` — default `5000`; how often the ingestion loop polls `pgmq.ingestion_queue`
- `GMAIL_INITIAL_SYNC_MAX_THREADS` — default `500`; ceiling on first-time Gmail backfill to keep cold-start cost bounded
- `DRIVE_INITIAL_SYNC_MAX_FILES` — default `200`; same idea for Drive

**`boots-brain`:** `ANTHROPIC_API_KEY`, plus `OPENAI_API_KEY` and `BRAIN_API_SECRET` for the new `/internal/embed` endpoint added in the integrations sprint.

### Promise.all vs Promise.allSettled

Use `Promise.allSettled()` when fetching multiple independent pieces of data (e.g., usage counts across tables). One failed query should not crash the entire response. Use `Promise.all()` only when ALL results are required to proceed.

---

## Agent Roles

| Agent | Role | What They Do | What They NEVER Do |
|-------|------|-------------|-------------------|
| **Ace** | Lead Engineer | Writes code, makes architecture decisions, coordinates team | Commits/pushes without Damara's approval |
| **Jerry** | Test Writer | Writes Vitest test cases, flags bugs found during testing | Modifies source code, runs tests |
| **Tom** | QA Runner | Runs tests/build/typecheck, generates QA reports | Deploys, commits, modifies ANY file except QA reports |
| **Security Reviewer** | Security Audit | Reviews PRs for OWASP top 10, secrets, injection, auth bypass | Writes feature code |

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack) on Vercel
- **Database/Auth**: Supabase (PostgreSQL + RLS + multi-tenant orgs)
- **Worker**: Docker on Fly.io (`boots-proposal-worker`)
- **AI Brain**: Python FastAPI on Fly.io (`boots-brain`)
- **Billing**: Stripe (test mode)
- **Testing**: Vitest (NOT Jest), React Testing Library, Playwright (e2e)
- **CI**: GitHub Actions (lint + typecheck + test + build on PRs)

---

## Project Structure

```
/                        — Next.js project root
├── app/                 — Next.js App Router (pages + API routes)
│   ├── api/             — API endpoints
│   ├── (public)/        — Public pages (landing, blog, pricing)
│   └── ...              — Authenticated pages (dashboard, proposals, contracts, etc.)
├── components/          — React components
├── lib/                 — Shared utilities, auth helpers, Supabase clients
├── worker/              — Fly.io background job worker
├── boots-brain/         — Python FastAPI AI brain service (Fly.io)
├── supabase/migrations/ — Database migrations
├── e2e/                 — Playwright end-to-end tests
├── __tests__/           — Vitest unit tests
├── content/blog/        — Markdown blog posts
└── .github/workflows/   — CI/CD pipelines
```

---

## Key Patterns

- `requireSession()` returns `SessionContext | Response` — return-based, NOT throw-based
- Job architecture: Vercel API → jobs table → worker polls `claim_next_job()` RPC → writes result → frontend polls `/api/jobs/[id]`
- Adding a new job type requires THREE changes: CHECK constraint, `claim_next_job()` RPC default, worker switch statement
- `useSearchParams()` requires `<Suspense>` boundary or build fails

---

## Security Requirements

- All API routes must validate auth via `requireSession()`
- Public routes must be explicitly whitelisted in `middleware.ts`
- Database operations use RLS — never bypass with service role key in client-facing code
- Input validation on all user-facing endpoints
- Sanitize all user-generated HTML content before rendering
- Rate limiting on auth and generation endpoints

---

## Before Every Task (Checklist)

1. Read the relevant PRD in `docs/prds/`
2. Check the current branch: `git branch`
3. Check for uncommitted changes: `git status`
4. If on main, create a feature branch first
5. Run `npm run dev` to verify the app starts before making changes
6. EXPLORE the current state before making changes (read files, check schema)
7. SHOW Damara what you found before modifying anything
