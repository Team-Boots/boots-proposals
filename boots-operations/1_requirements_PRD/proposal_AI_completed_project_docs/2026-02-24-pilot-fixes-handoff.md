# Pilot Fixes Handoff — 2026-02-24

## How to Resume
1. Close terminal, reopen it, run `claude` and log in with your Max subscription account
2. Navigate to this project: `cd ~/AI/services/boots-proposal-system`
3. Tell Claude: **"Read docs/sessions/2026-02-24-pilot-fixes-handoff.md and pick up where we left off"**

---

## What We Already Confirmed (No Work Needed)

### Multi-Tenant: GOOD
- RLS policies on every table, org_id scoping in all API routes
- Pilot user data is isolated. No action needed.

### Plan Limits: GOOD
- `lib/tier-limits.ts` matches spec:
  - **Free**: 3 AI/mo, 10 proposals, 5 contracts, 5 reports, 1 member, 5 clients
  - **Starter**: 25 AI/mo, 100 proposals, 50 contracts, 50 reports, 3 members, 25 clients
- Enforced on all POST endpoints via `checkLimit()` in `lib/check-limit.ts`
- One gap: `/api/team` POST doesn't check `max_members` — add to fix list

---

## Fixes To Do (In Priority Order)

### Fix 1: Logout Button Broken (1 min)
- **File**: `components/PortalHeader.tsx` line 56
- **Bug**: Uses `router.push('/login')` — doesn't clear cookies
- **Fix**: Change to `window.location.href = '/login'`

### Fix 2: Google OAuth Regression (30 min investigation)
- **Symptom**: Google auth completes but redirects to pilot/invite code page instead of dashboard
- **Was fixed in commit `c55d721` but broke again**
- **Key file**: `app/auth/callback/route.ts` lines 28-45
- **Check**: The invite_codes `used_by` lookup — is it finding the record for returning users?
- **Also check**: middleware.ts for any redirect logic that sends authed users to /signup/complete

### Fix 3: Pricing Page Updates (15 min)
- **File**: `app/(public)/pricing/page.tsx`
- Remove `{ label: '5 reports', included: true }` from Free tier (line ~26)
- Remove `{ label: '50 reports', included: true }` from Starter tier (line ~47)
- Remove API access lines from both Free and Starter if present
- Launch spots count is **dynamic** from `/api/public/signup-count/route.ts` — it counts actual orgs in DB, so "2 launch spots claimed" should show automatically if there are 2 orgs

### Fix 4: Reports — Enterprise Only (1-2 hours)
- **Current state**: Reports available to ALL plans
- **Goal**: Only available on Enterprise (Damara's account + anyone on Enterprise)
- **Changes needed**:
  1. `components/PortalHeader.tsx` — hide Reports tab unless plan === 'enterprise'
  2. `app/api/reports/route.ts` — add plan check on GET and POST
  3. `app/api/reports/[id]/route.ts` — add plan check on all methods
  4. `lib/tier-limits.ts` — set `max_reports: 0` for free, starter, professional
  5. `app/(public)/pricing/page.tsx` — show Reports only on Enterprise tier
- **Exception**: Mason Baker's account already has access — leave as-is (family tester)

### Fix 5: Team Member Limit (5 min)
- **File**: `/api/team` POST route
- **Bug**: Doesn't call `checkLimit(ctx.orgId, 'members')` before adding
- **Fix**: Add limit check like other POST routes

---

## Files Reference
| Purpose | Path |
|---------|------|
| Plan limits config | `lib/tier-limits.ts` |
| Limit checker | `lib/check-limit.ts` |
| Usage counter | `lib/usage.ts` |
| Auth helpers | `lib/auth-helpers.ts` |
| Navigation header | `components/PortalHeader.tsx` |
| OAuth callback | `app/auth/callback/route.ts` |
| Login page | `app/(public)/login/page.tsx` |
| Signup complete | `app/(public)/signup/complete/page.tsx` |
| Pricing page | `app/(public)/pricing/page.tsx` |
| Reports API | `app/api/reports/route.ts` |
| Team API | `app/api/team/route.ts` |
| Middleware | `middleware.ts` |
| Signup count API | `app/api/public/signup-count/route.ts` |
