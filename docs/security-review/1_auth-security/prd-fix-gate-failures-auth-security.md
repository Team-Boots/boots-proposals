# Fix Gate Failures: Auth-Security Branch Test Alignment

## Status: COMPLETE

**Branch:** `fix/test-failures-auth-batch`
**Merged from:** `main` (after `fix/middleware-auth-hardening` PR #53 merged)
**Baseline:** 566 passing, 42 failing, 5 skipped (87 files total)
**Result:** 608 passing, 0 failing, 5 skipped — full gate green

---

## Root Cause Analysis (Corrected)

The original PRD attributed all 42 failures to the middleware auth hardening PR (#53). **This was incorrect.** Investigation revealed 0 of the 42 failures were caused by the middleware change. All failures were pre-existing test bugs exposed by other recent changes.

There are **3 distinct root causes** (not 5 patterns as originally documented):

### Root Cause 1: Hardcoded admin org ID placeholder (32 failures)

**Affected files (5):**
- `__tests__/unit/api/admin-ai-usage.test.ts` — 5 failures
- `__tests__/unit/api/admin-pilot.test.ts` — 14 failures
- `__tests__/unit/components/PortalHeader.test.tsx` — 3 failures
- `__tests__/unit/pages/admin-ai-usage.test.tsx` — 1 failure
- `__tests__/unit/pages/admin-pilot.test.tsx` — 9 failures

**What happened:** All 5 test files hardcoded `ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001'` as a placeholder. PRs #51 and #52 set the real admin org ID to `PLATFORM_ADMIN_ORG_ID = 'd8a57b6b-4fcf-45aa-9862-7605e6785074'` in `lib/constants.ts`. The production code compares against the real constant, so every admin-gated test returned 403 or "Redirecting..." because the mock org ID never matched.

**What the original PRD got wrong:** Claimed admin routes "now use `getValidatedUser` (JWT-based) instead of the old session cookie check." In reality, admin API routes still use `requireSession()` from `lib/auth-helpers` — unchanged by the middleware PR. The auth mock was fine; the org ID was wrong.

**Fix applied:** Replaced hardcoded placeholder with `import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants'` in all 5 test files.

---

### Root Cause 2: Supabase mock chains missing `.order()` (7 failures)

**Affected files (2):**
- `__tests__/unit/api/generate-proposal.test.ts` — 5 failures
- `__tests__/unit/api/chat.test.ts` — 2 failures

**What happened:** Production code added `.order('created_at', { ascending: true })` to Supabase queries on `org_brain` and `proposals` tables. The test mock `createChain()` helper didn't include `.order()` or `.limit()` methods, causing `TypeError: .order is not a function`.

**Not caused by middleware PR:** This was a separate production code change that added query sorting.

**Fix applied:** Added `.order()` and `.limit()` to the `createChain()` helper in both test files. For `chat.test.ts`, also replaced the manual mock with the shared `createChain()` pattern for consistency.

---

### Root Cause 3: Stale UI assertions (3 failures)

**Affected files (3):**
- `__tests__/unit/pages/pricing.test.tsx` — 1 failure
- `__tests__/unit/components/PricingPage.test.tsx` — 1 failure
- `__tests__/unit/pages/onboarding.test.tsx` — 1 failure

**What happened:**
- **Pricing:** Professional tier CTA changed from a disabled `<button>` with text `"Launching March 1st"` to an `<a>` tag with text `"Contact Sales"` linking to a mailto. Tests still asserted the old text and element type.
- **Onboarding:** The completion flow was refactored to call `PATCH /api/org` then `POST /api/brain/enrich` instead of the old `POST /api/settings/brain`. The test still asserted the old endpoint.

**Not caused by middleware PR:** These were UI/flow changes from other work.

**Fix applied:**
- Pricing tests: Updated assertions to expect `"Contact Sales"` on an `<a>` tag with `mailto:` href.
- Onboarding test: Updated assertion from `POST /api/settings/brain` to `POST /api/brain/enrich`.

---

## What the Original PRD Got Right

- Correctly identified all 10 affected test files
- Correct that only test files needed modification (no production code changes)
- Correct that no new packages were needed
- Pattern 2 diagnosis and fix were accurate
- Pattern 5 onboarding diagnosis was accurate
- The "work one pattern at a time, run tests after each" approach was correct

## What the Original PRD Got Wrong

| Original Claim | Reality |
|----------------|---------|
| "Middleware PR broke 42 tests" | 0 of 42 were caused by the middleware PR |
| "5 distinct failure patterns" | 3 root causes (admin org ID, mock chains, stale UI) |
| "Route handlers now use `getValidatedUser`" | Routes still use `requireSession()` — `getValidatedUser` only exists in `middleware.ts` |
| "Pattern 1 is an auth mock problem" | It was an org ID mismatch, not an auth function mismatch |
| "Patterns 3 and 5 are JWT-related" | Same org ID mismatch as Pattern 1 |
| "Branch: `fix/middleware-auth-hardening`" | That PR was already merged; work done on `fix/test-failures-auth-batch` |

---

## Files Modified

**Test files only (no production code changed):**
- `__tests__/unit/api/admin-ai-usage.test.ts` — import PLATFORM_ADMIN_ORG_ID
- `__tests__/unit/api/admin-pilot.test.ts` — import PLATFORM_ADMIN_ORG_ID
- `__tests__/unit/api/chat.test.ts` — add .order()/.limit() to mock chain
- `__tests__/unit/api/generate-proposal.test.ts` — add .order()/.limit() to mock chain
- `__tests__/unit/components/PortalHeader.test.tsx` — import PLATFORM_ADMIN_ORG_ID
- `__tests__/unit/components/PricingPage.test.tsx` — update CTA assertion
- `__tests__/unit/pages/admin-ai-usage.test.tsx` — import PLATFORM_ADMIN_ORG_ID
- `__tests__/unit/pages/admin-pilot.test.tsx` — import PLATFORM_ADMIN_ORG_ID
- `__tests__/unit/pages/onboarding.test.tsx` — update endpoint assertion
- `__tests__/unit/pages/pricing.test.tsx` — update CTA assertion

---

## Testing Checklist

- [x] `admin-ai-usage.test.ts` — 7 tests pass (5 were failing)
- [x] `admin-pilot.test.ts` — 18 tests pass (14 were failing)
- [x] `generate-proposal.test.ts` — 7 tests pass (5 were failing)
- [x] `chat.test.ts` — 6 tests pass (2 were failing)
- [x] `PortalHeader.test.tsx` — 11 tests pass (3 were failing)
- [x] `pricing.test.tsx` — 4 tests pass (1 was failing)
- [x] `PricingPage.test.tsx` — 8 tests pass (1 was failing)
- [x] `admin-ai-usage.test.tsx` (page) — 2 tests pass (1 was failing)
- [x] `onboarding.test.tsx` — 8 tests pass (1 was failing)
- [x] `admin-pilot.test.tsx` (page) — 10 tests pass (9 were failing)
- [x] Full gate passes: `npm run lint && npm run typecheck && npm test && npm run build`
- [x] No regressions: 608 tests passing (up from 566 baseline — the 42 fixed tests)

## Out of Scope

- Modifying any production/source code (only test files changed)
- Adding new test cases
- Fixing the stderr audit-log warnings (non-blocking, tests pass)
- Fixing the `act(...)` React warnings in pricing tests (cosmetic, tests pass)
- Any deployment or environment configuration

---

## Dependencies

**No new packages needed.** All changes were to test mock setup and assertions only.
