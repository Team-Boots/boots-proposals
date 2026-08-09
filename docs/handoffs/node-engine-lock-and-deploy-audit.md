# Node Engine Lock + Deploy Pipeline Audit — 2026-08-09

Branch: `claude/node-engine-vercel-audit-5nb9qk`

## What changed in this PR

One line in `package.json`:

```diff
   "engines": {
-    "node": ">=24.0.0",
+    "node": "24.x",
     "npm": ">=11.0.0"
   },
```

**Why:** Vercel selects the build/runtime Node version from `engines.node`. An
open floor (`>=24.0.0`) means the moment Vercel offers a newer major (Node 26 is
already on Vercel Sandboxes), production builds silently jump majors with no
code change. `24.x` pins the major while still receiving 24.x security patches.
Node 24 is the current active LTS, GA on Vercel for builds and functions, and
matches the repo's existing `.nvmrc` and `.node-version` (both `24`).

Verified 2026-08-09:
- Vercel supported versions: 20.x / 22.x / 24.x; Node 20 is EOL upstream
  (2026-04-30) and deprecated on Vercel for new builds effective 2026-10-01
  (vercel.com/changelog/node-js-20-is-being-deprecated).
- Gates on this change: lint ✓ typecheck ✓ test ✓ (1046 passed) build ✓.

## Audit: why production is stuck on July 21

Damara asked why the Aug 7 vulnerability fixes aren't live even though Vercel
shows them as Ready production deployments. Precisely: the security fixes are
#387 (npm) and #388 (boots-brain Python); #389–#391 are unrelated same-day
commits (permission grants + a test fix) stuck behind the same pause.

**Two independent causes, both verified:**

### 1. Instant Rollback on July 21 paused production promotion

Vercel dashboard state (2026-08-09):
- Current production = deployment `056145d` ("fix: unblock landing demo videos",
  commit from Jun 1, deployed Jul 21) — shown with the blue rollback badge.
- Deployment `03e3bc6` ("Add files via upload", Jul 21) shows the red/error
  production badge — it was live, and production was rolled back from it to
  `056145d` the same day.
- After an Instant Rollback, Vercel **pauses automatic promotion** of new
  production deployments until a human promotes one. Every main-branch build
  since Jul 21 — including the Aug 7 security fixes — built successfully
  ("Ready") but sits **staged**, never assigned to the production domain.

**Fix (dashboard, no code):** Vercel → Deployments → newest main deployment
(`ee07471`) → ⋯ → **Promote to Production**. That both ships the security
fixes and re-enables automatic promotion.

### 2. The GitHub Actions deploy pipeline has never deployed anything

Every run of `deploy.yml` ("Ghost Schema Deploy Pipeline") on main is red —
checked back to 2026-05-27. Job-level failures from run `31230165662`
(commit `7d7192d`, Aug 8):

| Job | Failure | Evidence |
|---|---|---|
| `deploy-vercel` | `vercel: command not found` (exit 127) | The job runs `vercel --prod` but never installs the Vercel CLI (`npm ci` only installs project deps). This step has **never** succeeded. |
| `deploy-worker` | `Error: unauthorized` from Fly.io | `FLY_API_TOKEN` secret is invalid/expired. **The worker's Aug 7 npm security fixes are NOT deployed to Fly.io.** |
| `sync-types` | `supabase link` fails | Supabase secrets (`SUPABASE_ACCESS_TOKEN` / `SUPABASE_DB_PASSWORD` / `SUPABASE_PROJECT_ID`) failing auth. |
| `quality-gate` | ✅ passes | Lint/typecheck/test/build are green — the code itself is fine. |

The deployments visible in the Vercel dashboard are all produced by **Vercel's
GitHub integration**, which is enabled — despite the comment in `deploy.yml`
saying it "must be disabled" so deploys are gated by the pipeline. So today the
security-gated CLI path is dead and the supposedly-disabled integration is the
only thing deploying the web app.

### Boots-brain note

`4976e80` (#388, boots-brain Python dependency fixes) triggered `deploy-brain`
— that run also concluded failure at the same secrets wall. Assume the brain's
dependency fixes are **not** on Fly.io either until verified with
`flyctl releases -a boots-brain`.

## Follow-ups needing Damara approval (protected files — not touched here)

1. **`.github/workflows/*` — Node 20 → 24 in all four workflows**
   (`pr.yml`, `deploy.yml` ×2, `smoke.yml`). CI currently tests on Node 20
   (EOL Apr 2026, `npm ci` already emits EBADENGINE against the engines field)
   while Vercel builds on 24.
2. **`deploy.yml` — install the Vercel CLI** before `vercel --prod`
   (e.g. `npm i -g vercel@latest` with a verified version), or drop the job and
   officially rely on the Git integration. Decide which deploy path is the real
   one; today's split-brain is how a rollback went unnoticed for 19 days.
3. **Rotate/re-issue `FLY_API_TOKEN`** and re-run deploys so worker + brain pick
   up the Aug 7 security fixes.
4. **Fix Supabase secrets** for `sync-types`, or disable the job.
5. **`worker/Dockerfile`** — `FROM node:20-alpine` (EOL). Bump to
   `node:24-alpine` in its own PR with worker tests.
6. Optional hardening once CI is on 24: add `engine-strict=true` via `.npmrc`
   so a wrong local Node fails fast instead of warning.
