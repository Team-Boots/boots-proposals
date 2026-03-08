# Pilot Control Center — Smoke Test Checklist

> **Owner:** Damara (manual validation in production)
> **When:** After Ace deploys the Pilot Control Center feature to main
> **Environment:** Production (https://boots-proposals.vercel.app) in incognito
> **Account:** damara@bootsagentai.com

---

## Pre-flight

- [ ] Migration 023_pilot_control.sql has been applied to production Supabase
- [ ] Vercel auto-deployed from latest main commit
- [ ] No build errors in Vercel dashboard

---

## Admin Page Access

- [ ] Log in as damara@bootsagentai.com
- [ ] Open user dropdown in portal header
- [ ] Verify "Pilot Control" link is visible in dropdown menu
- [ ] Click "Pilot Control" — navigates to `/admin/pilot`
- [ ] Page loads without errors (no blank screen, no spinner stuck)

## Header Stats

- [ ] See total orgs count (should match what you know)
- [ ] See real pilot users count (excludes test orgs)
- [ ] See test orgs count
- [ ] See waitlist count
- [ ] See current launch limit (should be 50 after migration)

## Org Table

- [ ] See all organizations listed in table
- [ ] Each org shows: name, owner email, plan, created date, proposal count
- [ ] Each org has a test/real toggle (checkbox or switch)
- [ ] Verify Boots On The Ground AI org appears in the list
- [ ] Proposal counts look accurate (cross-check one org manually if possible)

## Test Org Toggle

- [ ] Find a known test org (or create one for testing)
- [ ] Toggle it to "test" — verify success feedback (toast/confirmation)
- [ ] Open landing page in a separate incognito window
- [ ] Verify "X of Y spots claimed" counter DECREASED by 1 (test org excluded)
- [ ] Toggle it back to "real" — verify counter goes back up

## Launch Limit Control

- [ ] Current launch limit shows 50 (or whatever was set)
- [ ] Change limit to a new number (e.g., 55)
- [ ] Click Save — verify success feedback
- [ ] Refresh page — verify new limit persists (still shows 55)
- [ ] Open landing page in incognito — verify "X of 55 spots claimed" (new limit reflected)
- [ ] Change limit back to original value (e.g., 50)

## Waitlist Table

- [ ] See waitlist entries with email addresses
- [ ] See source column (landing, pricing, etc.)
- [ ] See date column
- [ ] If no waitlist entries exist, see appropriate empty state

## Landing Page Verification (Incognito)

- [ ] Open https://boots-proposals.vercel.app in fresh incognito window (not logged in)
- [ ] See "X of Y spots claimed" where Y matches the launch limit
- [ ] X should be the count of REAL orgs only (test orgs excluded)
- [ ] Page is NOT showing "Sold Out" (unless real orgs actually >= limit)
- [ ] If you toggled a test org above, X should be lower than the total org count

## Admin AI Usage Cross-check

- [ ] Navigate to `/admin/ai-usage`
- [ ] In the launch section, verify signup count matches the Pilot Control page
- [ ] Verify launch limit matches what was set in Pilot Control
- [ ] Verify the numbers use the same system_settings source (not hard-coded 15)

## Edge Cases

- [ ] Log out and try accessing `/admin/pilot` directly — should redirect to login
- [ ] Log in as a non-admin user (if available) — should NOT see Pilot Control link
- [ ] Non-admin user navigating directly to `/admin/pilot` should be redirected

## Rollback Readiness

- [ ] If anything looks wrong, the `is_test` column defaults to false (safe default)
- [ ] The launch_limit in system_settings can be manually updated via Supabase dashboard
- [ ] No data was deleted — the migration only ADDS columns and settings

---

**Pass criteria:** All checked items pass. If any fail, report to team with screenshot and browser console errors.
