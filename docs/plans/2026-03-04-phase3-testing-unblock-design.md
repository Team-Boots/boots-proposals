# Phase 3: Testing Unblock + Bug Fixes — Design

## Goal

Get CI pipeline green and fix production bugs (logout, chat errors) so the team can ship with confidence.

## Approach

Fix-First, Test-Second: fix user-facing production bugs first, then fix broken test infrastructure, then get CI green.

## Sections

### 1. Production Bug Fixes

**Bug 1 — Logout does nothing:**
`handleLogout()` in `components/PortalHeader.tsx` calls `fetch('/api/auth', { method: 'DELETE' })` then redirects via `window.location.href = '/login'`. If the fetch fails silently (no error handling), the redirect never fires. The API route itself (`app/api/auth/route.ts` DELETE handler) looks correct. Fix: add error handling, ensure redirect fires regardless of fetch outcome.

**Bug 2 — Chat errors silently with proposals/contracts:**
`/api/chat` requires `requireSession()`. If session is stale/expired, returns 401. If the frontend doesn't handle 401, user sees generic error. Fix: check chat component error handling, surface "session expired" message on 401.

**Bug 3 — Possible shared root cause:**
Both bugs may stem from session staleness — middleware checks cookie existence (not validity), so users stay on protected pages but API calls fail with 401. Need to investigate and potentially add session refresh logic or better 401 handling globally.

### 2. Fix Broken Test Imports

14 test files in `__tests__/pages/` import page components at old paths (`@/app/(public)/page`, `@/app/proposals/page`, etc.) that were moved to `@/app/dashboard/...` during a reorganization. Mechanical fix: update all import paths, verify targets exist.

### 3. Fix Typecheck Errors

`.next/dev/types/validator.ts` references stale page paths from old build. This is a build artifact in `.gitignore`. Verify CI builds from clean checkout (no stale `.next/`). After fixing test imports, run `tsc --noEmit` to confirm clean.

### 4. Run Full Test Suite

- `npm test` — Vitest unit tests (~367 tests)
- `npm run test:worker` — worker tests (~69 tests)
- `npm run test:integration` — live Supabase tests against dev branch
- Fix any failures

### 5. CI Pipeline Green

- `pr.yml`: lint → typecheck → test → build
- Address 16 pre-existing lint errors (fix or configure as warnings)
- Verify build works in CI (env var stubbing)

## Success Criteria

- Production logout works
- Chat errors show meaningful messages (not silent failures)
- `npm run typecheck` passes
- `npm test` passes
- CI pipeline (`pr.yml`) is green
- Integration tests run against dev Supabase branch

## Out of Scope (Phase 4)

- E2E Playwright tests (need deployed preview + test credentials)
- Phone auth testing
- OWASP security audit
- Secret rotation
