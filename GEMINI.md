# Boots Proposal System - Project Analysis & Go-Live Plan

## Project Overview
**Name:** Boots Proposal System (`boots-proposals-app`)
**Purpose:** AI-powered SaaS for generating professional proposals, contracts, and reports.
**Stack:** Next.js 16 (App Router), React 19, Supabase, TailwindCSS v4, Sentry, Anthropic (Claude), Stripe.
**Architecture:**
- **Frontend/API:** Next.js deployed on Vercel.
- **Backend/DB:** Supabase (Auth, Database, Storage).
- **Worker:** Separate Node.js service for long-running AI tasks on Fly.io.

## Crucial Constraints (Enforced)
1.  **Never** use `supabase.auth.admin` in client-side code. Use it only in Server Actions or API routes.
2.  **Schema Changes:** All DB changes MUST happen in `/supabase/migrations`. Manual Dashboard SQL changes are forbidden.
3.  **RLS:** Every new table MUST have a `check_rls` comment in the migration to ensure Row Level Security is enabled.
4.  **Stripe:** Always use `stripe-signature` verification in the `/api/webhooks` route.

## Execution Flow
- Before coding, use `ls -R` to verify file paths.
- After coding, run `npm run lint` and `supabase db lint`.

## Progress Roadmap

### 1. [COMPLETED] The "Env Var Bridge"
- Created `scripts/sync-secrets.sh` to automate secret synchronization between Vercel and Fly.io.
- **Usage:** Run `./scripts/sync-secrets.sh` to keep the Worker and Frontend in perfect sync.

### 2. [IN PROGRESS] The "Ghost Schema" Fix
- Planning a GitHub Action to enforce: Migration Push -> Worker Deploy -> Frontend Deploy.

### 3. [TODO] Crucial Constraints Enforcer
- Implement ESLint rules or Git Hooks to prevent `auth.admin` from leaking into client files.

## The Good, The Bad, and The Ugly

### The Good (Strengths)
- **Modern Architecture:** Next.js 16 + React 19.
- **Testing Culture:** Vitest + Playwright setup.
- **AI Persona:** Clean extracted JSON pattern in `boots-system-prompt.ts`.

### The Bad (Risks & Complexity)
- **Deployment Complexity:** Dual services (Vercel + Fly.io).
- **Middleware Fragility:** Manual cookie checking for Supabase auth.

### The Ugly (Technical Debt)
- *None observed yet.*

---
*Updated by Gemini CLI - Feb 17, 2026*
