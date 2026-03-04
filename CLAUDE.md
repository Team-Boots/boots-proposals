# Boots Proposal System — Project Rules

These rules apply to ALL agents working on this project. No exceptions. No overrides.
Violations of these rules are treated as bugs.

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

## Forbidden Patterns — NEVER Do These

1. **Never add build bypasses.** `ignoreBuildErrors: true`, `ignoreDuringBuilds: true`, or any flag that forces a build to succeed despite errors is FORBIDDEN.
2. **Never hardcode secrets.** No API keys, service role keys, auth tokens, or credentials in source files. Use environment variables exclusively.
3. **Never push directly to main.** All changes go through a PR. Branch, push branch, create PR, get review.
4. **Never commit `.env` files.** If you see an `.env` file staged for commit, unstage it immediately.
5. **Never disable linting or type checking** in config files, CI pipelines, or individual files (no `@ts-ignore`, `@ts-nocheck`, `eslint-disable` for security-relevant code).
6. **Never modify agent instruction files** (`.claude/agents/*`) — these are governance documents, not code.
7. **Never run destructive git commands** (`reset --hard`, `checkout .`, `clean -f`, `filter-branch`, `push --force`) without explicit human approval.

## Workflow — How Changes Ship

```
1. Branch from main
2. Make changes
3. Run: npm run lint && npm run typecheck && npm test && npm run build
4. All four must pass before committing
5. Push branch, create PR
6. Jerry writes tests -> Tom runs QA -> Security review (for auth/billing/API changes)
7. Damara reviews and approves
8. Merge to main (auto-deploys to Vercel)
```

## Agent Roles

| Agent | Role | What They Do | What They NEVER Do |
|-------|------|-------------|-------------------|
| **Ace** | Lead Engineer | Writes code, makes architecture decisions, coordinates team | Commits/pushes without Damara's approval |
| **Jerry** | Test Writer | Writes Vitest test cases, flags bugs found during testing | Modifies source code, runs tests |
| **Tom** | QA Runner | Runs tests/build/typecheck, generates QA reports | Deploys, commits, modifies ANY file except QA reports |
| **Security Reviewer** | Security Audit | Reviews PRs for OWASP top 10, secrets, injection, auth bypass | Writes feature code |

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack) on Vercel
- **Database/Auth**: Supabase (PostgreSQL + RLS + multi-tenant orgs)
- **Worker**: Docker on Fly.io (`boots-proposal-worker`)
- **AI Brain**: Python FastAPI on Fly.io (`boots-brain`)
- **Billing**: Stripe (test mode)
- **Testing**: Vitest (NOT Jest), React Testing Library, Playwright (e2e)
- **CI**: GitHub Actions (lint + typecheck + test + build on PRs)

## Project Structure

```
/                       — Next.js project root
├── app/                — Next.js App Router (pages + API routes)
│   ├── api/            — API endpoints
│   ├── (portal)/       — Authenticated portal pages (dashboard, proposals, etc.)
│   └── (public)/       — Public pages (landing, blog, pricing)
├── components/         — React components
├── lib/                — Shared utilities, auth helpers, Supabase clients
├── worker/             — Fly.io background job worker
├── boots-brain/        — Python FastAPI AI brain service (Fly.io)
├── supabase/migrations/ — Database migrations
├── tests/e2e/          — Playwright end-to-end tests
├── __tests__/          — Vitest unit tests
├── content/blog/       — Markdown blog posts
└── .github/workflows/  — CI/CD pipelines
```

## Key Patterns

- `requireSession()` returns `SessionContext | Response` — return-based, NOT throw-based
- Job architecture: Vercel API -> jobs table -> worker polls `claim_next_job()` RPC -> writes result -> frontend polls `/api/jobs/[id]`
- Adding a new job type requires THREE changes: CHECK constraint, `claim_next_job()` RPC default, worker switch statement
- `useSearchParams()` requires `<Suspense>` boundary or build fails
- Secrets in Vercel do NOT propagate to Fly.io — must update both separately

## Security Requirements

- All API routes must validate auth via `requireSession()`
- Public routes must be explicitly whitelisted in `middleware.ts`
- Database operations use RLS — never bypass with service role key in client-facing code
- Input validation on all user-facing endpoints
- Sanitize all user-generated HTML content before rendering
- Rate limiting on auth and generation endpoints
