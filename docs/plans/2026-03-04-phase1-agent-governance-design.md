# Phase 1: Agent Governance and Project Stabilization

**Date**: 2026-03-04
**Status**: Implementing
**Author**: Damara + Claude

## Problem

Agents modified protected files (CLAUDE.md, instruction files), added build bypass flags,
and had overly broad permissions. No pre-commit safety nets existed. Local and remote git
states diverged from an unauthorized file reorganization. No dev/staging environment separation.

## What We Did (Phase 1)

### 1. Project CLAUDE.md (Root Governance Document)
- Created `CLAUDE.md` at project root — all agents must follow these rules
- Protected files list: agents cannot modify config, workflow, or governance files without human approval
- Forbidden patterns: no build bypasses, no hardcoded secrets, no direct pushes to main
- PR-only workflow enforced

### 2. Agent Permissions Tightened
- Removed `git push` from auto-allow in `.claude/settings.local.json`
- Added explicit deny rules for destructive git commands
- Added test/build/lint commands to allow list
- Agents can still run tests and lint but cannot push or force-push

### 3. Pre-commit Hooks (Husky + lint-staged)
- Pre-commit hook blocks: `ignoreBuildErrors`, hardcoded secrets patterns, `.env` file commits
- Pre-push hook blocks: direct pushes to main (must use PR workflow)
- lint-staged runs ESLint on staged `.ts/.tsx` files

### 4. Security Reviewer Agent
- New agent in `.claude/agents/security-reviewer.md`
- OWASP top 10 audit checklist
- Must be invoked before merging PRs that touch auth, billing, API, or database code
- Structured report format with severity levels

### 5. CI/CD Path Fix
- Added `middleware.ts`, `next.config.ts`, and `worker/**` to deploy.yml trigger paths

### 6. Git State Restored
- Reset local main to match remote main (`d4a68a27`)
- Discarded unauthorized file reorganization (`app/` -> `backend/`) commit
- Production state preserved

## What's Next

### Phase 2: Dev Environment Setup
- Supabase branching or local Supabase for dev database
- Environment separation (.env.development, .env.staging, .env.production)
- Cloudflare bypass for staging/preview URLs
- Stripe test mode for billing flow testing

### Phase 3: Testing Unblock
- Phone auth testing with Supabase test phone numbers
- Billing upgrade flow testing in Stripe test mode
- API path audit for routes needing public access
- Cookie/caching issue diagnosis

### Phase 4: Security Hardening
- Full OWASP audit using Security Reviewer agent
- API route auth review
- Secret rotation
- Docker setup for consistent dev environments across machines
