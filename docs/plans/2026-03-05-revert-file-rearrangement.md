# Revert File Rearrangement — Restore Correct Next.js Routing

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans

## Goal

Undo commit `3e653011` ("rearranged files") which moved all page routes from `app/` to `app/dashboard/` and root layout files from `app/` to `app/layout/`. This broke every URL in the application by prepending `/dashboard` or `/layout` to all paths. The production domain is currently serving a stale deployment from BEFORE the rearrangement.

## Architecture

- **Framework**: Next.js 16 (App Router) — file paths under `app/` directly determine URL routes
- **Route groups**: `(public)` in parentheses are NOT part of the URL
- **Root layout**: Must be at `app/layout.tsx` (NOT `app/layout/layout.tsx`)

## Tech Stack

Next.js 16, Vitest, React Testing Library, Supabase, Vercel

## Root Cause Summary

Commit `3e653011` (March 3, 2026) performed a mass rename:
- `app/(public)/*` -> `app/dashboard/(public)/*` (routes changed from `/*` to `/dashboard/*`)
- `app/layout.tsx` -> `app/layout/layout.tsx` (root layout became `/layout` route segment)
- `app/c/[slug]/page.tsx` -> `app/layout/[slug]/page.tsx` (contract share link broke)
- `app/dashboard/page.tsx` -> `app/layout/page.tsx` (dashboard page moved to `/layout`)
- `content/blog/*` -> `boots-operations/content/blog/*` (blog content disappeared)

After the rearrangement, 7 consecutive production deployments ERRORED (PRs #10-14 + redeployments). The one READY production deployment (`dpl_9kNJsb3Cu5BNbvLg5TkfsebVzP37`) has routes at `/dashboard/*` but the production alias (`boots-proposals.vercel.app`) is still serving a pre-rearrangement build.

## Constraints

- Branch: Create new branch `fix/revert-file-rearrangement` from `main`
- Protected files requiring Damara's approval: `middleware.ts`
- Phase 2-5 code changes must be preserved (security hardening, dev environment, docs, testing fixes)
- No changes to `app/api/` (API routes were NOT moved in the rearrangement)
- No changes to `app/auth/` (auth callback was NOT moved)

## Pre-Flight Checks

Before starting, verify these assumptions:

```bash
# 1. Confirm the rearrangement commit
git show 3e653011 --stat | head -5

# 2. Confirm current branch has all phase 1-5 work
git log --oneline main | head -15

# 3. Confirm content/blog/ is empty
ls content/blog/ 2>/dev/null; echo "should be empty"

# 4. Confirm content/docs/ has the Phase 5 docs
ls content/docs/
```

---

## Task 1: Create branch and verify starting state

**Time estimate**: 2 minutes

```bash
git checkout main
git pull origin main
git checkout -b fix/revert-file-rearrangement
npm run build 2>&1 | tail -20  # Capture current route table for comparison
```

Save the current build route table output — we will compare against the final route table to verify all routes moved correctly.

**Expected**: Build succeeds. Routes are all under `/dashboard/*` and `/layout/*`.

---

## Task 2: Move root layout files from `app/layout/` back to `app/`

**Time estimate**: 3 minutes

The rearrangement moved root-level Next.js files into an `app/layout/` directory, which turned the root layout into a `/layout` route segment. These must return to `app/`.

### Files to move:

| Current path | Target path | Notes |
|---|---|---|
| `app/layout/layout.tsx` | `app/layout.tsx` | Root layout (HTML shell) |
| `app/layout/globals.css` | `app/globals.css` | Global styles |
| `app/layout/global-error.tsx` | `app/global-error.tsx` | Error boundary |
| `app/layout/favicon.ico` | `app/favicon.ico` | Favicon |
| `app/layout/sitemap.ts` | `app/sitemap.ts` | Sitemap generator |
| `app/layout/loading.tsx` | `app/dashboard/loading.tsx` | Dashboard loading (was `app/dashboard/loading.tsx` before rearrange) |
| `app/layout/page.tsx` | `app/dashboard/page.tsx` | Dashboard page (was `app/dashboard/page.tsx` before rearrange) |
| `app/layout/[slug]/page.tsx` | `app/c/[slug]/page.tsx` | Public contract share link (was `app/c/[slug]/page.tsx` before rearrange) |

### Commands:

```bash
# Move root layout files back to app/
mv app/layout/layout.tsx app/layout.tsx
mv app/layout/globals.css app/globals.css
mv app/layout/global-error.tsx app/global-error.tsx
mv app/layout/favicon.ico app/favicon.ico
mv app/layout/sitemap.ts app/sitemap.ts

# Move dashboard page back to app/dashboard/
# (app/dashboard/ still exists from the rearranged routes, that's OK)
mv app/layout/loading.tsx app/dashboard/loading.tsx
mv app/layout/page.tsx app/dashboard/page.tsx

# Restore the /c/[slug] route (public contract share link)
mkdir -p app/c/\[slug\]
mv app/layout/\[slug\]/page.tsx app/c/\[slug\]/page.tsx

# Remove the now-empty layout directory
rmdir app/layout/\[slug\]
rmdir app/layout
```

### Verification:

```bash
# Confirm app/layout/ is gone
ls app/layout/ 2>/dev/null && echo "ERROR: app/layout/ still exists" || echo "OK"

# Confirm root layout is in place
test -f app/layout.tsx && echo "OK: root layout" || echo "MISSING"
test -f app/globals.css && echo "OK: globals.css" || echo "MISSING"
test -f app/global-error.tsx && echo "OK: global-error" || echo "MISSING"
test -f app/favicon.ico && echo "OK: favicon" || echo "MISSING"
test -f app/sitemap.ts && echo "OK: sitemap" || echo "MISSING"
test -f app/dashboard/page.tsx && echo "OK: dashboard page" || echo "MISSING"
test -f app/dashboard/loading.tsx && echo "OK: dashboard loading" || echo "MISSING"
test -f "app/c/[slug]/page.tsx" && echo "OK: contract share" || echo "MISSING"
```

**Commit**: `fix: restore root layout files from app/layout/ to app/`

---

## Task 3: Move page routes from `app/dashboard/` back to `app/`

**Time estimate**: 5 minutes

All page routes (except `app/dashboard/page.tsx` and `app/dashboard/loading.tsx` which belong there) need to move from `app/dashboard/` to `app/`.

### Directories to move:

| Current path | Target path | Notes |
|---|---|---|
| `app/dashboard/(public)/` | `app/(public)/` | Public layout + pages (blog, docs, login, signup, pricing, etc.) |
| `app/dashboard/admin/` | `app/admin/` | Admin pages |
| `app/dashboard/analytics/` | `app/analytics/` | Analytics page |
| `app/dashboard/clients/` | `app/clients/` | Client management |
| `app/dashboard/contract-preview/` | `app/contract-preview/` | Contract preview |
| `app/dashboard/contracts/` | `app/contracts/` | Contracts CRUD |
| `app/dashboard/edit/` | `app/edit/` | Proposal editor |
| `app/dashboard/generate/` | `app/generate/` | Legacy generate page |
| `app/dashboard/new/` | `app/new/` | New proposal (legacy) |
| `app/dashboard/onboarding/` | `app/onboarding/` | Onboarding flow |
| `app/dashboard/p/` | `app/p/` | Public proposal share links |
| `app/dashboard/preview/` | `app/preview/` | Proposal preview |
| `app/dashboard/proposals/` | `app/proposals/` | Proposals CRUD |
| `app/dashboard/r/` | `app/r/` | Public report share links |
| `app/dashboard/report-preview/` | `app/report-preview/` | Report preview |
| `app/dashboard/reports/` | `app/reports/` | Reports CRUD |
| `app/dashboard/services/` | `app/services/` | Services management |
| `app/dashboard/settings/` | `app/settings/` | Settings pages |

### Commands:

```bash
# Move all route directories from dashboard/ to app/
# Using git mv to preserve history

git mv "app/dashboard/(public)" "app/(public)"
git mv app/dashboard/admin app/admin
git mv app/dashboard/analytics app/analytics
git mv app/dashboard/clients app/clients
git mv app/dashboard/contract-preview app/contract-preview
git mv app/dashboard/contracts app/contracts
git mv app/dashboard/edit app/edit
git mv app/dashboard/generate app/generate
git mv app/dashboard/new app/new
git mv app/dashboard/onboarding app/onboarding
git mv app/dashboard/p app/p
git mv app/dashboard/preview app/preview
git mv app/dashboard/proposals app/proposals
git mv app/dashboard/r app/r
git mv app/dashboard/report-preview app/report-preview
git mv app/dashboard/reports app/reports
git mv app/dashboard/services app/services
git mv app/dashboard/settings app/settings
```

**IMPORTANT**: `app/dashboard/page.tsx` and `app/dashboard/loading.tsx` must STAY in `app/dashboard/`. They were restored there in Task 2. After moving all other directories out, `app/dashboard/` should contain ONLY `page.tsx` and `loading.tsx`.

### Verification:

```bash
# app/dashboard/ should only have page.tsx and loading.tsx
ls app/dashboard/
# Expected: loading.tsx  page.tsx

# Spot-check key routes exist
test -f "app/(public)/layout.tsx" && echo "OK: public layout" || echo "MISSING"
test -f "app/(public)/blog/page.tsx" && echo "OK: blog index" || echo "MISSING"
test -f "app/(public)/docs/page.tsx" && echo "OK: docs index" || echo "MISSING"
test -f "app/(public)/login/page.tsx" && echo "OK: login" || echo "MISSING"
test -f "app/proposals/page.tsx" && echo "OK: proposals" || echo "MISSING"
test -f "app/settings/page.tsx" && echo "OK: settings" || echo "MISSING"
test -f "app/onboarding/page.tsx" && echo "OK: onboarding" || echo "MISSING"
```

**Commit**: `fix: move page routes from app/dashboard/ back to app/`

---

## Task 4: Restore blog content files

**Time estimate**: 3 minutes

The rearrangement moved `content/blog/*` to `boots-operations/content/blog/*`. The blog utility `lib/blog.ts` reads from `content/blog/`. Without these files, the blog shows "No posts yet."

### Commands:

```bash
# Restore blog content
mkdir -p content/blog
cp boots-operations/content/blog/*.md content/blog/

# Verify
ls content/blog/
# Expected: 5 markdown files
```

### Verification:

```bash
# Count blog posts
ls content/blog/*.md | wc -l
# Expected: 5
```

**Note**: We copy (not move) from boots-operations because we're not sure if Damara wants to keep boots-operations as-is. The original files should remain in boots-operations.

**Commit**: `fix: restore blog content to content/blog/`

---

## Task 5: Update test imports

**Time estimate**: 5 minutes

14 test files import page components from `@/app/dashboard/...` paths. These must change to `@/app/...` to match the restored file locations.

### Files to update:

| File | Current import | New import |
|---|---|---|
| `__tests__/components/PricingPage.test.tsx` | `@/app/dashboard/(public)/pricing/page` | `@/app/(public)/pricing/page` |
| `__tests__/pages/signup.test.tsx` | `@/app/dashboard/(public)/signup/page` | `@/app/(public)/signup/page` |
| `__tests__/pages/proposals-onboarding.test.tsx` | `@/app/dashboard/proposals/page` | `@/app/proposals/page` |
| `__tests__/pages/landing.test.tsx` | `@/app/dashboard/(public)/page` | `@/app/(public)/page` |
| `__tests__/pages/admin-ai-usage.test.tsx` | `@/app/dashboard/admin/ai-usage/page` | `@/app/admin/ai-usage/page` |
| `__tests__/pages/pricing.test.tsx` | `@/app/dashboard/(public)/pricing/page` | `@/app/(public)/pricing/page` |
| `__tests__/pages/admin-pilot.test.tsx` | `@/app/dashboard/admin/pilot/page` | `@/app/admin/pilot/page` |
| `__tests__/pages/generate.test.tsx` | `@/app/dashboard/generate/page` | `@/app/generate/page` |
| `__tests__/pages/proposals-brain.test.tsx` | `@/app/dashboard/proposals/page` | `@/app/proposals/page` |
| `__tests__/pages/client-editor.test.tsx` | `@/app/dashboard/clients/[id]/page` | `@/app/clients/[id]/page` |
| `__tests__/pages/brain-settings.test.tsx` | `@/app/dashboard/settings/brain/page` | `@/app/settings/brain/page` |
| `__tests__/pages/billing.test.tsx` | `@/app/dashboard/settings/billing/page` | `@/app/settings/billing/page` |
| `__tests__/pages/login-no-invite.test.tsx` | `@/app/dashboard/(public)/login/page` | `@/app/(public)/login/page` |
| `__tests__/pages/branding.test.tsx` | `@/app/dashboard/settings/branding/page` | `@/app/settings/branding/page` |

### Command (sed):

```bash
find __tests__ -name '*.ts' -o -name '*.tsx' | xargs sed -i '' \
  's|@/app/dashboard/\(.*\)|@/app/\1|g'
```

### Verification:

```bash
# Should return 0 matches
grep -r "app/dashboard" __tests__/ --include="*.ts" --include="*.tsx" | wc -l
# Expected: 0
```

**Commit**: `fix: update test imports after file structure revert`

---

## Task 6: Clean up middleware (PROTECTED FILE — needs Damara's approval)

**Time estimate**: 2 minutes

The middleware was modified by multiple sessions to work around the rearrangement. After the revert, routes are back at their original paths, so:

### Changes needed:

In `middleware.ts` PUBLIC_PREFIXES, **remove** these two lines (they were workarounds for the rearrangement):
```
'/dashboard/blog', // blog route (under dashboard group)
'/dashboard/docs', // docs route (under dashboard group)
```

**Keep** the `/docs` line (added for Phase 5 docs section).
**Keep** all other changes (settings exemptions from `d4a68a27`, etc.) — these are legitimate fixes.

### Target state for PUBLIC_PREFIXES:

```typescript
const PUBLIC_PREFIXES = [
  '/p/',        // public proposal share links
  '/c/',        // public contract share links
  '/r/',        // public report share links
  '/blog',      // public blog pages
  '/docs',      // public docs pages
  '/auth/',     // auth callbacks
  '/api/auth/', // auth API routes
  '/api/health',
  '/api/track',
  '/api/webhooks/',
  '/api/public/',
  '/_next/',
  '/favicon',
];
```

### Verification:

```bash
grep "dashboard" middleware.ts
# Expected: only the redirect to /dashboard on line 86 (the auth redirect)
```

**Commit**: `fix: remove dashboard prefix workarounds from middleware`

---

## Task 7: Fix app/layout.tsx globals.css import path

**Time estimate**: 1 minute

The root layout at `app/layout/layout.tsx` imports `"./globals.css"`. When moved to `app/layout.tsx`, this relative import still resolves to `app/globals.css` — so it should work. But verify:

```bash
grep "globals.css" app/layout.tsx
# Expected: import "./globals.css";
```

If the import path is different, update it.

---

## Task 8: Full verification

**Time estimate**: 5 minutes

Run the complete verification ladder:

```bash
# 1. TypeScript
npx tsc --noEmit

# 2. Lint
npm run lint

# 3. Tests
npx vitest run

# 4. Build
npm run build 2>&1 | tail -40
```

### Build output expectations:

The route table should show:

```
Route (app)
/                          (landing page)
/admin/ai-usage
/admin/pilot
/analytics
/blog                      (blog index)
/blog/[slug]               (blog posts)
/c/[slug]                  (public contract share — was broken as /layout/[slug])
/clients
/clients/[id]
/contract-preview/[id]
/contracts
/contracts/[id]
/contracts/new
/contracts/new/chat
/contracts/new/notes
/dashboard                 (authenticated dashboard)
/docs                      (docs index — NEW, Phase 5)
/docs/[...slug]            (docs pages — NEW, Phase 5)
/edit/[id]
/forgot-password
/generate
/login
/new
/onboarding
/p/[slug]                  (public proposal share)
/preview/[id]
/pricing
/privacy
/proposals
/proposals/new
/proposals/new/chat
/proposals/new/notes
/r/[slug]                  (public report share)
/report-preview/[id]
/reports
/reports/[id]
/reset-password
/services
/settings
/settings/billing
/settings/brain
/settings/branding
/settings/team
/signup
/signup/complete
/sitemap.xml
/terms
/verify-email
```

**Critical checks**:
- NO routes under `/dashboard/` except `/dashboard` itself
- NO routes under `/layout/`
- `/blog` and `/docs` appear at root level
- `/c/[slug]` exists (not `/layout/[slug]`)

### Compare against pre-task route table:

Diff the build output against the route table saved in Task 1. Every `/dashboard/X` route should now be `/X`. Every `/layout/X` route should be gone.

**Commit**: No commit needed for this task (verification only).

---

## Task 9: Invoke Jerry and Tom

**Time estimate**: 10 minutes

1. **Jerry**: Write tests for the docs routing (new) and verify existing blog tests still pass
2. **Tom**: Run full QA ladder (tests, typecheck, lint, build), produce QA report
3. Review Tom's report — must be GREEN before presenting to Damara

---

## Task 10: Present to Damara for commit/push approval

Surface:
- Route table comparison (before vs after)
- Tom's QA report
- Smoke test checklist:
  - [ ] Visit `/docs` — should show docs index (redirects to first doc)
  - [ ] Visit `/docs/getting-started/welcome` — should render welcome page
  - [ ] Visit `/blog` — should show blog index with 5 posts
  - [ ] Visit `/blog/<any-slug>` — should render blog post
  - [ ] Visit `/` — should show landing page
  - [ ] Visit `/login` — should show login form
  - [ ] Visit `/pricing` — should show pricing page
  - [ ] Visit `/dashboard` (unauthenticated) — should redirect to `/login`
  - [ ] Visit `/c/<slug>` — should show public contract (if valid slug)
  - [ ] Authenticated flow: login, see dashboard, navigate to proposals

---

## Risk Assessment

### What could break:

1. **Import paths in source code** — All source imports use `@/lib/*`, `@/components/*`, `@/config/*`. These do NOT reference `app/dashboard/` so they are safe. Only test imports reference `app/dashboard/` and those are fixed in Task 5.

2. **Hardcoded `/dashboard` redirects in pages** — These are CORRECT. The dashboard page lives at `app/dashboard/page.tsx` (URL: `/dashboard`) in both the original and restored structure. The middleware redirect to `/dashboard` is correct.

3. **Phase 2 dev environment** — Files are in `supabase/`, `.env.example`, `sync-secrets.sh` — none under `app/`. Not affected.

4. **Phase 3 testing fixes** — Test files updated imports to `app/dashboard/`. Task 5 reverts these. Source code fixes (lint, onboarding, chat) are in `app/api/` and `app/dashboard/` files that get moved — the code changes are preserved, only the location changes.

5. **Phase 4 security hardening** — Changes to API routes (`app/api/`), middleware, and `lib/` — NOT affected by the move (API routes were never moved). Changes to admin page files and onboarding page move with their files.

6. **Phase 5 docs section** — Docs pages at `app/dashboard/(public)/docs/` move to `app/(public)/docs/`. Content at `content/docs/` is unchanged. `lib/docs.ts` is unchanged. All internal links already point to `/docs/*` which becomes correct after the revert.

### What should NOT change:

- `app/api/*` — no changes
- `app/auth/*` — no changes
- `lib/*` — no changes
- `components/*` — no changes
- `worker/*` — no changes
- `boots-brain/*` — no changes
- `content/docs/*` — no changes
- `supabase/*` — no changes
- `next.config.ts` — no changes
- `vercel.json` — no changes
- `package.json` — no changes

---

## Files Changed Summary

| Category | Count | Details |
|---|---|---|
| Files moved (app/dashboard/ -> app/) | ~52 | All page routes except dashboard/page.tsx and dashboard/loading.tsx |
| Files moved (app/layout/ -> app/) | 5 | Root layout, globals.css, global-error, favicon, sitemap |
| Files moved (app/layout/ -> app/dashboard/) | 2 | dashboard page.tsx and loading.tsx |
| Files moved (app/layout/[slug]/ -> app/c/[slug]/) | 1 | Contract share link |
| Files restored (boots-operations -> content/) | 5 | Blog content markdown files |
| Files modified (middleware.ts) | 1 | Remove 2 dashboard prefix workarounds |
| Files modified (test imports) | 14 | Update @/app/dashboard/ -> @/app/ |
| **Total** | ~80 | |
