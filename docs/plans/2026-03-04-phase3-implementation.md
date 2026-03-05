# Phase 3: Testing Unblock + Bug Fixes — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix production bugs (logout, chat errors), fix broken test imports, and get CI pipeline green.

**Architecture:** Three workstreams executed sequentially — production bug fixes first (user-facing), then test infrastructure repair (mechanical import path updates), then CI validation. All changes on a feature branch off `phase2/dev-environment`.

**Tech Stack:** Next.js 16 (App Router), Vitest, TypeScript, Supabase Auth, ESLint

---

### Task 1: Fix Logout Bug

The logout button in `PortalHeader` does nothing because `handleLogout()` has no error handling — if the fetch fails, the redirect never fires.

**Files:**
- Modify: `components/PortalHeader.tsx:54-59`
- Test: `__tests__/components/PortalHeader.test.tsx`

**Step 1: Read the existing test file to understand current logout test coverage**

Run: `grep -n "logout\|signOut\|handleLogout" __tests__/components/PortalHeader.test.tsx`

**Step 2: Write a failing test for logout error handling**

In `__tests__/components/PortalHeader.test.tsx`, add a test:

```typescript
it('redirects to /login even when logout fetch fails', async () => {
  // Mock fetch to reject
  global.fetch = vi.fn().mockRejectedValueOnce(new Error('Network error'));
  const user = userEvent.setup();

  // Mock window.location
  const locationSpy = vi.spyOn(window, 'location', 'get').mockReturnValue({
    ...window.location,
    href: '',
  } as Location);
  Object.defineProperty(window, 'location', {
    writable: true,
    value: { ...window.location, href: '' },
  });

  render(<PortalHeader activeTab="proposals" />);
  // Open dropdown and click logout
  const avatar = screen.getByTestId('user-avatar') || screen.getByRole('button');
  await user.click(avatar);
  const logoutLink = screen.getByTestId('logout-link');
  await user.click(logoutLink);

  // Should still redirect even on fetch failure
  expect(window.location.href).toBe('/login');
});
```

**Step 3: Run the test to verify it fails**

Run: `npx vitest run __tests__/components/PortalHeader.test.tsx --reporter=verbose`
Expected: FAIL — current code doesn't redirect on fetch error

**Step 4: Fix the logout handler**

In `components/PortalHeader.tsx`, replace lines 54-59:

```typescript
  async function handleLogout() {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } catch {
      // Sign-out API failed — still redirect so user can re-authenticate
    }
    document.cookie = 'x-onboarding-complete=; path=/; max-age=0';
    window.location.href = '/login';
  }
```

Key change: `try/catch` around the fetch, cookie clear + redirect happen OUTSIDE the try block so they always execute.

**Step 5: Run the test to verify it passes**

Run: `npx vitest run __tests__/components/PortalHeader.test.tsx --reporter=verbose`
Expected: PASS

**Step 6: Commit**

```bash
git add components/PortalHeader.tsx __tests__/components/PortalHeader.test.tsx
git commit -m "fix: logout redirects even when sign-out API fails"
```

---

### Task 2: Fix Chat 401 Error Handling

The chat component (`BootsChatPanel.tsx`) shows a vague "Unauthorized" toast on 401 instead of redirecting to login. The `fetchGreeting` path silently swallows non-ok responses.

**Files:**
- Modify: `components/BootsChatPanel.tsx`

**Step 1: Read the current chat component to locate the error handling**

Read `components/BootsChatPanel.tsx` and find:
- The `sendMessage` function's `!res.ok` branch
- The `fetchGreeting` function's response handling

**Step 2: Fix sendMessage 401 handling**

In the `sendMessage` function, replace the `!res.ok` block:

```typescript
if (!res.ok) {
  if (res.status === 401) {
    toast.error('Session expired — please log in again');
    window.location.href = '/login';
    return;
  }
  const err = await res.json().catch(() => ({ error: 'Chat failed' }));
  toast.error(err.error || 'Something went wrong');
  setLoading(false);
  return;
}
```

**Step 3: Fix fetchGreeting silent failure**

In the `fetchGreeting` function, add handling for non-ok responses:

```typescript
if (!res.ok) {
  if (res.status === 401) {
    // Session expired during onboarding — redirect silently
    window.location.href = '/login';
    return;
  }
  // Non-auth errors: show empty chat, don't crash
  return;
}
```

**Step 4: Run existing chat tests**

Run: `npx vitest run --reporter=verbose -- BootsChat`
Expected: existing tests still pass (these changes only affect error paths)

**Step 5: Commit**

```bash
git add components/BootsChatPanel.tsx
git commit -m "fix: redirect to login on 401 in chat, handle greeting failures"
```

---

### Task 3: Fix Broken Page Test Imports

14 test files import page components at old paths (`@/app/...`) that should be `@/app/dashboard/...`.

**Files to modify (all in `__tests__/pages/`):**
- `admin-ai-usage.test.tsx` — `@/app/admin/ai-usage/page` → `@/app/dashboard/admin/ai-usage/page`
- `admin-pilot.test.tsx` — `@/app/admin/pilot/page` → `@/app/dashboard/admin/pilot/page`
- `billing.test.tsx` — `@/app/settings/billing/page` → `@/app/dashboard/settings/billing/page`
- `brain-settings.test.tsx` — `@/app/settings/brain/page` → `@/app/dashboard/settings/brain/page`
- `branding.test.tsx` — `@/app/settings/branding/page` → `@/app/dashboard/settings/branding/page`
- `client-editor.test.tsx` — `@/app/clients/[id]/page` → `@/app/dashboard/clients/[id]/page`
- `generate.test.tsx` — `@/app/generate/page` → `@/app/dashboard/generate/page`
- `landing.test.tsx` — `@/app/(public)/page` → `@/app/dashboard/(public)/page`
- `login.test.tsx` — `@/app/(public)/login/page` → `@/app/dashboard/(public)/login/page`
- `pricing.test.tsx` — `@/app/(public)/pricing/page` → `@/app/dashboard/(public)/pricing/page`
- `proposals.test.tsx` — `@/app/proposals/page` → `@/app/dashboard/proposals/page`
- `signup.test.tsx` — `@/app/(public)/signup/page` → `@/app/dashboard/(public)/signup/page`

Also in `__tests__/components/`:
- `PricingPage.test.tsx` — `@/app/(public)/pricing/page` → `@/app/dashboard/(public)/pricing/page`

**Step 1: Verify target files exist**

Run: `ls app/dashboard/admin/ai-usage/page.tsx app/dashboard/admin/pilot/page.tsx app/dashboard/settings/billing/page.tsx app/dashboard/settings/brain/page.tsx app/dashboard/settings/branding/page.tsx app/dashboard/clients/\\[id\\]/page.tsx app/dashboard/generate/page.tsx app/dashboard/\\(public\\)/page.tsx app/dashboard/\\(public\\)/login/page.tsx app/dashboard/\\(public\\)/pricing/page.tsx app/dashboard/proposals/page.tsx app/dashboard/\\(public\\)/signup/page.tsx`
Expected: all files listed, no errors

**Step 2: Fix all imports with sed**

```bash
# Fix all test files: replace @/app/ with @/app/dashboard/ for page imports
# but only for lines that import from page paths (not lib/ or components/)
find __tests__ -name '*.test.tsx' -exec sed -i '' \
  "s|from '@/app/\(admin\|settings\|clients\|generate\|proposals\|(public)\)|from '@/app/dashboard/\1|g" {} +
```

**Step 3: Verify the changes look correct**

Run: `grep -rn "from '@/app/" __tests__/pages/ __tests__/components/PricingPage.test.tsx`

Every import should now have `@/app/dashboard/`. No imports should still reference `@/app/admin/`, `@/app/settings/`, etc. without `dashboard/`.

**Step 4: Run typecheck to verify import errors are resolved**

Run: `npx tsc --noEmit 2>&1 | head -50`
Expected: The "Cannot find module" errors for page imports should be gone. There may still be `.next/dev/types/` errors (addressed in Task 4).

**Step 5: Run the page tests**

Run: `npx vitest run __tests__/pages/ --reporter=verbose`
Expected: Tests should now find their imports. Some may still fail for other reasons — note any failures.

**Step 6: Commit**

```bash
git add __tests__/pages/ __tests__/components/PricingPage.test.tsx
git commit -m "fix: update page test imports to app/dashboard/ paths"
```

---

### Task 4: Fix Typecheck — Stale .next/dev/types

The `.next/dev/types/validator.ts` references old page paths from a stale build. This file is in `.gitignore` and shouldn't exist in CI (clean checkout). But locally it causes `tsc --noEmit` to fail.

**Files:**
- Check: `.next/dev/types/validator.ts` (build artifact, not source)
- Check: `tsconfig.json` include paths

**Step 1: Check if tsconfig includes .next/types**

Run: `grep -A5 '"include"' tsconfig.json`

The `include` array has `.next/types/**/*.ts` — this pulls in the stale validator. This is standard Next.js config and needed for route type safety, but the `.next/dev/types/` directory is a local dev artifact.

**Step 2: Clean local .next directory**

```bash
rm -rf .next
```

**Step 3: Run typecheck from clean state**

Run: `npx tsc --noEmit 2>&1 | head -80`
Expected: No more `.next/dev/types/` errors. If any other errors remain, note them.

**Step 4: Commit (only if tsconfig changes were needed)**

If no source changes needed, skip commit. The `.next/` cleanup is a local-only action.

---

### Task 5: Run Full Test Suite and Fix Failures

**Step 1: Run all unit tests**

Run: `npx vitest run --reporter=verbose 2>&1 | tail -60`
Expected: ~335+ tests pass. Note any failures.

**Step 2: Fix any test failures**

For each failure:
- Read the error message carefully
- Determine if it's a real bug or a test issue (stale mock, missing setup, etc.)
- Fix the minimal code to make the test pass
- Re-run just that test file to verify

**Step 3: Run worker tests**

Run: `cd worker && npm test 2>&1 | tail -30`
Expected: ~69 tests pass.

**Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix: resolve test failures from page restructuring"
```

---

### Task 6: Address Lint Errors

CI runs `npm run lint` (eslint). There are 16 pre-existing lint warnings/errors.

**Step 1: Run lint and capture output**

Run: `npm run lint 2>&1`

**Step 2: Categorize the errors**

- If all 16 are warnings (not errors): lint won't fail CI (no `--max-warnings 0`). Note them but don't block.
- If any are errors: fix them minimally.

**Step 3: Fix any blocking lint errors**

Only fix actual ESLint errors (exit code non-zero). Don't fix warnings unless they're trivial.

**Step 4: Commit if changes made**

```bash
git add -A
git commit -m "fix: resolve blocking lint errors"
```

---

### Task 7: Verify CI Pipeline Would Pass

Simulate what `pr.yml` runs locally:

**Step 1: Run the full CI sequence**

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Note: `npm run build` (next build) may fail without env vars. Check if it needs `NEXT_PUBLIC_SUPABASE_URL` etc.

**Step 2: If build fails due to missing env vars**

Check if the build uses `process.env.NEXT_PUBLIC_*` at build time. If so, we need to either:
- Add dummy env vars to CI (update `.github/workflows/pr.yml`)
- Or make the code handle missing vars gracefully at build time

**Step 3: Fix build issues if any**

Minimal fixes only — stub env vars in CI workflow if needed.

**Step 4: Commit**

```bash
git add -A
git commit -m "fix: ensure build passes in CI environment"
```

---

### Task 8: Final Verification and PR

**Step 1: Run the full CI sequence one more time**

```bash
npm run lint && npm run typecheck && npm test
```
Expected: all green

**Step 2: Push and create PR**

```bash
git push origin HEAD
```

Create PR targeting `main` with title "Phase 3: Fix tests and production bugs" summarizing:
- Logout bug fix
- Chat 401 handling
- 14 broken test import fixes
- Typecheck fixes
- Any other fixes made along the way
