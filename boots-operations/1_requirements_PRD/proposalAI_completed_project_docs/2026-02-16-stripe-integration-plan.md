# Stripe Integration Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Wire the existing billing infrastructure to a real Stripe account so users can upgrade from free to paid plans, and fix remaining bugs (BUG-012, BUG-013).

**Architecture:** The billing code (checkout, webhooks, portal, tier limits, usage tracking, limit enforcement) is already built and tested. This plan connects it to real Stripe products/prices, fixes the broken pricing page CTAs for authenticated users, adds an UpgradePrompt component for when limits are hit, fixes the middleware blocking /privacy and /terms, and fixes the track PATCH 404 bug.

**Tech Stack:** Next.js, Stripe SDK, Supabase, Vitest, Stripe CLI

**PRD:** `PHASE6_PRD.md`

**Important context:**
- `checkLimit()` is ALREADY wired into all 6 creation routes with tests passing
- 22 billing tests already exist and pass
- The failing `claim_next_job()` test is in `__tests__/integration/job-pipeline.test.ts:233`
- Current test count: 302 passing, 1 failing (app) + 69 passing (worker)

---

## Task 1: Fix Middleware for /privacy and /terms (BUG-013)

**Files:**
- Modify: `middleware.ts:4-11`
- Test: `__tests__/middleware.test.ts`

**Step 1: Write the failing tests**

Add two tests to `__tests__/middleware.test.ts` inside the `// --- Unauthenticated users ---` section:

```typescript
test('unauthenticated user visiting /privacy is allowed through', () => {
  const res = middleware(makeRequest('/privacy'));
  expect(res.headers.get('location')).toBeNull();
  expect(res.status).toBe(200);
});

test('unauthenticated user visiting /terms is allowed through', () => {
  const res = middleware(makeRequest('/terms'));
  expect(res.headers.get('location')).toBeNull();
  expect(res.status).toBe(200);
});
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run __tests__/middleware.test.ts`
Expected: 2 FAIL — middleware redirects /privacy and /terms to /login

**Step 3: Fix middleware**

In `middleware.ts`, add `/privacy` and `/terms` to `PUBLIC_PATHS`:

```typescript
const PUBLIC_PATHS = new Set([
  '/',
  '/pricing',
  '/signup',
  '/verify-email',
  '/login',
  '/forgot-password',
  '/privacy',
  '/terms',
]);
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run __tests__/middleware.test.ts`
Expected: All 13 tests PASS (11 existing + 2 new)

**Step 5: Commit**

```bash
git add middleware.ts __tests__/middleware.test.ts
git commit -m "fix: add /privacy and /terms to public paths (BUG-013)"
```

---

## Task 2: Fix Track PATCH 404 (BUG-012)

**Files:**
- Modify: `app/api/track/[id]/route.ts`
- Test: `__tests__/unit/api/track.test.ts` (existing file at this path or similar)

**Step 1: Write the failing test**

Find the existing track test file. Add or create:

```typescript
test('PATCH returns 404 for non-existent page view ID', async () => {
  // Mock supabaseAdmin to return empty data from update().select()
  mockUpdate.mockReturnValue({
    eq: vi.fn().mockReturnValue({
      select: vi.fn().mockResolvedValue({ data: [], error: null }),
    }),
  });

  const res = await PATCH(
    new NextRequest('http://localhost/api/track/nonexistent-id', {
      method: 'PATCH',
      body: JSON.stringify({ duration_seconds: 30 }),
      headers: { 'Content-Type': 'application/json' },
    }),
    { params: Promise.resolve({ id: 'nonexistent-id' }) },
  );

  expect(res.status).toBe(404);
});

test('PATCH returns 200 for existing page view', async () => {
  mockUpdate.mockReturnValue({
    eq: vi.fn().mockReturnValue({
      select: vi.fn().mockResolvedValue({ data: [{ id: 'existing-id' }], error: null }),
    }),
  });

  const res = await PATCH(
    new NextRequest('http://localhost/api/track/existing-id', {
      method: 'PATCH',
      body: JSON.stringify({ duration_seconds: 30 }),
      headers: { 'Content-Type': 'application/json' },
    }),
    { params: Promise.resolve({ id: 'existing-id' }) },
  );

  expect(res.status).toBe(200);
});
```

**Step 2: Run tests to verify the 404 test fails**

Run: `npx vitest run __tests__/unit/api/track.test.ts`
Expected: 404 test FAILS (currently returns 200 for everything)

**Step 3: Fix the route**

Replace `app/api/track/[id]/route.ts` — add `.select('id')` after update and check result:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();

  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }

  const supabase = supabaseAdmin();

  const updates: Record<string, unknown> = {};
  if (body.duration_seconds !== undefined) updates.duration_seconds = body.duration_seconds;
  if (body.sections_viewed !== undefined) updates.sections_viewed = body.sections_viewed;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: true });
  }

  const { data } = await supabase
    .from('page_views')
    .update(updates)
    .eq('id', id)
    .select('id');

  if (!data || data.length === 0) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run __tests__/unit/api/track.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add app/api/track/[id]/route.ts __tests__/unit/api/track.test.ts
git commit -m "fix: track PATCH returns 404 for missing page views (BUG-012)"
```

---

## Task 3: Stripe Dashboard Setup (Manual — Operator Steps)

**No code changes. These are manual steps in the Stripe Dashboard.**

**Step 1: Create Starter product**

1. Go to https://dashboard.stripe.com/test/products (ensure "Test mode" toggle is ON)
2. Click "+ Add product"
3. Name: `Starter Plan`
4. Description: `25 AI proposals/month, 100 proposals, 50 contracts, 3 team members`
5. Price: $29.00, Recurring, Monthly
6. Click "Save product"
7. Copy the Price ID (format: `price_1XXXX...`)

**Step 2: Create Professional product**

1. Click "+ Add product"
2. Name: `Professional Plan`
3. Description: `Unlimited AI proposals, unlimited proposals, unlimited contracts, 10 team members`
4. Price: $79.00, Recurring, Monthly
5. Click "Save product"
6. Copy the Price ID (format: `price_1XXXX...`)

**Step 3: Note your API keys**

1. Go to https://dashboard.stripe.com/test/apikeys
2. Copy the **Secret key** (format: `sk_test_51T0jMfDR0DE...`)
3. The Publishable key is NOT needed server-side

**Step 4: Create webhook endpoint (for production)**

1. Go to https://dashboard.stripe.com/test/webhooks
2. Click "+ Add endpoint"
3. URL: `https://boots-proposals.vercel.app/api/webhooks/stripe`
4. Select events: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`
5. Click "Add endpoint"
6. Click "Reveal" on the Signing secret → copy it (format: `whsec_...`)

**Step 5: Record all values**

You now have 4 values:
- `STRIPE_SECRET_KEY` = `sk_test_...`
- `STRIPE_WEBHOOK_SECRET` = `whsec_...` (from webhook endpoint)
- `STRIPE_STARTER_PRICE_ID` = `price_...` (from step 1)
- `STRIPE_PRO_PRICE_ID` = `price_...` (from step 2)

---

## Task 4: Install Stripe CLI + Set Local Env Vars

**Step 1: Install Stripe CLI**

Run: `brew install stripe/stripe-cli/stripe`

**Step 2: Login to Stripe**

Run: `stripe login`
Follow the browser prompt to authenticate.

**Step 3: Create .env.local**

Create/update `.env.local` in the project root (this file is .gitignored):

```bash
# Stripe (test mode)
STRIPE_SECRET_KEY=sk_test_PASTE_YOUR_KEY_HERE
STRIPE_WEBHOOK_SECRET=whsec_WILL_BE_SET_BY_STRIPE_CLI
STRIPE_STARTER_PRICE_ID=price_PASTE_STARTER_ID_HERE
STRIPE_PRO_PRICE_ID=price_PASTE_PRO_ID_HERE
```

**Step 4: Start Stripe CLI webhook forwarding**

Run: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`

This outputs a webhook signing secret like: `whsec_xxxxxx...`
Update `STRIPE_WEBHOOK_SECRET` in `.env.local` with this value.

**Step 5: Verify env vars load**

Run: `npx vitest run __tests__/lib/stripe.test.ts`
Expected: All 6 tests PASS (these set their own env vars in the test file)

**Step 6: Set Vercel env vars**

Run (one at a time, paste values when prompted):
```bash
vercel env add STRIPE_SECRET_KEY production
vercel env add STRIPE_WEBHOOK_SECRET production
vercel env add STRIPE_STARTER_PRICE_ID production
vercel env add STRIPE_PRO_PRICE_ID production
```

Verify `NEXT_PUBLIC_APP_URL` is set:
```bash
vercel env ls | grep NEXT_PUBLIC_APP_URL
```

If not set: `vercel env add NEXT_PUBLIC_APP_URL production` → value: `https://boots-proposals.vercel.app`

---

## Task 5: Fix Pricing Page CTAs for Authenticated Users

**Files:**
- Modify: `app/(public)/pricing/page.tsx`
- Create: `__tests__/components/PricingPage.test.tsx`

**Step 1: Write the failing tests**

Create `__tests__/components/PricingPage.test.tsx`:

```typescript
/**
 * Pricing Page Tests
 *
 * Tests that CTAs adapt based on auth state:
 * - Unauthenticated: links to /signup?plan=X
 * - Authenticated free: "Upgrade" triggers checkout
 * - Authenticated paid: "Manage Plan" triggers portal
 * - Enterprise: always mailto link
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

// Mock next/link
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string; [key: string]: unknown }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

// Mock fetch for auth state detection
const mockFetch = vi.fn();

import PricingPage from '@/app/(public)/pricing/page';

describe('Pricing Page CTAs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  test('unauthenticated user sees signup links', async () => {
    // /api/billing returns error (not logged in)
    mockFetch.mockResolvedValue({ ok: false, status: 401 });

    render(<PricingPage />);

    await waitFor(() => {
      const starterLink = screen.getByTestId('cta-starter');
      expect(starterLink).toHaveAttribute('href', '/signup?plan=starter');
    });
  });

  test('authenticated free user sees upgrade button that triggers checkout', async () => {
    // /api/billing returns free plan
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        org: { plan: 'free', stripe_subscription_id: null },
      }),
    });

    render(<PricingPage />);

    await waitFor(() => {
      const starterBtn = screen.getByTestId('cta-starter');
      expect(starterBtn.tagName).toBe('BUTTON');
      expect(starterBtn).toHaveTextContent('Upgrade Now');
    });
  });

  test('authenticated paid user sees manage plan button', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        org: { plan: 'starter', stripe_subscription_id: 'sub_123' },
      }),
    });

    render(<PricingPage />);

    await waitFor(() => {
      const starterBtn = screen.getByTestId('cta-starter');
      expect(starterBtn).toHaveTextContent('Current Plan');
    });
  });

  test('enterprise tier always shows Contact Us mailto link', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 401 });

    render(<PricingPage />);

    await waitFor(() => {
      const enterpriseLink = screen.getByTestId('cta-enterprise');
      expect(enterpriseLink).toHaveAttribute('href', expect.stringContaining('mailto:'));
    });
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run __tests__/components/PricingPage.test.tsx`
Expected: FAIL — current page is a server component with static links, no auth detection

**Step 3: Rewrite pricing page as client component**

Rewrite `app/(public)/pricing/page.tsx` to:
1. Add `'use client'` at top
2. On mount, call `/api/billing` to detect auth state (401 = not logged in)
3. Render CTAs based on auth state:
   - **Not logged in**: `<a href="/signup?plan=X">` (current behavior)
   - **Logged in, free plan**: `<button>` that POSTs to `/api/billing/checkout` with `{ plan }`, then `window.location.href = data.url`
   - **Logged in, same plan**: Show "Current Plan" (disabled)
   - **Logged in, different paid plan**: `<button>` that POSTs to `/api/billing/portal`, then `window.location.href = data.url`
   - **Enterprise**: Always `mailto:` link
4. Add `data-testid="cta-{tierName}"` to each tier's CTA for testing

Key implementation details:
- Move `metadata` export to a separate `layout.tsx` or remove it (client components can't export metadata)
- Keep the existing tier data and FAQ sections unchanged
- Loading state: show the signup links by default (same as unauthenticated), swap to buttons once auth state is known

**Step 4: Run tests to verify they pass**

Run: `npx vitest run __tests__/components/PricingPage.test.tsx`
Expected: All 4 tests PASS

**Step 5: Run full test suite to check for regressions**

Run: `npx vitest run`
Expected: No new failures

**Step 6: Commit**

```bash
git add app/(public)/pricing/page.tsx __tests__/components/PricingPage.test.tsx
git commit -m "feat: pricing page CTAs detect auth state for checkout vs signup"
```

---

## Task 6: Add Success Banner to Billing Page

**Files:**
- Modify: `app/settings/billing/page.tsx`
- Modify: `__tests__/pages/billing.test.tsx`

**Step 1: Write the failing test**

Add to `__tests__/pages/billing.test.tsx`:

```typescript
test('shows success banner when ?success=true is in URL', async () => {
  // Mock useSearchParams to return success=true
  vi.mock('next/navigation', async () => {
    const actual = await vi.importActual('next/navigation');
    return {
      ...actual,
      useRouter: vi.fn(() => ({ push: vi.fn() })),
      usePathname: vi.fn(() => '/settings/billing'),
      useSearchParams: vi.fn(() => new URLSearchParams('success=true')),
    };
  });

  global.fetch = mockFetchResponse({
    org: { plan: 'starter', stripe_subscription_id: 'sub_123' },
    subscription: { status: 'active', current_period_end: null },
    invoices: [],
    usage: {
      ai_proposals_this_month: 0, total_proposals: 0, total_contracts: 0,
      total_reports: 0, total_clients: 0, total_members: 1, total_templates: 0,
    },
    limits: {
      ai_proposals_per_month: 25, max_proposals: 100, max_contracts: 50,
      max_reports: 50, max_clients: 25, max_members: 3, max_templates: Infinity,
    },
  });

  render(<BillingPage />);

  await waitFor(() => {
    expect(screen.getByTestId('success-banner')).toHaveTextContent(/plan upgraded/i);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run __tests__/pages/billing.test.tsx`
Expected: FAIL — no success banner exists yet

**Step 3: Add success banner to billing page**

In `app/settings/billing/page.tsx`:
1. Import `useSearchParams` from `next/navigation`
2. Check for `success=true` param
3. Show a green banner at the top that auto-dismisses after 5 seconds

Add after the hooks block:
```typescript
const searchParams = useSearchParams();
const [showSuccess, setShowSuccess] = useState(searchParams.get('success') === 'true');

useEffect(() => {
  if (showSuccess) {
    const timer = setTimeout(() => setShowSuccess(false), 5000);
    return () => clearTimeout(timer);
  }
}, [showSuccess]);
```

Add before the first `<section>` in the return:
```tsx
{showSuccess && (
  <div
    data-testid="success-banner"
    className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm font-medium"
  >
    Plan upgraded successfully!
  </div>
)}
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run __tests__/pages/billing.test.tsx`
Expected: All 5 tests PASS (4 existing + 1 new)

**Step 5: Commit**

```bash
git add app/settings/billing/page.tsx __tests__/pages/billing.test.tsx
git commit -m "feat: billing page shows success banner after Stripe checkout return"
```

---

## Task 7: Create UpgradePrompt Component

**Files:**
- Create: `components/UpgradePrompt.tsx`
- Create: `__tests__/components/UpgradePrompt.test.tsx`

**Step 1: Write the failing tests**

Create `__tests__/components/UpgradePrompt.test.tsx`:

```typescript
/**
 * UpgradePrompt Component Tests
 */

import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import UpgradePrompt from '@/components/UpgradePrompt';

describe('UpgradePrompt', () => {
  test('renders with resource name and usage counts', () => {
    render(
      <UpgradePrompt resource="AI proposals" current={3} max={3} onDismiss={() => {}} />
    );

    expect(screen.getByText(/3\/3 AI proposals/i)).toBeInTheDocument();
  });

  test('links to /pricing', () => {
    render(
      <UpgradePrompt resource="AI proposals" current={3} max={3} onDismiss={() => {}} />
    );

    const link = screen.getByRole('link', { name: /view plans/i });
    expect(link).toHaveAttribute('href', '/pricing');
  });

  test('can be dismissed', () => {
    const onDismiss = vi.fn();
    render(
      <UpgradePrompt resource="AI proposals" current={3} max={3} onDismiss={onDismiss} />
    );

    fireEvent.click(screen.getByLabelText(/dismiss/i));
    expect(onDismiss).toHaveBeenCalled();
  });

  test('shows "this month" qualifier for monthly resources', () => {
    render(
      <UpgradePrompt resource="AI proposals" current={3} max={3} monthly onDismiss={() => {}} />
    );

    expect(screen.getByText(/this month/i)).toBeInTheDocument();
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run __tests__/components/UpgradePrompt.test.tsx`
Expected: FAIL — component doesn't exist

**Step 3: Create the component**

Create `components/UpgradePrompt.tsx`:

```tsx
'use client';

import Link from 'next/link';
import { X } from 'lucide-react';

interface UpgradePromptProps {
  resource: string;
  current: number;
  max: number;
  monthly?: boolean;
  onDismiss: () => void;
}

export default function UpgradePrompt({ resource, current, max, monthly, onDismiss }: UpgradePromptProps) {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
      <div className="flex-1">
        <p className="text-sm font-medium text-amber-900">
          You&apos;ve used {current}/{max} {resource}{monthly ? ' this month' : ''}
        </p>
        <p className="text-sm text-amber-700 mt-1">
          Upgrade your plan for more capacity.
        </p>
        <Link
          href="/pricing"
          className="inline-block mt-2 text-sm font-semibold text-[var(--navy)] bg-[var(--gold)] px-3 py-1.5 rounded-md hover:bg-[var(--gold-dark)] transition-colors"
        >
          View Plans
        </Link>
      </div>
      <button
        onClick={onDismiss}
        aria-label="Dismiss"
        className="text-amber-400 hover:text-amber-600 transition-colors"
      >
        <X size={16} />
      </button>
    </div>
  );
}
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run __tests__/components/UpgradePrompt.test.tsx`
Expected: All 4 tests PASS

**Step 5: Commit**

```bash
git add components/UpgradePrompt.tsx __tests__/components/UpgradePrompt.test.tsx
git commit -m "feat: add UpgradePrompt component for tier limit nudges"
```

---

## Task 8: Wire UpgradePrompt into ProposalWizard

**Files:**
- Modify: `components/ProposalWizard.tsx`

**Step 1: Identify where generation errors are handled**

Read `components/ProposalWizard.tsx` and find the error handling after the `fetch('/api/generate-proposal')` call. Look for the catch/error block where `isProcessing` is set to `false`.

**Step 2: Add limit_reached detection**

Add state for the upgrade prompt:
```typescript
const [limitError, setLimitError] = useState<{ resource: string; current: number; max: number } | null>(null);
```

In the generate handler, after checking `res.ok`:
```typescript
if (!res.ok) {
  const errorBody = await res.json().catch(() => ({}));
  if (res.status === 403 && errorBody.error === 'limit_reached') {
    setLimitError({
      resource: errorBody.limit === 'ai_proposals' ? 'AI proposals' : errorBody.limit,
      current: errorBody.current,
      max: errorBody.max,
    });
    setIsProcessing(false);
    return;
  }
  // ... existing error handling
}
```

In the JSX, before the generate button or at the top of the generate step:
```tsx
{limitError && (
  <UpgradePrompt
    resource={limitError.resource}
    current={limitError.current}
    max={limitError.max}
    monthly={limitError.resource === 'AI proposals'}
    onDismiss={() => setLimitError(null)}
  />
)}
```

**Step 3: Run full test suite**

Run: `npx vitest run`
Expected: No new failures (existing ProposalWizard tests should still pass)

**Step 4: Commit**

```bash
git add components/ProposalWizard.tsx
git commit -m "feat: show UpgradePrompt in ProposalWizard when limit reached"
```

---

## Task 9: Fix Failing claim_next_job() Test

**Files:**
- Modify: `__tests__/integration/job-pipeline.test.ts`

**Step 1: Investigate the failure**

Read the full test context around line 210-238. The test:
1. Inserts two jobs with a 50ms delay between them
2. Calls `claim_next_job()` RPC
3. Expects to get the first job's ID
4. Gets `null` instead

Possible causes:
- Previous test didn't clean up jobs (leftover `queued` jobs getting claimed first)
- The RPC might be running a different default `p_job_types` array
- The 50ms delay may not be enough for timestamp ordering
- Test isolation: RPC uses `FOR UPDATE SKIP LOCKED` which may conflict across tests

**Step 2: Fix the test**

Most likely fix: ensure cleanup before the test runs, not just after. Add cleanup at the start:
```typescript
// Clean up any leftover queued jobs from other tests
await admin.from('jobs').update({ status: 'completed' }).eq('status', 'queued');
```

Also consider increasing the delay or using explicit ordering verification.

**Step 3: Run the specific test**

Run: `npx vitest run __tests__/integration/job-pipeline.test.ts`
Expected: All tests PASS

**Step 4: Run full suite to confirm no regressions**

Run: `npx vitest run`
Expected: 0 failures

**Step 5: Commit**

```bash
git add __tests__/integration/job-pipeline.test.ts
git commit -m "fix: claim_next_job test cleanup for reliable isolation"
```

---

## Task 10: Stripe E2E Smoke Test Document

**Files:**
- Create: `__tests__/smoke/stripe-e2e.test.ts`

**Step 1: Create the smoke test file**

This is a documented test procedure file — tests are `test.skip()` by default (run manually with `.only` or Playwright later):

```typescript
/**
 * Stripe End-to-End Smoke Tests
 *
 * These document the manual verification procedure for Stripe billing.
 * Run against a local dev server with Stripe CLI forwarding webhooks.
 *
 * Prerequisites:
 * 1. `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
 * 2. `.env.local` has all STRIPE_* vars set
 * 3. Dev server running: `npm run dev`
 *
 * To run: Remove .skip from individual tests, run with `npx vitest run __tests__/smoke/stripe-e2e.test.ts`
 */

import { describe, test } from 'vitest';

describe('Stripe E2E Smoke Tests', () => {
  test.skip('Free user upgrades to Starter via Stripe Checkout', () => {
    /**
     * MANUAL PROCEDURE:
     * 1. Log in as test account (damara@bootsagentai.com / boots2026!)
     * 2. Navigate to /pricing
     * 3. Click "Upgrade Now" on Starter plan
     * 4. On Stripe Checkout page, use test card: 4242 4242 4242 4242
     *    - Expiry: any future date (e.g., 12/30)
     *    - CVC: any 3 digits (e.g., 123)
     *    - Name/address: any values
     * 5. Click "Subscribe"
     * 6. VERIFY: Redirected to /settings/billing?success=true
     * 7. VERIFY: Green "Plan upgraded successfully!" banner shown
     * 8. VERIFY: Plan shows "Starter" with status "active"
     * 9. VERIFY in Supabase: organizations.plan = 'starter' for org 00000000-0000-0000-0000-000000000001
     * 10. VERIFY in Supabase: subscriptions table has new row with status 'active'
     * 11. VERIFY in Supabase: invoices table has new row with amount_cents = 2900
     */
  });

  test.skip('Webhook: checkout.session.completed fires and updates DB', () => {
    /**
     * MANUAL PROCEDURE:
     * 1. Check Stripe CLI terminal — should show event forwarded
     * 2. VERIFY: Response shows 200 { received: true }
     * 3. VERIFY in Supabase: stripe_webhook_events table has the event ID
     * 4. Re-trigger same event: `stripe events resend evt_xxx`
     * 5. VERIFY: Response shows 200 { received: true, skipped: true } (idempotent)
     */
  });

  test.skip('Paid user cancels via Stripe Portal -> downgraded to free', () => {
    /**
     * MANUAL PROCEDURE:
     * 1. Log in as test account (should now be on Starter plan)
     * 2. Navigate to /settings/billing
     * 3. Click "Manage Subscription"
     * 4. In Stripe Portal, click "Cancel plan"
     * 5. Confirm cancellation
     * 6. VERIFY: Redirected back to /settings/billing
     * 7. VERIFY in Supabase: organizations.plan = 'free'
     * 8. VERIFY in Supabase: organizations.stripe_subscription_id = null
     * 9. VERIFY in Supabase: subscriptions.status = 'cancelled'
     */
  });

  test.skip('Free user hits AI proposal limit -> sees upgrade prompt', () => {
    /**
     * MANUAL PROCEDURE:
     * 1. Log in as test account (should now be on free plan after cancellation)
     * 2. Navigate to ProposalWizard
     * 3. Generate 3 AI proposals (use short notes like "Build a website")
     * 4. All 3 should succeed
     * 5. Attempt 4th AI proposal
     * 6. VERIFY: UpgradePrompt appears with "3/3 AI proposals this month"
     * 7. VERIFY: "View Plans" link goes to /pricing
     * 8. VERIFY: Prompt can be dismissed with X button
     */
  });

  test.skip('Webhook idempotency: duplicate event does not create duplicates', () => {
    /**
     * MANUAL PROCEDURE:
     * 1. Find a recent event ID from Stripe CLI output (evt_xxx)
     * 2. Run: `stripe events resend evt_xxx`
     * 3. VERIFY: Response is 200 with { received: true, skipped: true }
     * 4. VERIFY in Supabase: No duplicate rows in subscriptions or invoices tables
     */
  });
});
```

**Step 2: Commit**

```bash
git add __tests__/smoke/stripe-e2e.test.ts
git commit -m "docs: add Stripe E2E smoke test procedures"
```

---

## Task 11: Create Stripe Deployment Checklist

**Files:**
- Create: `docs/STRIPE_DEPLOYMENT.md`

**Step 1: Write the deployment doc**

Create `docs/STRIPE_DEPLOYMENT.md`:

```markdown
# Stripe Deployment Checklist

## Test Mode -> Production Switch

### Pre-Flight
- [ ] All billing tests pass (`npx vitest run`)
- [ ] Smoke tests completed manually in test mode
- [ ] Stripe account verified (business details submitted)

### Stripe Dashboard (Production Mode)
- [ ] Toggle "Test mode" OFF in Stripe Dashboard
- [ ] Create "Starter Plan" product — $29/mo recurring
- [ ] Create "Professional Plan" product — $79/mo recurring
- [ ] Note production Price IDs
- [ ] Create webhook endpoint: `https://boots-proposals.vercel.app/api/webhooks/stripe`
- [ ] Select events: checkout.session.completed, invoice.paid, invoice.payment_failed, customer.subscription.updated, customer.subscription.deleted
- [ ] Note production Webhook Signing Secret

### Vercel Environment Variables
- [ ] `vercel env rm STRIPE_SECRET_KEY production` (remove test key)
- [ ] `vercel env add STRIPE_SECRET_KEY production` → paste `sk_live_...`
- [ ] `vercel env rm STRIPE_WEBHOOK_SECRET production`
- [ ] `vercel env add STRIPE_WEBHOOK_SECRET production` → paste production `whsec_...`
- [ ] `vercel env rm STRIPE_STARTER_PRICE_ID production`
- [ ] `vercel env add STRIPE_STARTER_PRICE_ID production` → paste production price ID
- [ ] `vercel env rm STRIPE_PRO_PRICE_ID production`
- [ ] `vercel env add STRIPE_PRO_PRICE_ID production` → paste production price ID

### Deploy
- [ ] Push to main (auto-deploys to Vercel)
- [ ] Verify deployment succeeds

### Verification
- [ ] Test upgrade with a real card (use a $1 test or refund immediately)
- [ ] Verify webhook fires in Stripe Dashboard → Webhooks → Recent events
- [ ] Verify org plan updated in Supabase
- [ ] Verify invoice created in Supabase
- [ ] Cancel subscription via Stripe Portal
- [ ] Verify downgrade to free in Supabase

### Rollback Plan
- [ ] If anything fails: revert Vercel env vars to test mode keys
- [ ] Vercel instant rollback: dashboard → Deployments → previous → Promote
```

**Step 2: Commit**

```bash
git add docs/STRIPE_DEPLOYMENT.md
git commit -m "docs: add Stripe test-to-production deployment checklist"
```

---

## Task 12: Update BUG_TRACKER.md and MEMORY.md

**Files:**
- Modify: `BUG_TRACKER.md`
- Modify: memory files

**Step 1: Update BUG_TRACKER.md**

Mark BUG-012 and BUG-013 as fixed:
- BUG-012: Status → `fixed`, Date Fixed → `02-16-26`, Phase → `Phase 6C`
- BUG-013: Status → `fixed`, Date Fixed → `02-16-26`, Phase → `Phase 6A`

**Step 2: Run full test suite (final verification)**

Run: `npm test` (app root)
Run: `cd worker && npm test`
Expected: ALL tests pass, 0 failures

**Step 3: Commit**

```bash
git add BUG_TRACKER.md
git commit -m "docs: update BUG_TRACKER — BUG-012 and BUG-013 fixed in Phase 6"
```

---

## Execution Order Summary

| Task | What | Tests Added |
|------|------|-------------|
| 1 | Fix middleware /privacy /terms (BUG-013) | +2 |
| 2 | Fix track PATCH 404 (BUG-012) | +2 |
| 3 | Stripe Dashboard setup (manual) | 0 |
| 4 | Install Stripe CLI + env vars | 0 |
| 5 | Fix pricing page CTAs | +4 |
| 6 | Billing page success banner | +1 |
| 7 | UpgradePrompt component | +4 |
| 8 | Wire UpgradePrompt into ProposalWizard | 0 |
| 9 | Fix failing claim_next_job test | +0 (fix) |
| 10 | Stripe E2E smoke test doc | +5 (skip) |
| 11 | Stripe deployment checklist | 0 |
| 12 | Update BUG_TRACKER + MEMORY | 0 |
| **Total** | | **+13 tests + 5 smoke + 1 fix** |
