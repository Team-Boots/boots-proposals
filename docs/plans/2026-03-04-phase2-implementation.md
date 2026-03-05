# Phase 2: Dev Environment Setup — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Separate dev from production so tests and preview deployments never touch live data or billing.

**Architecture:** Supabase dev branch for isolated database, Vercel env var scoping for preview vs production, Stripe test mode keys for preview deployments. No code logic changes — separation is config-driven.

**Tech Stack:** Supabase branching (MCP), Vercel env vars, Stripe test mode, Husky/lint-staged (already installed)

---

### Task 1: Fix Supabase Branch State

The existing `main` branch has `MIGRATIONS_FAILED` status. Reset it, then create a `develop` branch.

**Step 1: Reset the failed main branch**

Use MCP tool:
```
mcp__supabase__reset_branch(branch_id: "2a0df4dc-b710-4fb3-91eb-59d40fa6dcdb")
```

Check status after reset — it should return to `ACTIVE_HEALTHY`.

**Step 2: Create the develop branch**

Use MCP tool:
```
mcp__supabase__create_branch(name: "develop")
```

This creates a fresh branch with all 44 production migrations applied. Record the returned `project_ref` — this is the dev Supabase URL and keys.

**Step 3: Verify the branch**

```
mcp__supabase__list_branches()
```

Expected: `develop` branch with status `ACTIVE_HEALTHY`.

---

### Task 2: Create `.env.example`

**Files:**
- Create: `.env.example`

**Step 1: Create the env template**

```bash
# .env.example — Boots Proposal System
# Copy to .env.local and fill in values.
# See docs/plans/2026-03-04-phase2-dev-environment-design.md for details.

# --- Supabase (REQUIRED) ---
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# --- Stripe (REQUIRED for billing features) ---
STRIPE_SECRET_KEY=sk_test_your-test-key
STRIPE_STARTER_PRICE_ID=price_xxx
STRIPE_PRO_PRICE_ID=price_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx

# --- App URL ---
NEXT_PUBLIC_APP_URL=http://localhost:3000

# --- AI Brain (optional — defaults to https://boots-brain.fly.dev) ---
BOOTS_BRAIN_URL=https://boots-brain.fly.dev
BRAIN_API_SECRET=your-shared-secret

# --- Sentry (optional) ---
NEXT_PUBLIC_SENTRY_DSN=
SENTRY_DSN=
```

**Step 2: Commit**

```bash
git add .env.example
git commit -m "docs: add .env.example with all required variables"
```

---

### Task 3: Add Dev Branch Hostname to next.config.ts

**Files:**
- Modify: `next.config.ts:6-13`

**Step 1: Add the dev branch Supabase hostname**

After the branch is created in Task 1, its hostname will follow the pattern `<branch-project-ref>.supabase.co`. Add it to `images.remotePatterns`:

```typescript
images: {
  remotePatterns: [
    {
      protocol: 'https',
      hostname: 'gqqzaphchpedaczatonq.supabase.co',
      port: '',
      pathname: '/storage/v1/object/public/**',
    },
    {
      protocol: 'https',
      hostname: '<BRANCH_PROJECT_REF>.supabase.co',
      port: '',
      pathname: '/storage/v1/object/public/**',
    },
  ],
},
```

Replace `<BRANCH_PROJECT_REF>` with the actual ref from Task 1.

**Step 2: Commit**

```bash
git add next.config.ts
git commit -m "feat: add dev branch Supabase hostname to image config"
```

---

### Task 4: Configure Vercel Preview Environment Variables

This is a manual step in the Vercel dashboard (or via Vercel CLI). These variables must be scoped to **Preview** only.

**Step 1: Get dev branch credentials**

From the Supabase dashboard for the `develop` branch project, collect:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

**Step 2: Set Preview-scoped env vars in Vercel**

In the Vercel dashboard → Project Settings → Environment Variables, add or update these for **Preview** scope only:

| Variable | Value | Scope |
|----------|-------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Dev branch URL | Preview |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Dev branch anon key | Preview |
| `SUPABASE_SERVICE_ROLE_KEY` | Dev branch service role key | Preview |
| `STRIPE_SECRET_KEY` | `sk_test_...` (from Stripe test mode) | Preview |
| `STRIPE_STARTER_PRICE_ID` | Test-mode starter price ID | Preview |
| `STRIPE_PRO_PRICE_ID` | Test-mode pro price ID | Preview |
| `STRIPE_WEBHOOK_SECRET` | Test webhook secret | Preview |
| `NEXT_PUBLIC_APP_URL` | Leave unset (Vercel auto-sets `VERCEL_URL`) | Preview |

**Step 3: Verify**

Push a test branch and confirm the Vercel preview deployment uses dev Supabase (check browser console for Supabase URL).

---

### Task 5: Set Up Stripe Test Mode Products

This is a manual step in the Stripe dashboard.

**Step 1: Switch to test mode in Stripe dashboard**

Toggle to "Test mode" in the Stripe dashboard header.

**Step 2: Create test products mirroring production**

Create two products:
1. **Starter Plan** — set the monthly price to match production ($29/mo or whatever current price is). Copy the `price_xxx` ID.
2. **Professional Plan** — same approach. Copy the `price_xxx` ID.

**Step 3: Create test webhook endpoint**

In Stripe Dashboard → Developers → Webhooks → Add endpoint:
- URL: A Vercel preview deployment URL + `/api/webhooks/stripe` (e.g., `https://boots-proposals-git-phase2-dev-env-bootsagentai.vercel.app/api/webhooks/stripe`)
- Events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded`, `invoice.payment_failed`
- Copy the webhook signing secret (`whsec_...`)

**Step 4: Use the price IDs and webhook secret in Task 4**

These are the values for `STRIPE_STARTER_PRICE_ID`, `STRIPE_PRO_PRICE_ID`, and `STRIPE_WEBHOOK_SECRET` in the Preview env vars.

---

### Task 6: Update sync-secrets.sh

**Files:**
- Modify: `sync-secrets.sh`

**Step 1: Add dev/prod flag support**

Replace the current script with:

```bash
#!/bin/bash
# Sync secrets from Vercel to Fly.io
# Usage: ./sync-secrets.sh [--dev | --prod]
# Default: --prod

set -euo pipefail

MODE="${1:---prod}"

if [ "$MODE" = "--dev" ]; then
  ENV="preview"
  FLY_APP="boots-proposal-worker"
  echo "Pulling PREVIEW env from Vercel..."
elif [ "$MODE" = "--prod" ]; then
  ENV="production"
  FLY_APP="boots-proposal-worker"
  echo "Pulling PRODUCTION env from Vercel..."
else
  echo "Usage: ./sync-secrets.sh [--dev | --prod]"
  exit 1
fi

vercel env pull ".env.$ENV" --yes --environment "$ENV"

KEYS_TO_SYNC=(
  "NEXT_PUBLIC_SUPABASE_URL"
  "NEXT_PUBLIC_SUPABASE_ANON_KEY"
  "SUPABASE_SERVICE_ROLE_KEY"
  "ANTHROPIC_API_KEY"
  "STRIPE_WEBHOOK_SECRET"
  "STRIPE_SECRET_KEY"
)

echo "Syncing keys to Fly.io ($FLY_APP)..."

for KEY in "${KEYS_TO_SYNC[@]}"; do
  VALUE=$(grep "^$KEY=" ".env.$ENV" | cut -d'=' -f2- | tr -d '"')
  if [ -n "$VALUE" ]; then
    echo "  -> Setting $KEY"
    fly secrets set "$KEY=$VALUE" --app "$FLY_APP"
  else
    echo "  Warning: $KEY not found in .env.$ENV"
  fi
done

# Cleanup pulled env file
rm -f ".env.$ENV"

echo "Sync complete!"
```

**Step 2: Commit**

```bash
git add sync-secrets.sh
git commit -m "feat: add --dev/--prod flag to sync-secrets.sh"
```

---

### Task 7: Update .env.local for Integration Tests

**Step 1: Create or update local `.env.local`**

After Task 1, populate `.env.local` with dev branch credentials so integration tests run against the dev database:

```
NEXT_PUBLIC_SUPABASE_URL=https://<BRANCH_PROJECT_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<dev-branch-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<dev-branch-service-role-key>
```

This file is gitignored. `vitest.config.ts` already loads it via `dotenv.config({ path: '.env.local' })`.

**Step 2: Run integration tests to verify**

```bash
npm run test:integration
```

Expected: Tests run against the dev branch Supabase, not production.

---

### Task 8: Final Verification and Commit

**Step 1: Run full validation suite**

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

All four must pass.

**Step 2: Push branch and create PR**

```bash
git push -u origin phase2/dev-environment
gh pr create --title "Phase 2: Dev Environment Setup" --body "..."
```

---

## Manual Steps Summary (Damara)

These steps require dashboard access and cannot be automated:

1. **Stripe Dashboard**: Create test-mode products + webhook endpoint (Task 5)
2. **Vercel Dashboard**: Set Preview-scoped env vars (Task 4)
3. **Local**: Copy dev branch credentials into `.env.local` (Task 7)
