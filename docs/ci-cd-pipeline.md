# CI/CD Pipeline Guide

How code moves from a branch to production in the Boots Proposal System.

---

## Pipeline Overview

```
Local Dev                    GitHub                        Production
──────────                   ──────                        ──────────

Pre-commit hooks             PR Pipeline (pr.yml)          Deploy Pipeline (deploy.yml)
  lint-staged                  npm audit (high/critical)     Supabase type sync
  secret scanning              lint                          Brain deploy (Fly.io)
  .env blocking                typecheck                     Vercel auto-deploy
  build bypass check           test
                               build                       Post-Deploy (smoke.yml)
Pre-push hooks                                               Health check
  block direct main push     Vercel Preview                   Playwright smoke tests
                               auto-deploys every PR
```

---

## Layer 1: Local Hooks (before code leaves your machine)

**File:** `.husky/pre-commit`

Runs automatically on every `git commit`. Blocks the commit if any check fails.

| Check | What it catches | How to fix |
|-------|----------------|------------|
| Build bypass detection | `ignoreBuildErrors: true` or `ignoreDuringBuilds: true` in staged files | Remove the flag — this is a forbidden pattern |
| Secret scanning | Hardcoded `sk_live_`, `sk_test_` (20+ chars), `sbp_` tokens, Supabase service keys | Move the value to an environment variable |
| .env file blocking | Any `.env` file staged for commit (except `.env.example`) | `git reset HEAD .env*` |
| lint-staged | ESLint errors in staged `.ts` / `.tsx` files | Fix the lint errors |

**File:** `.husky/pre-push`

Runs automatically on every `git push`. Blocks pushes to `main` unless the committer email matches the owner list.

**Bypass:** Only Damara's email (`damara@bootsagentai.com`) can push directly to main. Everyone else (including agents) must use PRs.

---

## Layer 2: PR Pipeline (CI gate before merge)

**File:** `.github/workflows/pr.yml`
**Trigger:** Every pull request targeting `main`
**Must pass:** Yes — all steps must succeed before the PR can be merged

### Steps (in order)

| Step | Command | What it does | Blocks PR on |
|------|---------|-------------|--------------|
| 1. Checkout | `actions/checkout@v4` | Pulls the PR branch code | — |
| 2. Setup Node | `actions/setup-node@v4` | Installs Node.js, restores npm cache | — |
| 3. Install | `npm ci` | Clean install from lockfile (no ^ resolution) | Missing/corrupt deps |
| 4. **Security audit (main)** | `npm audit --audit-level=high` | Scans dependencies for known vulnerabilities | High or critical CVEs |
| 5. **Security audit (worker)** | `cd worker && npm audit --audit-level=high` | Same scan for the worker subproject | High or critical CVEs |
| 6. Lint | `npm run lint` | ESLint checks across entire codebase | Any lint error |
| 7. Typecheck | `npm run typecheck` | TypeScript strict mode compilation | Any type error |
| 8. Test | `npm test` | Vitest unit test suite (630 tests) | Any test failure |
| 9. Build | `npm run build` | Full Next.js production build | Build errors, missing imports, SSR failures |

### How audit levels work

| Level | Blocks PR? | Examples |
|-------|-----------|----------|
| Critical | Yes | Remote code execution, auth bypass in a dependency |
| High | Yes | XSS in a dependency, prototype pollution |
| Moderate | No (warning only) | ReDoS, information disclosure |
| Low | No (warning only) | Debug info leak, minor path traversal |

### What to do when audit fails

1. Run `npm audit` locally to see the full report
2. If it's a **direct dependency**: update the package version in `package.json`
3. If it's a **transitive dependency**: run `npm audit fix` to update the lockfile
4. If upstream hasn't patched yet: evaluate risk and consider replacing the package

---

## Layer 3: Vercel Preview Deployments

**Trigger:** Every push to any branch (automatic via GitHub integration)
**No config file** — this is handled by Vercel's GitHub app

Every PR gets a unique preview URL (e.g., `boots-proposals-abc123.vercel.app`). Vercel posts this URL as a comment on the PR.

**What to check on preview:**
- Pages load without errors
- New features work as expected
- No console errors in browser dev tools
- Preview uses dev/test environment variables (Supabase dev branch, Stripe test mode)

---

## Layer 4: Deploy Pipeline (after merge to main)

**File:** `.github/workflows/deploy.yml`
**Trigger:** Push to `main` that touches specific paths
**Paths that trigger it:**
- `supabase/migrations/**`
- `boots-brain/**`
- `app/**`, `components/**`, `lib/**`
- `middleware.ts`, `next.config.ts`
- `worker/**`

### Jobs

#### Job 1: Supabase Type Sync (`sync-types`)

Generates fresh TypeScript types from the live database and auto-commits if changed.

```
1. Links to Supabase project
2. Runs: supabase gen types typescript > lib/database.types.ts
3. If types changed: commits and pushes with [skip ci] tag
```

**Important:** This job auto-pushes to main. The `[skip ci]` tag prevents infinite loops.

**Note:** Database migrations are NOT applied by this pipeline. Migrations are applied via the Supabase dashboard or MCP tool, then this job syncs the resulting types.

#### Job 2: Brain Change Detection (`check-brain-changes`)

Uses `dorny/paths-filter` to check if any files in `boots-brain/` changed. If not, the brain deploy job is skipped entirely.

#### Job 3: Brain Deploy (`deploy-brain`)

Only runs when `boots-brain/` files changed.

```
1. Sets up flyctl
2. cd boots-brain && flyctl deploy --remote-only
```

Deploys the Python FastAPI brain service to Fly.io (`ord` region).

#### Vercel Production Deploy

Not in this workflow — Vercel's GitHub integration automatically deploys every merge to `main`. No configuration needed.

---

## Layer 5: Post-Deploy Smoke Tests

**File:** `.github/workflows/smoke.yml`
**Trigger:** Push to `main` (also manual via `workflow_dispatch`)

### Steps

| Step | What it does |
|------|-------------|
| Install deps + Playwright | Sets up the test environment |
| Wait for deployment | 90-second pause for Vercel to finish deploying |
| Health check | `curl` to `/api/health` — must return HTTP 200 |
| Smoke tests | Playwright tests against `boots-proposals.vercel.app` |
| Upload results | Test reports saved as artifacts (7-day retention) |

### What smoke tests verify

- Production site loads
- Health endpoint responds
- Critical user flows work end-to-end (login, navigation)

### If smoke tests fail

The deployment already happened — this is a post-deploy safety net. If smoke tests fail:

1. Check the test artifacts in the GitHub Actions run
2. Determine if it's a real failure or a flaky test
3. If real: create a hotfix branch, fix, and merge quickly

---

## The Complete Flow

```
Developer machine                     GitHub                        Production
─────────────────                     ──────                        ──────────

git commit
  pre-commit hooks run
  (blocked if secrets/bypasses found)
       |
git push origin feature/xyz
  pre-push hook runs
  (blocked if pushing to main)
       |                              PR created
       |                                |
       |                              PR Pipeline runs:
       |                                npm audit ──── FAIL? PR blocked
       |                                lint ───────── FAIL? PR blocked
       |                                typecheck ──── FAIL? PR blocked
       |                                test ───────── FAIL? PR blocked
       |                                build ──────── FAIL? PR blocked
       |                                |
       |                              Vercel Preview deployed
       |                                (test on preview URL)
       |                                |
       |                              Damara reviews + merges
       |                                |
       |                              Push to main triggers:
       |                                deploy.yml (types + brain)
       |                                Vercel production deploy
       |                                smoke.yml (post-deploy tests)
       |                                              |
       |                                              v
       |                                        Live at
       |                                   boots-proposals.vercel.app
```

---

## Running Checks Locally

Before pushing, you can run the same checks CI runs:

```bash
# Security audit
npm audit --audit-level=high
cd worker && npm audit --audit-level=high && cd ..

# The four gates (same as PR pipeline)
npm run lint
npm run typecheck
npm test
npm run build
```

---

## Configuration Files Reference

| File | Purpose |
|------|---------|
| `.github/workflows/pr.yml` | PR validation pipeline (audit + lint + typecheck + test + build) |
| `.github/workflows/deploy.yml` | Post-merge deploy pipeline (type sync + brain deploy) |
| `.github/workflows/smoke.yml` | Post-deploy smoke tests |
| `.husky/pre-commit` | Local commit hooks (secrets, bypasses, lint-staged) |
| `.husky/pre-push` | Local push hook (blocks direct push to main) |
| `package.json` | Exact-pinned dependencies (no `^` or `~`) |
| `worker/package.json` | Worker subproject dependencies |

---

## Secrets Required by CI

These are configured in GitHub repository settings under Settings > Secrets and variables > Actions.

| Secret | Used by | Purpose |
|--------|---------|---------|
| `SUPABASE_ACCESS_TOKEN` | deploy.yml | Supabase CLI authentication |
| `SUPABASE_DB_PASSWORD` | deploy.yml | Link to Supabase project |
| `SUPABASE_PROJECT_ID` | deploy.yml | Target project for type generation |
| `FLY_API_TOKEN` | deploy.yml | Fly.io deployment authentication |
| `SMOKE_TEST_EMAIL` | smoke.yml | Test account for e2e smoke tests |
| `SMOKE_TEST_PASSWORD` | smoke.yml | Test account password |

---

*Last updated: 2026-03-16*
