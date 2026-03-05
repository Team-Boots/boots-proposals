# Phase 2: Dev Environment Setup

**Date**: 2026-03-04
**Status**: Approved
**Author**: Damara + Claude

## Problem

Everything runs against production. Integration tests hit the live Supabase database. Stripe is
in live mode everywhere. No `.env.example` exists to document required variables. Cloudflare
blocks automated testing at the custom domain. Secret sync is manual and incomplete.

## Design

### 1. Supabase Dev Branch

Create a Supabase branch called `develop` via MCP tool.

- Cloud-hosted PostgreSQL with all 26 migrations applied
- Own URL, anon key, and service role key
- Isolated data — safe for test users, integration tests, seed data
- Disposable — can reset anytime without touching production

**Code change**: Add branch Supabase hostname to `next.config.ts` `images.remotePatterns`.

**Note**: Migration files have numbering conflicts (duplicate 010, 011, 012, 020 prefixes).
Supabase applies them in filesystem order, but these should be cleaned up in a future phase.

### 2. Environment Variable Separation

Create `.env.example` at project root documenting every variable the Next.js app needs.

Vercel env var scopes (configured in Vercel dashboard):

| Scope | Supabase | Stripe | APP_URL |
|-------|----------|--------|---------|
| Production | Live project | `sk_live_*` keys, live price IDs | `https://portal.bootsagentai.com` |
| Preview | Dev branch | `sk_test_*` keys, test price IDs | Vercel preview URL |
| Development | Dev branch | `sk_test_*` keys, test price IDs | `http://localhost:3000` |

No code changes — the app reads everything from `process.env`. Separation is entirely
in Vercel's env var scoping.

### 3. Stripe Test Mode

- Create test-mode products and prices in Stripe dashboard (mirror live Starter and Pro)
- Set Preview-scoped env vars: `STRIPE_SECRET_KEY`, `STRIPE_STARTER_PRICE_ID`,
  `STRIPE_PRO_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`
- Add Stripe test webhook endpoint pointing at a Vercel preview URL

No code changes — test vs live mode is determined by which key is set.

### 4. Automated Testing Configuration

- All automated tests (Playwright, integration) hit Vercel preview URLs — bypasses Cloudflare
- Integration tests in `vitest.config.ts` load `.env.local` pointing at dev branch Supabase
- `sync-secrets.sh` updated to support `--dev` vs `--prod` flag

## What's NOT in Scope

- Docker/local Supabase (deferred — Damara learning Docker next project)
- Staging subdomain with relaxed Cloudflare rules (unnecessary — bypass pattern sufficient)
- Per-branch Supabase instances (overkill for team size)
- Migration numbering cleanup (noted for future phase)

## Success Criteria

1. `npm test` and integration tests run against dev branch Supabase (not production)
2. Vercel preview deployments use Stripe test mode
3. `.env.example` exists with all required variables documented
4. New developer (or new machine) can get running by copying `.env.example` and filling in values
