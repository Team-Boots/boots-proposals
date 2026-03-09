# Stripe Integration Design — Phase 6

**Date:** 2026-02-16
**Status:** Approved
**Full PRD:** `PHASE6_PRD.md` (project root)

## Problem

The billing infrastructure (Stripe checkout, webhooks, portal, usage tracking, tier limits) was built during Phases 3-5 but never connected to a real Stripe account. Result: the upgrade path is completely broken and free users have no limits.

## Key Gaps Identified

1. Pricing page CTAs link to `/signup?plan=X` — middleware redirects logged-in users to `/proposals`
2. No Stripe products/prices created, no env vars set
3. `checkLimit()` is dead code — called by zero routes
4. `/privacy` and `/terms` blocked by middleware (BUG-013)
5. Track PATCH never 404s (BUG-012)
6. 1 failing integration test

## Approach: 3 Sub-Phases

- **6A:** Stripe setup + fix checkout flow (10 tests)
- **6B:** Wire limit enforcement + upgrade prompts (12 tests)
- **6C:** Bug fixes + E2E verification (8 tests)

## Key Design Decisions

- **Test mode first, production later** — validate with fake cards before real money
- **Inline upgrade nudges, not modal walls** — friendly, not punitive
- **Query-time usage counts** — no separate counter table (sufficient at current scale)
- **Stripe Checkout + Customer Portal** — minimizes custom billing UI
- **Pricing page becomes dual-mode** — client component detecting auth state
