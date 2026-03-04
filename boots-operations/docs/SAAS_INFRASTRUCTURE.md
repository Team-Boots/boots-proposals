# SaaS Infrastructure & Deployment Plan

## boots-proposals SaaS Transformation

**Current State:** Single-tenant Next.js 16 app deployed manually via `npx vercel --prod`. No CI/CD, no staging, no monitoring, no automated testing in pipeline.

**Target State:** Multi-tenant SaaS with automated CI/CD, staging environments, monitoring, and production-grade infrastructure.

---

## 1. Environment Strategy

### 1.1 Environment Overview

| Environment | App Platform | Database | Branch | URL |
|---|---|---|---|---|
| **Local Dev** | `next dev` (localhost:3000) | Supabase Local (`supabase start`) | feature/* | http://localhost:3000 |
| **Preview/Staging** | Vercel Preview Deployments | Supabase Branch DB | PR branches | `*.vercel.app` (auto-generated) |
| **Production** | Vercel Production | Supabase Production (`gqqzaphchpedaczatonq`) | main | `boots-proposals.vercel.app` / custom domain |

### 1.2 Environment Variables

All secrets are managed through Vercel Environment Variables (Settings > Environment Variables). Never commit secrets to git.

**Required variables per environment:**

```
# Supabase
NEXT_PUBLIC_SUPABASE_URL=           # Public: differs per environment
NEXT_PUBLIC_SUPABASE_ANON_KEY=      # Public: differs per environment
SUPABASE_SERVICE_ROLE_KEY=          # Secret: server-side only

# Auth
ADMIN_PASSWORD=                     # Secret: hashed admin password
JWT_SECRET=                         # Secret: JWT signing key (min 256-bit)

# AI
ANTHROPIC_API_KEY=                  # Secret: Claude API key

# App
NEXT_PUBLIC_APP_URL=                # Public: canonical app URL

# Stripe (new for SaaS)
STRIPE_SECRET_KEY=                  # Secret
STRIPE_WEBHOOK_SECRET=              # Secret
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY= # Public

# Email (new for SaaS)
RESEND_API_KEY=                     # Secret

# Monitoring (new for SaaS)
SENTRY_DSN=                         # Public (safe to expose)
NEXT_PUBLIC_SENTRY_DSN=             # Public
SENTRY_AUTH_TOKEN=                  # Secret: for source map uploads
SENTRY_ORG=                         # Build-time
SENTRY_PROJECT=                     # Build-time

# Analytics (new for SaaS)
NEXT_PUBLIC_POSTHOG_KEY=            # Public
NEXT_PUBLIC_POSTHOG_HOST=           # Public
```

**Vercel environment scoping:**

```bash
# Production-only
vercel env add STRIPE_SECRET_KEY production
vercel env add STRIPE_WEBHOOK_SECRET production

# Preview (staging) - use Stripe test mode keys
vercel env add STRIPE_SECRET_KEY preview
vercel env add STRIPE_WEBHOOK_SECRET preview

# All environments
vercel env add SENTRY_DSN production preview development
```

### 1.3 Local Development Setup

```bash
# 1. Clone and install
git clone https://github.com/BootsAgentAI/boots-proposals.git
cd boots-proposals
npm install

# 2. Start Supabase locally
npx supabase start
# This outputs local URL and keys - use these for .env.local

# 3. Create .env.local from example
cp .env.local.example .env.local
# Fill in local Supabase URL/keys from step 2

# 4. Run migrations against local DB
npx supabase db reset

# 5. Start dev server
npm run dev
```

### 1.4 .env.local.example (updated for SaaS)

```env
# Supabase (local dev - from `supabase start` output)
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<from supabase start>
SUPABASE_SERVICE_ROLE_KEY=<from supabase start>

# Auth
ADMIN_PASSWORD=localdevpassword
JWT_SECRET=local-dev-jwt-secret-min-32-chars-long

# AI
ANTHROPIC_API_KEY=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Stripe (test mode)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...

# Email (optional for local dev)
RESEND_API_KEY=

# Monitoring (optional for local dev)
SENTRY_DSN=
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=
```

---

## 2. CI/CD Pipeline (GitHub Actions)

### 2.1 Pipeline Overview

```
PR opened/updated:
  lint -> typecheck -> unit tests -> preview deploy -> comment PR with URL

Merge to main:
  lint -> typecheck -> full tests -> build -> deploy production -> smoke test -> notify
```

### 2.2 GitHub Actions: PR Pipeline

Create `.github/workflows/pr.yml`:

```yaml
name: PR Pipeline

on:
  pull_request:
    branches: [main]
    types: [opened, synchronize, reopened]

concurrency:
  group: pr-${{ github.event.pull_request.number }}
  cancel-in-progress: true

env:
  NODE_VERSION: '20'

jobs:
  lint-and-typecheck:
    name: Lint & Type Check
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - run: npm ci

      - name: Lint
        run: npm run lint

      - name: Type Check
        run: npx tsc --noEmit

  test:
    name: Unit Tests
    runs-on: ubuntu-latest
    needs: lint-and-typecheck
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - run: npm ci

      - name: Run Tests
        run: npm test
        env:
          NEXT_PUBLIC_SUPABASE_URL: http://localhost:54321
          NEXT_PUBLIC_SUPABASE_ANON_KEY: test-anon-key
          JWT_SECRET: test-jwt-secret-for-ci-minimum-32-chars
          ANTHROPIC_API_KEY: test-key

  preview-deploy:
    name: Preview Deploy
    runs-on: ubuntu-latest
    needs: [lint-and-typecheck, test]
    permissions:
      pull-requests: write
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - run: npm ci

      - name: Deploy to Vercel Preview
        id: deploy
        run: |
          npm i -g vercel
          DEPLOY_URL=$(vercel --token=${{ secrets.VERCEL_TOKEN }} \
            --yes \
            --scope=${{ secrets.VERCEL_ORG_ID }} \
            2>&1 | tail -1)
          echo "url=$DEPLOY_URL" >> "$GITHUB_OUTPUT"
        env:
          VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
          VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}

      - name: Comment PR with Preview URL
        uses: actions/github-script@v7
        with:
          script: |
            const url = '${{ steps.deploy.outputs.url }}';
            const body = `## Preview Deployment\n\nDeployed to: ${url}\n\n_Auto-generated by CI_`;
            const { data: comments } = await github.rest.issues.listComments({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
            });
            const existing = comments.find(c => c.body.includes('Preview Deployment'));
            if (existing) {
              await github.rest.issues.updateComment({
                owner: context.repo.owner,
                repo: context.repo.repo,
                comment_id: existing.id,
                body,
              });
            } else {
              await github.rest.issues.createComment({
                owner: context.repo.owner,
                repo: context.repo.repo,
                issue_number: context.issue.number,
                body,
              });
            }

  db-migration-check:
    name: Migration Check
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: supabase/setup-cli@v1
        with:
          version: latest

      - name: Check migrations are valid
        run: |
          supabase init --workdir . 2>/dev/null || true
          supabase db lint --workdir .
```

### 2.3 GitHub Actions: Production Deploy

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy Production

on:
  push:
    branches: [main]

concurrency:
  group: production-deploy
  cancel-in-progress: false

env:
  NODE_VERSION: '20'

jobs:
  validate:
    name: Validate
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit
      - name: Run Tests
        run: npm test
        env:
          NEXT_PUBLIC_SUPABASE_URL: http://localhost:54321
          NEXT_PUBLIC_SUPABASE_ANON_KEY: test-anon-key
          JWT_SECRET: test-jwt-secret-for-ci-minimum-32-chars
          ANTHROPIC_API_KEY: test-key

  migrate-db:
    name: Run Database Migrations
    runs-on: ubuntu-latest
    needs: validate
    steps:
      - uses: actions/checkout@v4

      - uses: supabase/setup-cli@v1
        with:
          version: latest

      - name: Link Supabase Project
        run: supabase link --project-ref ${{ secrets.SUPABASE_PROJECT_REF }}
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}

      - name: Run Migrations
        run: supabase db push
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}

  deploy:
    name: Deploy to Production
    runs-on: ubuntu-latest
    needs: [validate, migrate-db]
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - run: npm ci

      - name: Deploy to Vercel Production
        id: deploy
        run: |
          npm i -g vercel
          DEPLOY_URL=$(vercel --prod \
            --token=${{ secrets.VERCEL_TOKEN }} \
            --scope=${{ secrets.VERCEL_ORG_ID }} \
            --yes \
            2>&1 | tail -1)
          echo "url=$DEPLOY_URL" >> "$GITHUB_OUTPUT"
        env:
          VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
          VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}

      - name: Smoke Test
        run: |
          sleep 10
          STATUS=$(curl -s -o /dev/null -w "%{http_code}" ${{ steps.deploy.outputs.url }}/login)
          if [ "$STATUS" -ne 200 ]; then
            echo "Smoke test failed with status $STATUS"
            exit 1
          fi
          echo "Smoke test passed (HTTP $STATUS)"

      - name: Notify on Failure
        if: failure()
        uses: actions/github-script@v7
        with:
          script: |
            await github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: `Production deploy failed: ${context.sha.substring(0, 7)}`,
              body: `Deploy failed for commit ${context.sha}.\n\nRun: ${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`,
              labels: ['deploy-failure', 'urgent'],
            });

  sentry-release:
    name: Sentry Release
    runs-on: ubuntu-latest
    needs: deploy
    steps:
      - uses: actions/checkout@v4

      - name: Create Sentry Release
        uses: getsentry/action-release@v1
        env:
          SENTRY_AUTH_TOKEN: ${{ secrets.SENTRY_AUTH_TOKEN }}
          SENTRY_ORG: ${{ secrets.SENTRY_ORG }}
          SENTRY_PROJECT: ${{ secrets.SENTRY_PROJECT }}
        with:
          environment: production
          sourcemaps: '.next'
```

### 2.4 Required GitHub Secrets

```
VERCEL_TOKEN              - Vercel API token (Settings > Tokens)
VERCEL_ORG_ID             - team_Qvo8L4LGqXe5Aib0ylVqeLuJ
VERCEL_PROJECT_ID         - prj_EcRMu3tFr6LrP6mJES3eEluFkCLG
SUPABASE_ACCESS_TOKEN     - Personal access token (supabase.com/dashboard/account/tokens)
SUPABASE_PROJECT_REF      - gqqzaphchpedaczatonq
SENTRY_AUTH_TOKEN         - Sentry internal integration token
SENTRY_ORG                - Sentry org slug
SENTRY_PROJECT            - Sentry project slug
```

### 2.5 Rollback Strategy

**Vercel rollback (instant):**

```bash
# List recent deployments
vercel ls --token=$VERCEL_TOKEN

# Promote a previous deployment to production
vercel promote <deployment-url> --token=$VERCEL_TOKEN --scope=team_Qvo8L4LGqXe5Aib0ylVqeLuJ
```

**Database rollback:**

Supabase migrations are forward-only. For rollbacks, create a new migration that reverses the change:

```bash
# Create a rollback migration
npx supabase migration new rollback_<description>
# Write the reverse SQL
npx supabase db push
```

For emergencies, Supabase provides point-in-time recovery (Pro plan, see section 8).

---

## 3. Supabase Infrastructure

### 3.1 Current State

- **Project:** `gqqzaphchpedaczatonq` (us-east-1)
- **Tables:** proposals, contracts, clients, services, templates, page_views
- **Migrations:** 1 file (`001_create_templates_table.sql`)
- **Auth:** Custom JWT (not Supabase Auth)
- **RLS:** Enabled with service-role bypass

### 3.2 Migration Management

```bash
# Initialize Supabase CLI in project (one-time)
npx supabase init

# Link to remote project
npx supabase link --project-ref gqqzaphchpedaczatonq

# Create a new migration from a schema diff
npx supabase db diff --use-migra -f <migration_name>

# Create a blank migration to write manually
npx supabase migration new <migration_name>

# Apply migrations locally
npx supabase db reset

# Push migrations to production
npx supabase db push

# Pull remote schema to sync local state
npx supabase db pull
```

**Migration naming convention:**

```
YYYYMMDDHHMMSS_description.sql
```

The Supabase CLI auto-generates the timestamp prefix.

### 3.3 Multi-Tenant Schema Changes

The SaaS transformation requires adding organization-scoped tables. Key migrations:

```sql
-- Migration: add_organizations_and_tenancy
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'professional', 'enterprise')),
  settings JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER organizations_updated_at BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Add org_id to all tenant-scoped tables
ALTER TABLE proposals ADD COLUMN org_id UUID REFERENCES organizations(id);
ALTER TABLE contracts ADD COLUMN org_id UUID REFERENCES organizations(id);
ALTER TABLE clients ADD COLUMN org_id UUID REFERENCES organizations(id);
ALTER TABLE services ADD COLUMN org_id UUID REFERENCES organizations(id);
ALTER TABLE templates ADD COLUMN org_id UUID REFERENCES organizations(id);

-- Indexes for tenant queries
CREATE INDEX idx_proposals_org_id ON proposals(org_id);
CREATE INDEX idx_contracts_org_id ON contracts(org_id);
CREATE INDEX idx_clients_org_id ON clients(org_id);
CREATE INDEX idx_services_org_id ON services(org_id);
CREATE INDEX idx_templates_org_id ON templates(org_id);
```

### 3.4 Branch Databases for PRs

Supabase branching creates isolated Postgres instances per PR:

```bash
# Create a branch (linked to Git branch)
npx supabase branches create <branch-name>

# List branches
npx supabase branches list

# Delete a branch
npx supabase branches delete <branch-id>
```

In CI, branch databases are auto-created for PRs if configured in the Supabase dashboard under Branches (requires Pro plan).

### 3.5 Connection Pooling (Supavisor)

Supabase includes Supavisor connection pooling by default. For the SaaS app:

- **Transaction mode** (port 6543): For serverless functions (Vercel). Each request gets a connection from the pool.
- **Session mode** (port 5432): For long-lived connections, migrations.

Update `lib/supabase.ts` connection to use the pooler URL for production:

```
# Direct connection (for migrations)
postgresql://postgres.[ref]:[password]@aws-0-us-east-1.pooler.supabase.com:5432/postgres

# Pooled connection (for app)
postgresql://postgres.[ref]:[password]@aws-0-us-east-1.pooler.supabase.com:6543/postgres
```

The Supabase JS client uses REST API by default, which already goes through the API gateway with built-in connection pooling. Direct pooler connections are needed if using raw SQL or an ORM.

### 3.6 Edge Functions (Stripe Webhooks)

For Stripe webhook handling, use a Supabase Edge Function or a Next.js API route. Given the existing Next.js architecture, **use a Next.js API route** (`app/api/webhooks/stripe/route.ts`). This keeps all application logic in one codebase.

Reserve Supabase Edge Functions for:

- Cron jobs (subscription renewal checks, usage metering)
- Background tasks that should run close to the database

```bash
# Create an edge function
npx supabase functions new stripe-subscription-check

# Deploy
npx supabase functions deploy stripe-subscription-check

# Set secrets for edge functions
npx supabase secrets set STRIPE_SECRET_KEY=sk_live_...
```

### 3.7 Storage Buckets

```sql
-- Create storage buckets per feature
INSERT INTO storage.buckets (id, name, public) VALUES
  ('org-logos', 'org-logos', true),         -- Public: org logos
  ('proposal-assets', 'proposal-assets', false),  -- Private: attached images/docs
  ('exports', 'exports', false);            -- Private: PDF exports

-- RLS for org-scoped access (applied after multi-tenant migration)
CREATE POLICY "Org members can access their assets"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'proposal-assets' AND
    (storage.foldername(name))[1] = current_setting('app.current_org_id', true)
  );
```

### 3.8 Realtime (Future)

For collaborative editing (multiple users editing a proposal):

```typescript
// Subscribe to proposal changes
const channel = supabase
  .channel('proposal:' + proposalId)
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'proposals',
    filter: `id=eq.${proposalId}`,
  }, (payload) => {
    // Update local state
  })
  .subscribe();
```

Not needed for initial SaaS launch. Add when team collaboration features are built.

---

## 4. Vercel Configuration

### 4.1 Updated vercel.json

```json
{
  "framework": "nextjs",
  "regions": ["iad1"],
  "headers": [
    {
      "source": "/api/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "no-store, no-cache, must-revalidate" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ]
    },
    {
      "source": "/p/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, s-maxage=60, stale-while-revalidate=300" },
        { "key": "X-Content-Type-Options", "value": "nosniff" }
      ]
    },
    {
      "source": "/c/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, s-maxage=60, stale-while-revalidate=300" },
        { "key": "X-Content-Type-Options", "value": "nosniff" }
      ]
    }
  ],
  "functions": {
    "app/api/generate-proposal/route.ts": {
      "maxDuration": 60,
      "memory": 1024
    },
    "app/api/extract-text/route.ts": {
      "maxDuration": 30,
      "memory": 512
    },
    "app/api/webhooks/stripe/route.ts": {
      "maxDuration": 30,
      "memory": 256
    }
  }
}
```

**Key decisions:**

- **Region `iad1`** (US East / Virginia): Co-located with Supabase `us-east-1` for minimal latency.
- **Public pages** (`/p/`, `/c/`, `/r/`): Cached at edge for 60s with stale-while-revalidate.
- **API routes**: No caching, security headers.
- **AI generation endpoint**: 60s timeout, 1GB memory (Claude API calls can be slow).

### 4.2 Custom Domains

**Option A: Subdomain per org (recommended)**

```
{org-slug}.bootsproposals.com
```

Configure in Vercel:
1. Add `*.bootsproposals.com` as a wildcard domain
2. Point DNS: `*.bootsproposals.com` CNAME to `cname.vercel-dns.com`
3. Handle org routing in `proxy.ts`

```typescript
// In proxy.ts - extract org from subdomain
export function proxy(request: NextRequest) {
  const hostname = request.headers.get('host') || '';
  const subdomain = hostname.split('.')[0];

  // Skip for main app domain
  if (subdomain === 'app' || subdomain === 'www' || subdomain === 'bootsproposals') {
    // Main app routing (landing page, auth, etc.)
  } else {
    // Org-scoped routing - inject org context
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-org-slug', subdomain);
  }
  // ... existing auth logic
}
```

**Option B: Path-based routing (simpler, for initial launch)**

```
app.bootsproposals.com/org/{slug}/...
```

No wildcard domain needed. Simpler to implement initially. Migrate to subdomains later.

**Recommended approach:** Start with Option B for MVP, migrate to Option A when custom domains become a paid feature.

### 4.3 Caching Strategy

| Route Pattern | Cache Strategy | TTL |
|---|---|---|
| `/p/[id]` (public proposals) | ISR with on-demand revalidation | 60s + stale 300s |
| `/c/[id]` (public contracts) | ISR with on-demand revalidation | 60s + stale 300s |
| `/r/[id]` (public reports) | ISR with on-demand revalidation | 60s + stale 300s |
| `/api/*` | No cache | 0 |
| Dashboard pages | Dynamic, no cache | 0 |
| Landing page `/` | Static, revalidate on deploy | Build-time |
| `/_next/static/*` | Immutable | Infinite (hashed) |

Implement on-demand revalidation when a proposal/contract is updated:

```typescript
// In the proposal update API route
import { revalidatePath } from 'next/cache';

// After saving to DB
revalidatePath(`/p/${proposal.slug}`);
```

### 4.4 Serverless Function Limits (Vercel Pro)

| Config | Free | Pro (recommended) |
|---|---|---|
| Max Duration | 10s | 60s (needed for AI generation) |
| Memory | 1024 MB | 3008 MB |
| Concurrent Executions | 10 | 1000 |
| Bandwidth | 100 GB | 1 TB |

Vercel Pro is required for production SaaS due to the 60s timeout for AI generation.

### 4.5 Updated next.config.ts

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'gqqzaphchpedaczatonq.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '4mb',
    },
  },
  // Security headers handled in vercel.json
};

export default nextConfig;
```

---

## 5. Third-Party Services

### 5.1 Stripe (Billing)

**Products & Prices:**

| Plan | Monthly | Annual | Stripe Product |
|---|---|---|---|
| Free | $0 | $0 | (no product) |
| Starter | $29/mo | $290/yr | `prod_starter` |
| Professional | $79/mo | $790/yr | `prod_professional` |
| Enterprise | Custom | Custom | `prod_enterprise` |

**Setup commands:**

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login
stripe login

# Create products (one-time)
stripe products create --name="Starter" --description="For freelancers"
stripe products create --name="Professional" --description="For growing agencies"

# Create prices
stripe prices create --product=prod_xxx --unit-amount=2900 --currency=usd --recurring[interval]=month
stripe prices create --product=prod_xxx --unit-amount=29000 --currency=usd --recurring[interval]=year

# Listen for webhooks locally
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

**Webhook events to handle:**

- `checkout.session.completed` - Provision org after payment
- `customer.subscription.updated` - Plan changes
- `customer.subscription.deleted` - Cancellation
- `invoice.payment_failed` - Payment failure, notify user
- `invoice.paid` - Confirm payment, update org status

### 5.2 Email (Resend)

Transactional email for:

- **Org invitations**: User invited to join an organization
- **Billing alerts**: Payment failed, subscription expiring
- **Proposal notifications**: Client viewed proposal, contract signed
- **System alerts**: Password reset, security notifications

```bash
# Install
npm install resend

# Verify domain
# Add DNS records from Resend dashboard for bootsproposals.com
# MX, TXT (SPF), CNAME (DKIM) records
```

**Cost:** Free up to 3,000 emails/month, then $20/month for 50,000.

### 5.3 Error Tracking (Sentry)

```bash
# Install Sentry SDK
npm install @sentry/nextjs

# Initialize
npx @sentry/wizard@latest -i nextjs
```

This creates `sentry.client.config.ts`, `sentry.server.config.ts`, and `sentry.edge.config.ts` with default configuration.

**Key Sentry configuration:**

```typescript
// sentry.client.config.ts
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.VERCEL_ENV || 'development',
  tracesSampleRate: 0.1,          // 10% of transactions for performance
  replaysSessionSampleRate: 0.01, // 1% of sessions for replay
  replaysOnErrorSampleRate: 1.0,  // 100% of error sessions for replay
});
```

**Cost:** Free tier covers 5K errors + 10K performance events/month. Developer plan $26/month for 50K.

### 5.4 Analytics (PostHog)

Privacy-first analytics with event tracking, funnels, and feature flags.

```bash
npm install posthog-js
```

```typescript
// lib/posthog.ts
import posthog from 'posthog-js';

export function initPostHog() {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
      capture_pageview: false, // Manual pageview tracking for SPA
      persistence: 'localStorage+cookie',
    });
  }
}
```

**Key events to track:**

- `org_created`, `user_invited`, `user_onboarded`
- `proposal_created`, `proposal_sent`, `proposal_viewed`
- `contract_created`, `contract_signed`
- `plan_upgraded`, `plan_downgraded`, `plan_cancelled`

**Cost:** Free up to 1M events/month. $0 self-hosted option available.

### 5.5 Uptime Monitoring (BetterUptime / BetterStack)

Monitor:

| Check | URL | Interval | Alert |
|---|---|---|---|
| App Health | `https://bootsproposals.com/login` | 1 min | Slack + Email |
| API Health | `https://bootsproposals.com/api/health` | 1 min | Slack + Email |
| Supabase | `https://gqqzaphchpedaczatonq.supabase.co/rest/v1/` | 5 min | Email |
| Stripe Webhook | Internal check | 5 min | Email |

Create a health check endpoint:

```typescript
// app/api/health/route.ts
export async function GET() {
  const checks = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    supabase: false,
    version: process.env.VERCEL_GIT_COMMIT_SHA?.substring(0, 7) || 'dev',
  };

  try {
    const { error } = await supabase.from('organizations').select('id').limit(1);
    checks.supabase = !error;
  } catch {}

  const allHealthy = checks.supabase;
  return Response.json(checks, { status: allHealthy ? 200 : 503 });
}
```

**Cost:** Free tier for 10 monitors. Paid at $25/month for advanced features.

---

## 6. Scaling Plan & Cost Estimates

### 6.1 At 100 Users (0-6 months, early traction)

**Infrastructure:**

| Service | Plan | Cost/month |
|---|---|---|
| Vercel | Pro | $20 |
| Supabase | Free (then Pro at ~50 orgs) | $0-$25 |
| Stripe | Pay-as-you-go | ~$0 (2.9% + 30c per txn) |
| Resend | Free | $0 |
| Sentry | Free | $0 |
| PostHog | Free | $0 |
| BetterUptime | Free | $0 |
| Domain | `.com` | $1 |
| **Total** | | **$21-$46/mo** |

**Database sizing:**

- ~100 organizations, ~500 proposals, ~200 contracts
- ~50MB database, well within free tier (500MB)
- No special indexing needed beyond org_id indexes

**Actions needed:**

- Vercel Pro required for 60s function timeout
- Basic monitoring setup
- Manual database backups (weekly export)

### 6.2 At 1,000 Users (6-18 months, growth phase)

**Infrastructure:**

| Service | Plan | Cost/month |
|---|---|---|
| Vercel | Pro | $20 |
| Supabase | Pro | $25 |
| Stripe | Pay-as-you-go | ~$100-300 |
| Resend | Pro | $20 |
| Sentry | Developer | $26 |
| PostHog | Free (self-host) or $0 | $0 |
| BetterUptime | Free | $0 |
| Anthropic API | Usage-based | ~$50-200 |
| Domain + SSL | | $1 |
| **Total** | | **$142-$572/mo** |

**Database sizing:**

- ~1,000 organizations, ~10,000 proposals, ~5,000 contracts
- ~2GB database
- Supabase Pro includes 8GB, daily backups, PITR

**Actions needed:**

- Upgrade Supabase to Pro for PITR and performance
- Add database read replicas if read-heavy queries emerge
- Implement caching layer for frequently accessed proposals
- Add rate limiting per organization
- Set up proper alerting thresholds

**Database optimization:**

```sql
-- Composite indexes for common queries
CREATE INDEX idx_proposals_org_status ON proposals(org_id, status);
CREATE INDEX idx_contracts_org_status ON contracts(org_id, status);
CREATE INDEX idx_page_views_proposal_date ON page_views(proposal_id, viewed_at);

-- Partial index for active subscriptions
CREATE INDEX idx_orgs_active ON organizations(id) WHERE plan != 'free';
```

### 6.3 At 10,000 Users (18-36 months, scale phase)

**Infrastructure:**

| Service | Plan | Cost/month |
|---|---|---|
| Vercel | Pro (+ bandwidth overage) | $20-$150 |
| Supabase | Pro (Large compute) | $25-$200 |
| Stripe | Pay-as-you-go | ~$1,000-3,000 |
| Resend | Business | $100 |
| Sentry | Team | $80 |
| PostHog | Self-hosted or paid | $0-$450 |
| BetterUptime | Pro | $25 |
| Anthropic API | Usage-based | ~$500-2,000 |
| CDN / Cloudflare | Pro | $25 |
| Domain + SSL | | $1 |
| **Total** | | **$1,776-$6,031/mo** |

**Database sizing:**

- ~10,000 organizations, ~100,000 proposals, ~50,000 contracts
- ~20GB database
- Read replica needed for analytics/reporting queries
- Consider Supabase Large compute add-on ($100/mo per additional compute)

**Actions needed:**

- Supabase read replica for analytics queries
- Cloudflare in front of Vercel for DDoS protection and additional caching
- Background job queue for PDF generation, email sends
- Database partitioning for page_views by date
- Consider moving AI generation to a queue-based system
- SOC 2 compliance preparation

**Database optimization:**

```sql
-- Partition page_views by month for query performance
CREATE TABLE page_views_partitioned (
  LIKE page_views INCLUDING ALL
) PARTITION BY RANGE (viewed_at);

-- Read replica connection for analytics
-- Configure in Supabase dashboard, use separate connection string
```

### 6.4 Revenue vs. Cost Projections

| Users | Estimated MRR | Infrastructure Cost | Margin |
|---|---|---|---|
| 100 | $1,500 (50 paid @ $30 avg) | $46 | 97% |
| 1,000 | $20,000 (600 paid @ $33 avg) | $400 | 98% |
| 10,000 | $250,000 (6,000 paid @ $42 avg) | $4,000 | 98% |

SaaS infrastructure costs remain very favorable due to Vercel's per-request pricing and Supabase's generous plans.

---

## 7. Security Infrastructure

### 7.1 WAF & DDoS Protection

**Vercel built-in:**

- Automatic DDoS protection on all deployments
- Edge network absorbs volumetric attacks
- Vercel Firewall (Pro plan) for custom rules

**Additional (at scale):**

- Cloudflare Pro ($25/mo) in front of Vercel for advanced WAF rules
- Configure Vercel to only accept traffic from Cloudflare IPs

### 7.2 Rate Limiting

Implement in `proxy.ts` using Vercel KV or in-memory counters:

```typescript
// Rate limit configuration per route group
const RATE_LIMITS = {
  'api/generate-proposal': { window: 60, max: 5 },   // 5 AI generations per minute
  'api/auth': { window: 300, max: 10 },               // 10 auth attempts per 5 min
  'api/webhooks': { window: 1, max: 100 },             // 100 webhook calls per second
  'default': { window: 60, max: 100 },                 // 100 API calls per minute
};
```

For production, use Vercel KV (Redis) or Upstash Redis for distributed rate limiting:

```bash
# Add Vercel KV store
vercel env add KV_REST_API_URL production preview
vercel env add KV_REST_API_TOKEN production preview
```

### 7.3 Secrets Management

**Principles:**

1. All secrets in Vercel Environment Variables (encrypted at rest)
2. Environment-scoped (production secrets never leak to preview)
3. `.env.local` for local development only, gitignored
4. Rotate secrets quarterly: JWT_SECRET, API keys
5. Service role key restricted to server-side only (never in `NEXT_PUBLIC_*`)

**Secret rotation procedure:**

```bash
# 1. Generate new secret
NEW_SECRET=$(openssl rand -hex 32)

# 2. Set new secret in Vercel (takes effect on next deploy)
vercel env rm JWT_SECRET production
vercel env add JWT_SECRET production <<< "$NEW_SECRET"

# 3. Deploy
vercel --prod

# 4. Verify app still works
curl -s -o /dev/null -w "%{http_code}" https://bootsproposals.com/api/health
```

### 7.4 Audit Logging

Track security-relevant events in a dedicated table:

```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id),
  user_id UUID,
  action TEXT NOT NULL,          -- 'login', 'proposal.create', 'member.invite', etc.
  resource_type TEXT,            -- 'proposal', 'contract', 'organization', etc.
  resource_id UUID,
  metadata JSONB DEFAULT '{}',  -- IP, user agent, old/new values
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for querying by org and time
CREATE INDEX idx_audit_logs_org_time ON audit_logs(org_id, created_at DESC);

-- Retention: auto-delete after 90 days (or keep longer for compliance)
-- Run via Supabase cron or pg_cron
SELECT cron.schedule(
  'cleanup-audit-logs',
  '0 3 * * *',  -- 3 AM daily
  $$DELETE FROM audit_logs WHERE created_at < now() - interval '90 days'$$
);
```

### 7.5 Security Headers

Already configured in `vercel.json` (section 4.1). Additional headers for the HTML pages:

```json
{
  "source": "/((?!api|_next|favicon).*)",
  "headers": [
    { "key": "X-Content-Type-Options", "value": "nosniff" },
    { "key": "X-Frame-Options", "value": "DENY" },
    { "key": "X-XSS-Protection", "value": "0" },
    { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
    { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" },
    {
      "key": "Content-Security-Policy",
      "value": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://us.i.posthog.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://gqqzaphchpedaczatonq.supabase.co; connect-src 'self' https://gqqzaphchpedaczatonq.supabase.co https://api.stripe.com https://us.i.posthog.com; frame-src https://js.stripe.com; font-src 'self' data:;"
    }
  ]
}
```

### 7.6 Supabase RLS for Multi-Tenancy

All tenant-scoped tables must enforce org-level isolation:

```sql
-- After migrating to Supabase Auth (recommended for SaaS):
CREATE POLICY "Users can only access their org data"
  ON proposals FOR ALL
  USING (
    org_id IN (
      SELECT org_id FROM org_members WHERE user_id = auth.uid()
    )
  );

-- Until then, with custom JWT auth, enforce org_id in application code
-- and use service role key for all DB operations (current pattern)
```

---

## 8. Disaster Recovery

### 8.1 Backup Strategy

| Component | Method | Frequency | Retention |
|---|---|---|---|
| Database (Supabase) | PITR (Pro plan) | Continuous WAL | 7 days |
| Database (manual) | `pg_dump` via CLI | Weekly | 30 days |
| Code | Git (GitHub) | Every commit | Indefinite |
| Vercel Config | vercel.json in Git | Every commit | Indefinite |
| Environment Vars | Documented in 1Password/Vault | On change | Indefinite |
| Stripe Data | Stripe retains | Continuous | Per Stripe policy |

**Manual backup script:**

```bash
#!/bin/bash
# scripts/backup-db.sh
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="$HOME/backups/boots-proposals"
mkdir -p "$BACKUP_DIR"

# Dump via Supabase CLI
npx supabase db dump \
  --project-ref gqqzaphchpedaczatonq \
  -f "$BACKUP_DIR/backup_$DATE.sql"

# Compress
gzip "$BACKUP_DIR/backup_$DATE.sql"

# Cleanup backups older than 30 days
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +30 -delete

echo "Backup completed: backup_$DATE.sql.gz"
```

### 8.2 Recovery Time/Point Objectives

| Scenario | RTO (Recovery Time) | RPO (Recovery Point) |
|---|---|---|
| Vercel deployment failure | 5 min (rollback) | 0 (previous deploy) |
| Database corruption | 30 min (PITR restore) | ~1 min (WAL replay) |
| Complete Supabase outage | 2-4 hours (restore from backup) | 24 hours (daily dump) |
| Stripe webhook failure | Self-healing (Stripe retries for 3 days) | 0 |
| DNS/domain issue | 1-4 hours (DNS propagation) | 0 |
| Full region outage (us-east-1) | 4-8 hours (new Supabase project + restore) | 24 hours |

### 8.3 Recovery Procedures

**Procedure 1: Rollback a bad deploy**

```bash
# 1. List recent deployments
vercel ls --token=$VERCEL_TOKEN

# 2. Promote the last known good deployment
vercel promote <good-deployment-url> --token=$VERCEL_TOKEN --scope=team_Qvo8L4LGqXe5Aib0ylVqeLuJ

# 3. Verify
curl -s https://bootsproposals.com/api/health
```

**Procedure 2: Restore database from PITR**

```bash
# Via Supabase Dashboard:
# 1. Go to Project Settings > Database > Backups
# 2. Select "Point in Time Recovery"
# 3. Choose timestamp before the incident
# 4. Confirm restore

# This replaces the current database with the restored version.
# Vercel functions will reconnect automatically.
```

**Procedure 3: Restore from manual backup**

```bash
# 1. Create a new Supabase project (or reset existing)
npx supabase db reset --linked

# 2. Restore from backup
gunzip -c ~/backups/boots-proposals/backup_YYYYMMDD.sql.gz | \
  psql "postgresql://postgres.[ref]:[password]@aws-0-us-east-1.pooler.supabase.com:5432/postgres"

# 3. Verify data integrity
npx supabase db lint
```

### 8.4 Incident Response Playbook

**Severity Levels:**

| Level | Description | Response Time | Examples |
|---|---|---|---|
| P1 - Critical | Service completely down | 15 min | Site unreachable, DB down, data breach |
| P2 - Major | Core feature broken | 1 hour | Payments failing, proposals not saving |
| P3 - Minor | Non-core issue | 4 hours | Analytics broken, emails delayed |
| P4 - Low | Cosmetic/minor | Next business day | Styling issues, minor UI bugs |

**P1 Incident Steps:**

1. **Detect**: BetterUptime alert fires, Sentry spike, or user report
2. **Acknowledge**: Respond to alert within 15 minutes
3. **Diagnose**: Check Vercel deployment status, Supabase health, Sentry errors
4. **Mitigate**: Rollback deploy, restore DB, or fail over as needed
5. **Communicate**: Update status page (if exists), email affected users
6. **Resolve**: Fix root cause, deploy fix, verify
7. **Post-mortem**: Document within 48 hours: timeline, root cause, prevention

---

## 9. Implementation Sequence

### Phase 1: Foundation (Week 1-2)

```
1. Set up Supabase CLI and migration workflow
2. Create GitHub Actions for PR pipeline (lint, typecheck, build)
3. Set up Vercel environment variables properly (scoped per env)
4. Add health check endpoint
5. Configure vercel.json with regions, headers, function config
```

### Phase 2: CI/CD (Week 2-3)

```
1. Add production deploy workflow (GitHub Actions)
2. Configure database migration in CI
3. Set up Vercel preview deployments for PRs
4. Add smoke tests to deploy pipeline
5. Test rollback procedure
```

### Phase 3: Monitoring (Week 3-4)

```
1. Integrate Sentry for error tracking
2. Set up BetterUptime monitoring
3. Add PostHog analytics
4. Create audit logging table and triggers
5. Document backup and recovery procedures
```

### Phase 4: Billing & Scale (Week 4-6)

```
1. Integrate Stripe products, prices, webhooks
2. Set up Resend for transactional email
3. Implement rate limiting
4. Add security headers and CSP
5. Upgrade to Vercel Pro and Supabase Pro
```

---

## Appendix A: GitHub Secrets Setup

```bash
# Run these once to configure GitHub secrets for CI/CD
gh secret set VERCEL_TOKEN --body="<your-vercel-token>"
gh secret set VERCEL_ORG_ID --body="team_Qvo8L4LGqXe5Aib0ylVqeLuJ"
gh secret set VERCEL_PROJECT_ID --body="prj_EcRMu3tFr6LrP6mJES3eEluFkCLG"
gh secret set SUPABASE_ACCESS_TOKEN --body="<your-supabase-pat>"
gh secret set SUPABASE_PROJECT_REF --body="gqqzaphchpedaczatonq"
gh secret set SENTRY_AUTH_TOKEN --body="<sentry-auth-token>"
gh secret set SENTRY_ORG --body="<sentry-org-slug>"
gh secret set SENTRY_PROJECT --body="boots-proposals"
```

## Appendix B: Useful Commands Reference

```bash
# Vercel
vercel ls                         # List deployments
vercel env ls                     # List environment variables
vercel promote <url>              # Rollback to a specific deployment
vercel logs <url>                 # View function logs

# Supabase
npx supabase db diff -f name      # Generate migration from schema diff
npx supabase migration new name   # Create blank migration
npx supabase db push              # Push migrations to remote
npx supabase db reset             # Reset local DB + rerun migrations
npx supabase db dump -f file.sql  # Dump remote DB
npx supabase functions deploy fn  # Deploy edge function
npx supabase branches create name # Create branch DB

# Stripe
stripe listen --forward-to localhost:3000/api/webhooks/stripe
stripe trigger checkout.session.completed
stripe products list
stripe subscriptions list

# GitHub Actions
gh run list                       # List recent workflow runs
gh run view <id>                  # View a specific run
gh run rerun <id>                 # Re-run a failed workflow
```
