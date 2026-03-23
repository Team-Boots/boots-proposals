# Copilot Coding Agent Instructions

## What This Repository Does

**Boots Proposals** is an AI-powered contract and proposal generation platform for service-based businesses. Core features include: AI-assisted proposal/contract creation, client management, a multi-tenant org architecture with Supabase RLS, Stripe billing (starter/pro tiers), background job processing on Fly.io, and a Python FastAPI AI brain service.

**Current Phase: Phase 0 — Stabilize Foundation.** Do NOT build new features until Phase 0 is complete. Feature work starts in Phase 1 (Contract Dashboard + QuickBooks).

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, Turbopack) — deployed on Vercel |
| Language | TypeScript 5.9.3 (strict mode) |
| Runtime | Node.js ≥24, npm ≥11 |
| Database/Auth | Supabase (PostgreSQL + RLS + multi-tenant orgs) |
| Billing | Stripe (test mode) |
| AI/LLM | Anthropic SDK |
| Email | Resend |
| Styling | Tailwind CSS 4 |
| Unit Tests | **Vitest** (NOT Jest) + React Testing Library |
| E2E Tests | Playwright (Chromium) |
| Worker | Docker on Fly.io (`boots-proposal-worker`) |
| AI Brain | Python FastAPI on Fly.io (`boots-brain`) |
| CI | GitHub Actions |

---

## Build, Test & Validation Commands

Always run `npm ci` before building or testing in a fresh environment.

```bash
# Install dependencies
npm ci

# Lint (must pass with 0 warnings)
npm run lint

# Type-check (no emit)
npm run typecheck

# Unit tests (Vitest)
npm test

# Build for production
npm run build

# Run all four checks (same order as CI):
npm run lint && npm run typecheck && npm test && npm run build
```

**Additional test commands:**
```bash
npm run test:coverage       # Unit tests with V8 coverage
npm run test:integration    # Integration tests only (__tests__/integration/)
npm run test:worker         # Worker tests (cd worker && npm test)
npm run test:e2e            # Playwright e2e tests
npm run test:e2e:p0         # Critical path tests only (tagged @p0)
```

**CI pipeline** (`.github/workflows/pr.yml`) runs on every PR to `main`:
`npm ci` → `npm audit --audit-level=high` → `npm run lint` → `npm run typecheck` → `npm test` → `npm run build`

All four checks must pass before a PR can be merged. Never add `ignoreBuildErrors: true` or `ignoreDuringBuilds: true` to work around failures.

---

## Project Layout

```
/
├── app/                    — Next.js App Router
│   ├── api/                — API routes (ALL are server-side/runtime)
│   ├── (public)/           — Public pages (landing, blog, pricing)
│   ├── dashboard/          — User dashboard
│   ├── proposals/          — Proposal management
│   ├── contracts/          — Contract management
│   ├── clients/            — Client management
│   └── admin/              — Admin interface
├── components/             — Shared React components
├── lib/                    — Utilities, Supabase clients, auth helpers
├── worker/                 — Fly.io background job worker (Node.js/Docker)
├── boots-brain/            — Python FastAPI AI brain (Fly.io)
├── supabase/migrations/    — PostgreSQL migrations (protected)
├── __tests__/              — Vitest unit tests
├── e2e/                    — Playwright end-to-end tests
├── content/blog/           — Markdown blog posts
├── .github/workflows/      — CI/CD pipelines (protected)
├── CLAUDE.md               — Project governance rules (protected)
├── next.config.ts          — Next.js config (protected)
├── middleware.ts           — Edge middleware (protected)
├── eslint.config.mjs       — ESLint (flat config, Next.js + TypeScript rules)
├── vitest.config.ts        — Vitest config (jsdom, globals, setupFiles)
└── playwright.config.ts    — Playwright config
```

**Config file locations:**
- ESLint: `eslint.config.mjs` — flat config, `--max-warnings=0` enforced by lint-staged
- TypeScript: `tsconfig.json` — strict, path alias `@` → project root
- Vitest: `vitest.config.ts` — jsdom environment, setup: `__tests__/setup.ts`
- Playwright: `playwright.config.ts`
- Husky pre-commit: `.husky/pre-commit` — runs lint-staged on `*.{ts,tsx}`

---

## Key Architectural Patterns

**Authentication:** `requireSession()` in `lib/` returns `SessionContext | Response` (return-based, NOT throw-based). All `app/api/` routes must call it. Public routes must be whitelisted in `middleware.ts`.

**Job Architecture:** `app/api/` → inserts into `jobs` table → worker polls `claim_next_job()` Supabase RPC → writes result → frontend polls `/api/jobs/[id]`. Adding a new job type requires three changes: CHECK constraint on `jobs` table, `claim_next_job()` RPC default, and worker `switch` statement.

**Build-time vs Runtime:** API routes and server components that fetch real data are **runtime** — they must `throw` on missing env vars, never fall back to defaults. Build-time prerendering may lack env vars; placeholders are acceptable only there.

**Async:** Use `Promise.allSettled()` for independent parallel fetches (one failure shouldn't crash the response). Use `Promise.all()` only when all results are required.

**`useSearchParams()`** requires a `<Suspense>` boundary or the build fails.

---

## Protected Files (require human approval to change)

`CLAUDE.md`, `.claude/agents/*`, `.env*`, `next.config.ts`, `middleware.ts`, `.github/workflows/*`, `vercel.json`, `supabase/migrations/*`, `package.json`

## Absolute Rules

- Never hardcode secrets — use environment variables only
- Never commit `.env` files
- Never push directly to `main` — all changes go through a PR
- Never disable linting/type-checking (`@ts-ignore`, `@ts-nocheck`, `eslint-disable` on security code)
- Never add build bypass flags (`ignoreBuildErrors`, `ignoreDuringBuilds`)
- Never remove a runtime safety check to fix a build problem

## Branch & Commit Conventions

Branches: `fix/<name>`, `feat/<name>`, `chore/<name>`, `refactor/<name>`
Commits: imperative prefix — `feat:`, `fix:`, `chore:`, `refactor:`, `test:`, `docs:`, `ci:`
