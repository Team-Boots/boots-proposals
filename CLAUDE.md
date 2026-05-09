# Boots Proposal System — Project Rules

These rules apply to ALL agents working on this project. No exceptions. No overrides.
Violations of these rules are treated as bugs.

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
- `docs/architecture/supabase-schema-playbook.md` (schema source of truth — see "Schema Source of Truth" section below)
- `package.json` (dependency changes — requires justification)

If you need to change a protected file, explain WHY to Damara and wait for her explicit approval.

---

## Schema Source of Truth

**`docs/architecture/supabase-schema-playbook.md` is the canonical schema reference for this project.**

Before doing any of the following, READ that file first:

- Proposing or writing a Supabase migration (`supabase/migrations/*`)
- Adding, dropping, or renaming a table, column, index, RLS policy, or trigger
- Claiming "this column exists" / "this table doesn't have X" in a planning conversation or PR description
- Designing a query that joins or aggregates across tables
- Writing or updating `lib/database.types.ts`-shaped TypeScript types

The playbook beats:
- Memory snapshots ("I remember this column from last session")
- Cached assumptions from conversation history
- Inference from filenames or related code

If the playbook and the live database disagree, the live database wins (use the Supabase MCP to inspect) — and update the playbook in the same PR that fixes the drift.

**Freshness rule:** every PR that adds or modifies a migration MUST also update the playbook in the same PR. Schema docs without enforced co-edits decay into fiction within weeks. Reviewers should reject migration PRs that don't update the playbook.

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

### Approved worker packages (do not re-ask for these)

- @anthropic-ai/sdk@0.91.1
- @sentry/node@10.50.0
- @supabase/supabase-js@2.104.1
- dotenv@17.4.2
- mammoth@1.12.0
- pdfkit@0.15.2
- unpdf@1.6.0
- zod@3.24.0


## Agent Rules
- Always read a file before writing to it
- Never batch writes ahead of reads
- Read → confirm → write, one file at a time

## 7 Paths that can generate a proposal - Agent to Proposal is the brain pipeline - other paths are storage sessions. 

| If you have… | Use |
|---|---|
| A prospect name and a URL | **Agent to Proposal** |
| An idea in your head and ten minutes | **Chat to Proposal** |
| A wall of meeting notes or an RFP | **Notes to Proposal** |
| A service you sell the same way every time | **Build Template** |
| A similar deal you closed last month | **Duplicate** |
| A single sentence about what you need | **Quick Create** |
| A strong opinion about every word | **Blank editor** |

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


### Promise.all vs Promise.allSettled

Use `Promise.allSettled()` when fetching multiple independent pieces of data (e.g., usage counts across tables). One failed query should not crash the entire response. Use `Promise.all()` only when ALL results are required to proceed.

---



Web app (root project)

Next.js 16 + React 19 + TypeScript (app/, components/, lib/)
App Router structure (app/...) with page routes and API routes (app/api/...)
Auth/session gating in now proxy before middleware.ts using Supabase SSR cookies
Shared business logic/utilities in lib/ (auth, Supabase, Stripe, rate limits, sanitization, jobs)
Background worker (worker/)

Node/TypeScript process on Fly.io
Polls DB jobs queue, runs handlers (generate_proposal, extract_text, etc.), writes results/errors back
Has retries, timeout handling, kill switch, audit logging
AI brain service (boots-brain/)

Python FastAPI service on Fly.io
Runs agent pipeline/orchestration and onboarding intelligence extraction
Includes internal auth + SSRF protections in API logic

---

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


## Commands

```bash
npm run dev                  # start Next.js dev server (Turbopack)
npm run lint                 # ESLint
npm run typecheck            # tsc --noEmit
npm test                     # Vitest unit tests (run once)
npm run test:watch           # Vitest watch mode
npm run test:coverage        # unit test coverage (v8)
npm run test:integration     # integration suite (needs .env.local)
npm run test:e2e             # Playwright e2e
npm run test:e2e:p0          # Playwright @p0 tests only
npm run build                # Next.js production build
cd worker && npm test        # worker unit tests
```

Run a single test file: `npm test -- <filename-pattern>` (e.g., `npm test -- rate-limit`)

---

## API Route Pattern

Every authenticated route follows this sequence — do not deviate:

```typescript
export async function POST(req: Request) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;           // 401 if unauthenticated

  const body = await parseJsonBody<MyType>(req);
  if (body instanceof Response) return body;         // 400 if malformed JSON

  // validate inputs, check rate limit
  // query DB (always scoped to ctx.orgId)
  // write audit log entry
  return NextResponse.json({ ... });
}
```

Helpers: `requireSession()`, `requireRole()`, `parseJsonBody<T>()`, `safeError()` — all in `lib/auth-helpers.ts` and `lib/api-helpers.ts`.

---

## Supabase Client Selection

- **`createBrowserClient()`** — client components, browser context only
- **`createSupabaseServer()`** — server components, API routes, middleware

Using the browser client in a server context (or vice versa) causes session-cookie mismatches that are hard to diagnose. The server client reads cookies; the browser client reads localStorage AND cookies (critical for SSR hydration).

---

## Documentation Map

| What | Location | Notes |
|------|----------|-------|
| PRDs / architecture specs | `docs/architecture/` | Internal source of truth — read before any task |
| Session handoffs | `docs/handoffs/` | Past PR context and session notes |
| Schema (canonical) | `docs/architecture/supabase-schema-playbook.md` | Required read before any DB work |
| Runbooks | `docs/runbooks/` | Operational procedures |
| Security reviews | `docs/security-review/` | Audit artifacts |
| Public product docs | `content/docs/` | User-facing only — **do not edit for development tasks** |

`docs/` = internal agile artifacts. `content/docs/` = published product documentation. They are different and serve different audiences.

---

## Before Every Task (Checklist)

1. Read the relevant PRD in `docs/architecture/` (internal specs live here, not in a separate repo)
2. Check the current branch: `git branch`
3. Check for uncommitted changes: `git status`
4. If on main, create a feature branch first
5. Run `npm run dev` to verify the app starts before making changes
6. EXPLORE the current state before making changes (read files, check schema)
7. SHOW Damara what you found before modifying anything

## Boots portal core system currently wired below based on the actual supabase FK graph and policies.

1) Core tenancy model (the backbone)
Everything is centered on organizations:

organizations is the tenant root.
Most business tables carry org_id and FK to organizations.id.
User access is tenant-scoped through:
profiles (user identity + active_org_id)
org_members (membership + role: owner/admin/member/viewer)
RLS policies using active_org_id() and has_role(...).
Interpretation: You have a solid multi-tenant backbone.

2) Business flow connections

### Proposal layer

proposals → FK to organizations, clients, optional templates.
proposal_context → FK to proposals + organizations.
proposal_versions → FK to proposals + organizations.
agent_runs/source_attribution can attach to proposals.

### Contract layer

contracts → FK to organizations, optional clients, optional proposals, optional templates.

### Billing layer

subscriptions → FK to organizations.
invoices → FK to organizations.
Stripe webhook receipt table: stripe_webhook_events (event log only, no org FK).
Interpretation: Proposal and contract are directly connected. Billing is tenant-linked, but not directly linked to contracts/proposals/subscriptions at row level.

---

## Common Deployment Pitfalls

- **Missing env var throw on server startup** — if `createSupabaseServer()` or any lib throws on a missing env var, that is intentional. Do NOT remove the throw to fix a build failure. Scope the fix to the code path that runs only at build time, not the runtime guard.
- **External packages not in `serverExternalPackages`** — if `isomorphic-dompurify` or `jsdom` causes ESM bundling errors in SSR, add the package to `serverExternalPackages` in `next.config.ts` (requires Damara approval).
- **Sentry source maps** — `SENTRY_AUTH_TOKEN` must be set in Vercel env or source maps are skipped silently.
