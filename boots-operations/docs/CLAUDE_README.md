# Deployment Guide

## # Boots Proposal System — Enterprise Deployment Guide

**Version:** 1.0  
**Last Updated:** February 2026  
**Audience:** Engineers, DevOps, and launch stakeholders

---

## Table of Contents

1. [Product Summary](#1-product-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [Pre-Pilot Configuration Checklist](#3-pre-pilot-configuration-checklist)
4. [Go-Live Checklist (Order of Operations)](#4-go-live-checklist-order-of-operations)
5. [Deployment Best Practices](#5-deployment-best-practices)
6. [When You Make a Change, Remember To…](#6-when-you-make-a-change-remember-to)
7. [CI/CD Pipeline Reference](#7-cicd-pipeline-reference)
8. [Post-Launch Verification](#8-post-launch-verification)

---

## 1. Product Summary

### What It Is

**Boots Proposal System** is an AI-powered SaaS platform that generates professional proposals, contracts, and reports. Users create and manage documents, leverage an AI “brain” to draft content from their org’s knowledge, and publish or share finished documents.

### What It Does

| Feature | Description |
|--------|-------------|
| **Proposals** | AI-drafted proposals with client context, org voice, and services |
| **Contracts** | AI-generated contracts from templates |
| **Reports** | Report generation with configurable structure |
| **Magic Onboarding** | Website scraping to auto-populate company profile (tone, services, differentiators) |
| **Generate with Brain** | Multi-stage AI pipeline: Context → Strategist → Writer → Reviewer → Commit |
| **Client Intelligence** | Per-client notes and preferences for personalized output |
| **Invite Gating** | Pilot launch: signup restricted to invite codes (configurable for public launch) |
| **Billing** | Stripe subscriptions (Starter, Professional, Enterprise) |

### Tech Stack

| Component | Technology | Host |
|-----------|------------|------|
| Frontend / API | Next.js 16, React 19, TailwindCSS v4 | Vercel |
| Auth / DB / Storage | Supabase (Postgres, RLS, Storage) | Supabase |
| AI Worker (Brain) | Python, FastAPI, LangGraph, Claude | Fly.io (`boots-brain`) |
| AI Worker (Jobs) | Node.js (proposals, contracts, extract-text) | Fly.io (`boots-proposal-worker`) |
| Billing | Stripe | Stripe |
| Monitoring | Sentry | Sentry |

---

## 2. Architecture Overview

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Browser   │────▶│   Vercel    │────▶│  Supabase   │
│   (User)    │     │  Next.js    │     │  Auth, DB   │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
          ┌────────────────┼────────────────┐
          │                │                │
          ▼                ▼                ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│boots-brain  │     │boots-worker │     │   Stripe    │
│(Fly.io)     │     │(Fly.io)     │     │  Webhooks   │
│Brain gen    │     │Jobs, extract│     └─────────────┘
│Magic onboard│     │Contracts    │
└─────────────┘     └─────────────┘
```

**Data flows:**

- **Vercel → Supabase:** Auth, CRUD, Realtime subscriptions
- **Vercel → boots-brain:** HTTP `POST /onboard_company` (Magic Onboarding)
- **Vercel → Stripe:** Checkout and Customer Portal
- **boots-brain → Supabase:** Claim proposals, update agent_runs, write results
- **boots-proposal-worker → Supabase:** Claim jobs, update results
- **Stripe → Vercel:** Webhooks (`/api/webhooks/stripe`)

---

## 3. Pre-Pilot Configuration Checklist

Complete these **before** launching to pilot users.

### 3.1 GitHub Repository Secrets

| Secret | Used By | Where to Get |
|--------|---------|--------------|
| `SUPABASE_ACCESS_TOKEN` | deploy.yml | [Supabase Dashboard → Account → Access Tokens](https://supabase.com/dashboard/account/tokens) |
| `SUPABASE_DB_PASSWORD` | deploy.yml | Supabase project settings → Database password |
| `SUPABASE_PROJECT_ID` | deploy.yml | Supabase project URL (e.g. `abcdefgh` from `https://abcdefgh.supabase.co`) |
| `FLY_API_TOKEN` | deploy.yml | [Fly.io → Account → Access Tokens](https://fly.io/user/personal_access_tokens) |

**How to add:** Repo → Settings → Secrets and variables → Actions → New repository secret.

---

### 3.2 Supabase Configuration

| Setting | Location | Value |
|---------|----------|-------|
| **Site URL** | Auth → URL Configuration | `https://boots-proposals.vercel.app` |
| **Redirect URLs** | Auth → URL Configuration | `https://boots-proposals.vercel.app/auth/callback` |
| **Google OAuth** | Auth → Providers → Google | Enable; add Client ID & Secret from Google Cloud |
| **Email templates** | Auth → Email Templates | Customize if desired |

**Google OAuth setup (Supabase):**

1. Auth → Providers → Google → Enable
2. Use Client ID and Client Secret from Google Cloud Console
3. Ensure the Supabase callback URL is in Google Cloud authorized redirect URIs

---

### 3.3 Google Cloud Console (OAuth)

| Setting | Location | Value |
|---------|----------|-------|
| **Authorized JavaScript origins** | APIs & Services → Credentials → OAuth client | `https://boots-proposals.vercel.app`, `http://localhost:3000` |
| **Authorized redirect URIs** | Same | `https://<project-ref>.supabase.co/auth/v1/callback` (from Supabase Auth → Providers → Google) |
| **OAuth consent screen** | APIs & Services → OAuth consent screen | Configure branding and scopes |

---

### 3.4 Vercel Environment Variables

| Variable | Required | Notes |
|----------|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (server only) |
| `NEXT_PUBLIC_APP_URL` | Yes | `https://boots-proposals.vercel.app` |
| `ANTHROPIC_API_KEY` | Yes | Claude API key |
| `STRIPE_SECRET_KEY` | Yes | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Yes | Stripe webhook signing secret |
| `STRIPE_STARTER_PRICE_ID` | Yes | Stripe price ID for Starter plan |
| `STRIPE_PRO_PRICE_ID` | Yes | Stripe price ID for Professional plan |
| `BOOTS_BRAIN_URL` | Yes | `https://boots-brain.fly.dev` |
| `BRAIN_API_SECRET` | Yes | Shared secret for Vercel ↔ boots-brain |
| `NEXT_PUBLIC_REQUIRE_INVITE_CODE` | No | Omit or `true` for pilot; `false` for public launch |
| `SENTRY_DSN` | No | Sentry project DSN (optional) |

---

### 3.5 Fly.io — boots-brain

| Type | Name | Notes |
|------|------|-------|
| **Secrets** | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `BRAIN_API_SECRET` | Use `sync-secrets.sh` or `fly secrets set` |
| **Config** | `TZ` | `America/Chicago` (in fly.toml) |

**Verify:** `fly status -a boots-brain` and `curl https://boots-brain.fly.dev/health`

---

### 3.6 Fly.io — boots-proposal-worker

| Type | Name | Notes |
|------|------|-------|
| **Secrets** | Same as boots-brain (Supabase, Anthropic, Stripe, etc.) | Use `sync-secrets.sh` |

**Verify:** `fly status -a boots-proposal-worker` and health endpoint

---

### 3.7 Stripe

| Setting | Value |
|---------|-------|
| **Webhook endpoint** | `https://boots-proposals.vercel.app/api/webhooks/stripe` |
| **Events** | `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted` |
| **Mode** | Test for pilot; switch to Live when ready |

---

### 3.8 Invite Codes (Pilot)

Ensure pilot codes exist in Supabase:

```sql
SELECT code, notes, used_at FROM invite_codes WHERE used_at IS NULL ORDER BY code;
```

Add more codes:

```sql
INSERT INTO invite_codes (code, notes) VALUES
  ('BOOTS-PILOT-011', 'Pilot user 11'),
  ('BOOTS-PILOT-012', 'Pilot user 12');
```

---

## 4. Go-Live Checklist (Order of Operations)

Execute in this order to avoid broken dependencies.

### Phase 1: Infrastructure

- [ ] **1.1** Apply all pending Supabase migrations (MCP or `supabase db push`)
- [ ] **1.2** Verify Supabase redirect URLs and Google OAuth provider
- [ ] **1.3** Confirm Stripe webhook is configured and receiving events

### Phase 2: Secrets & Environment

- [ ] **2.1** Add all required GitHub repo secrets (see 3.1)
- [ ] **2.2** Add all Vercel env vars (see 3.4)
- [ ] **2.3** Run `./scripts/sync-secrets.sh` to sync Vercel → Fly.io
- [ ] **2.4** Confirm both Fly apps have `BRAIN_API_SECRET` set

### Phase 3: Deploy

- [ ] **3.1** Push to `main` — CI runs sync-types, and deploys boots-brain / boots-proposal-worker when their paths change
- [ ] **3.2** Confirm Vercel deployment (GitHub integration)
- [ ] **3.3** Confirm boots-brain and boots-proposal-worker are healthy on Fly.io

### Phase 4: Verification

- [ ] **4.1** Test email signup with invite code
- [ ] **4.2** Test Google sign-in
- [ ] **4.3** Test Magic Onboarding (website URL → brain populated)
- [ ] **4.4** Test “Generate with Brain” proposal flow
- [ ] **4.5** Test Stripe checkout (test mode)
- [ ] **4.6** Confirm `/privacy` and `/terms` load without auth

---

## 5. Deployment Best Practices

1. **Migrations first** — Always apply migrations before deploying code that depends on new schema.
2. **Type sync** — CI syncs types from Supabase; avoid manual edits to `lib/database.types.ts`.
3. **No Dashboard schema edits** — All schema changes go through `supabase/migrations/`.
4. **Secrets parity** — Keep Vercel and Fly.io secrets in sync; use `sync-secrets.sh` after Vercel changes.
5. **Branch protection** — Require PR approval and passing CI before merging to `main`.
6. **Test locally** — Run `npm test`, `npm run build`, and `npx supabase db reset` before pushing.
7. **Monitor Sentry** — After deploy, check for new errors.

---

## 6. When You Make a Change, Remember To…

| Change | Action |
|--------|--------|
| **New DB column/table** | Add migration in `supabase/migrations/`, apply via MCP or `supabase db push` before deploy |
| **New env var in app** | Add to Vercel; add to `sync-secrets.sh` if Fly.io needs it |
| **New API route** | No extra step; Vercel deploys on push |
| **Change to `boots-brain/`** | Push to main; CI deploys boots-brain when `boots-brain/**` changes |
| **Change to `worker/`** | Push to main; CI deploys boots-proposal-worker when `worker/**` changes |
| **Stripe price/plan change** | Update `STRIPE_STARTER_PRICE_ID` / `STRIPE_PRO_PRICE_ID` in Vercel |
| **New Stripe webhook event** | Add handler in `/api/webhooks/stripe` and configure in Stripe Dashboard |
| **Go public (no invite)** | Set `NEXT_PUBLIC_REQUIRE_INVITE_CODE=false` in Vercel |
| **Rotate API keys** | Update in Vercel, then run `./scripts/sync-secrets.sh` |
| **Supabase project change** | Update `SUPABASE_PROJECT_ID`, URLs, and keys everywhere |

---

## 7. CI/CD Pipeline Reference

### PR Pipeline (`.github/workflows/pr.yml`)

- **Trigger:** Pull request into `main`
- **Steps:** `npm ci` → `npm run build` → `npm test -- --run`
- **Purpose:** Block merge if build or tests fail

### Deploy Pipeline (`.github/workflows/deploy.yml`)

- **Trigger:** Push to `main` when these paths change:
  - `supabase/migrations/**`
  - `boots-brain/**`
  - `worker/**`
  - `app/**`, `components/**`, `lib/**`
  - `middleware.ts`, `next.config.ts`, `package.json`, `package-lock.json`

- **Jobs:**
  1. **sync-types** — Generate TypeScript types from Supabase and commit if changed
  2. **check-changes** — Detect if boots-brain or worker changed
  3. **deploy-brain** — Deploy `boots-brain` to Fly.io (only when `boots-brain/**` changed)
  4. **deploy-worker** — Deploy `boots-proposal-worker` to Fly.io (only when `worker/**` changed)

- **Vercel:** Deploys automatically via GitHub integration on every push to `main`.

### Pipeline Flow

```
Push to main
    │
    ├─ sync-types ──────────────────────────────────────► (types committed if changed)
    │
    └─ check-changes
           │
           ├─ brain changed? ──► deploy-brain
           │
           └─ worker changed? ──► deploy-worker
```

---

## 8. Post-Launch Verification

After each deploy, run:

| Check | Command / Action |
|-------|------------------|
| Vercel deploy | Vercel dashboard → Deployments |
| boots-brain health | `curl https://boots-brain.fly.dev/health` |
| boots-proposal-worker health | `fly status -a boots-proposal-worker` |
| Sentry | Check for new issues |
| Stripe webhooks | Dashboard → Developers → Webhooks → Logs |

---

## Related Documents

- [Invite Code Gating Summary](../go-live-prep/021826-complete-priority-0-invite-code-gating-summary.md)
- [Invite Gating Public Launch](../go-live-prep/INVITE_GATING_PUBLIC_LAUNCH.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [CLAUDE.md](../CLAUDE.md)

### Session: Generate with Boots Redesign + Bug Fixes — COMPLETE, READY TO DEPLOY

All changes are made locally. Next step: run final tests, then deploy.

---

## What Was Completed This Session

### Bug Fixes (Python — boots-brain)
- **BUG: Silent data loss** — `writer.py` field names didn't match TypeScript types. Fixed 6 sections:
  - `executive_summary.cards`: `{"title","value","description"}` → `{"icon","title","text"}`
  - `features.items`: `{"title","description","icon"}` → `{"title","text"}`
  - `architecture.rows`: flat `{layer,technology,rationale}` → `{"boxes":[{label,sub,type}]}`
  - `timeline`: `{deliverables,milestone}` → `{title,details,completed}`
  - `pricing.rows`: `{item,description}` → `{phase,includes}`
  - `about_section.stats`: `{label,value}` → `{number,label}`
- **BUG: APITimeoutError** — Strategist timeout 60→120s, Writer timeout 90→120s
- **21/21 Python tests pass** (new regression guard for field names added)

### New Features (Next.js)
- `app/generate/page.tsx` — Full-screen "Generate with Boots" page (replaces modal)
- `components/AgentConversationFeed.tsx` — Live agent conversation display from `internal_log`
- Updated `AgentProgressDisplay` — renamed Brain→Boots, added AgentConversationFeed
- Updated `proposals/page.tsx` — "Generate with Boots" button navigates to `/generate`
- Deleted `BrainGenerateModal.tsx` + its test file
- Added brain fields to `lib/types.ts` (`brain_status`, `generated_by_brain`, etc.)

### Tests
- `__tests__/pages/generate.test.tsx` — Created
- `__tests__/components/AgentConversationFeed.test.tsx` — Created
- `__tests__/pages/proposals-brain.test.tsx` — Updated (navigation not modal)
- `boots-brain/tests/test_agents.py` — Added `test_writer_prompt_uses_correct_field_names`

---

## Deployment Plan (Do This Now)

### Step 1: Verify tests
```bash
# Python
cd boots-brain && /Users/agentboots/Library/Python/3.9/bin/pytest tests/ -v
# JS
npm test
```

### Step 2: Deploy boots-brain to Fly.io
```bash
cd boots-brain && fly deploy
```

### Step 3: Push frontend to Vercel (auto-deploys)
```bash
git add -A
git commit -m "feat: Generate with Boots page + writer field fixes + timeout safety"
git push origin main
```

### Step 4: Smoke test production
- Navigate to `https://boots-proposals.vercel.app/generate`
- Select client, enter context, click Generate
- Verify agent feed shows live progress
- Verify redirect to editor with populated content (not empty sections)
- Check Fly.io logs: `fly logs -a boots-brain` — no APITimeoutError

---

## Open Items / Known Issues

- **2 deferred pricing tests** — `__tests__/pages/pricing.test.tsx` and `__tests__/components/PricingPage.test.tsx` — Pro tier "Launching March 1st" (disabled). Tests expect "Upgrade Now". Deferred intentionally.
- **Diagnostic logging still in code** — `lib/auth-helpers.ts` console.warn, middleware source field, ProposalEditor cookie toast. Remove before final go-live.
- **Stripe live mode** — Current products are TEST mode. Go-live requires creating live products.

---

## Key File Paths (This Session)

- `app/generate/page.tsx` — New full-screen generate experience
- `components/AgentConversationFeed.tsx` — Live agent output cards
- `components/AgentProgressDisplay.tsx` — Stage stepper + feed (updated)
- `boots-brain/agents/writer.py` — Fixed field names + 120s timeout
- `boots-brain/agents/strategist.py` — 120s timeout
- `docs/architecture.md` — Session summary appended

---

## Process Rules (Always Follow)
- No commit/push unless all tests pass + BUG_TRACKER reviewed + user signoff
- Test-first: failing test before fix, tests before feature is "done"
- `npm test` (app root) + Python pytest before any commit
