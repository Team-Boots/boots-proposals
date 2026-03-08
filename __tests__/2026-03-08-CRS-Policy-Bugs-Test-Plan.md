# Test Plan: CRS Policy Bugs & Onboarding Issues (2026-03-08)

## Context

Five production issues were reported on 2026-03-08. This test plan provides structured, executable test cases covering each bug's expected behavior for regression prevention.

**Bug Report:** `__tests__/2026-03-08-CRS-Policy-Bugs-Magic-onboarding-issues.md`

## Test Matrix

| Bug | Test Cases | Type | File |
|-----|-----------|------|------|
| 1. CSP missing domains | TC-E2E-CSP-01 to 03 | Playwright e2e | `e2e/smoke/08-csp-compliance.spec.ts` |
| 2. Brain runs 7+ min, no cancel | TC-CAN-01 to 05 | Vitest unit | `__tests__/unit/api/job-cancel.test.ts` |
| 3. Design regression | Covered by CSP tests | — | — |
| 4. Onboarding hangs | TC-ONB-01 to 07 | Vitest unit | `__tests__/unit/pages/onboarding.test.tsx` |
| 4. Onboarding hangs | TC-E2E-ONB-01 to 03 | Playwright e2e | `e2e/smoke/07-onboarding-flow.spec.ts` |
| 5. Source map failures | Known issue, low priority | — | — |

---

## Unit Tests

### Onboarding Page (`__tests__/unit/pages/onboarding.test.tsx`)

Tests the `app/onboarding/page.tsx` component state management.

| ID | Description | Setup | Action | Expected |
|----|------------|-------|--------|----------|
| TC-ONB-01 | New user sees onboarding form | Mock `getUser` returns user, org has `completed_onboarding=false`, no branding | Render `<OnboardingPage />` | `ready=true`, BootsChatPanel visible (no infinite spinner) |
| TC-ONB-02 | Existing user with completed_onboarding redirects | Mock org has `completed_onboarding=true` | Render `<OnboardingPage />` | `router.replace('/dashboard')` called |
| TC-ONB-03 | User with branding but no flag gets redirected + flag set | Mock org has `completed_onboarding=false` but `branding={companyName:'Acme'}` | Render `<OnboardingPage />` | PATCH `/api/org` called with `completed_onboarding:true`, then `router.replace('/dashboard')` |
| TC-ONB-04 | handleOnboardingComplete sets saving then navigates | Mock successful API responses | Call `handleOnboardingComplete(profile)` | `saving=true` during save, cookie set, `router.push('/dashboard')` called |
| TC-ONB-05 | handleOnboardingComplete failure resets saving | Mock PATCH `/api/org` throws | Call `handleOnboardingComplete(profile)` | `saving=false` after error |
| TC-ONB-06 | Skip button sets cookie + DB flag + navigates | Mock successful PATCH | Click "Skip for now" | PATCH `/api/org` with `completed_onboarding:true`, cookie set, `router.push('/dashboard')` |
| TC-ONB-07 | Pre-signup profile hydrates from localStorage | Set `boots_presignup_profile` in localStorage | Render `<OnboardingPage />` | `preSignupProfile` state populated, localStorage item removed |

### Job Cancel Endpoint (`__tests__/unit/api/job-cancel.test.ts`)

Tests `app/api/jobs/[id]/cancel/route.ts`.

| ID | Description | Setup | Action | Expected |
|----|------------|-------|--------|----------|
| TC-CAN-01 | Cancel a queued job | Mock job with `status='queued'` | `POST /api/jobs/:id/cancel` | 200, `{id, status:'cancelled'}` |
| TC-CAN-02 | Cancel a running job | Mock job with `status='running'` | `POST /api/jobs/:id/cancel` | 200, `{id, status:'cancelled'}` |
| TC-CAN-03 | Cancel a completed job | Mock job with `status='completed'` | `POST /api/jobs/:id/cancel` | 400, error message |
| TC-CAN-04 | Cancel without auth | Mock `requireSession` returns 401 | `POST /api/jobs/:id/cancel` | 401 |
| TC-CAN-05 | Cancel job from different org | Mock job query returns null (RLS) | `POST /api/jobs/:id/cancel` | 404 |

---

## E2E Tests

### Onboarding Flow (`e2e/smoke/07-onboarding-flow.spec.ts`)

Runs against deployed app. Uses the `unauth` project (no auth state) and `smoke` project (authenticated).

| ID | Description | Project | Action | Expected |
|----|------------|---------|--------|----------|
| TC-E2E-ONB-01 | Onboarding page loads without hanging | unauth | `goto('/onboarding')` | Page loads within 10s, either shows chat form OR redirects to login (no infinite spinner) |
| TC-E2E-ONB-02 | Skip button navigates to dashboard | smoke | `goto('/onboarding')`, click "Skip for now" | Redirected to `/dashboard` |
| TC-E2E-ONB-03 | Already-onboarded user redirected | smoke | `goto('/onboarding')` | Redirected to `/dashboard` (onboarding already completed by smoke test user) |

### CSP Compliance (`e2e/smoke/08-csp-compliance.spec.ts`)

Validates Content-Security-Policy headers include required domains.

| ID | Description | Project | Action | Expected |
|----|------------|---------|--------|----------|
| TC-E2E-CSP-01 | Landing page has no CSP violations | unauth | Load `/`, listen for CSP console errors | No `[Report Only]` violations for Stripe, fonts, Vercel |
| TC-E2E-CSP-02 | CSP response headers include required directives | unauth | Fetch `/` and inspect headers | `script-src` includes `js.stripe.com`; `font-src` includes `fonts.gstatic.com`; `style-src` includes `fonts.googleapis.com` |
| TC-E2E-CSP-03 | Dashboard loads without CSP errors for Stripe | smoke | Load `/dashboard`, listen for CSP violations | No CSP violations for `js.stripe.com` or `api.stripe.com` |

---

## How to Run

```bash
# Unit tests only
npm run test -- __tests__/unit/pages/onboarding.test.tsx
npm run test -- __tests__/unit/api/job-cancel.test.ts

# E2e tests (requires deployed app)
npx playwright test e2e/smoke/07-onboarding-flow.spec.ts
npx playwright test e2e/smoke/08-csp-compliance.spec.ts

# All tests
npm run test
npx playwright test
```

## Pass/Fail Criteria

- **All unit tests must pass** before merging any fix for bugs #2, #4
- **CSP e2e tests must pass** after restoring CSP domains (bug #1)
- **Onboarding e2e tests must pass** after fixing the onboarding hang (bug #4)
- Source map failures (bug #5) are tracked but not gating

## Key Source Files

| File | Relevance |
|------|-----------|
| `app/onboarding/page.tsx` | Onboarding hang — `setReady(true)` never reached |
| `next.config.ts:32-46` | CSP header configuration |
| `app/api/jobs/[id]/cancel/route.ts` | Cancel endpoint (exists, no UI) |
| `components/ProposalEditor.tsx` | Missing cancel button during generation |
| `worker/src/index.ts` | Worker timeout not enforced |
| `worker/src/config.ts:9` | `MAX_JOB_DURATION_MS = 120000` |
