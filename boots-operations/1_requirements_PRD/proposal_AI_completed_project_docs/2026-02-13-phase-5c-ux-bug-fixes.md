# Phase 5C: UX Bug Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix 4 UX bugs (BUG-008 through BUG-011) and the billing checkout redirect issue found during Phase 4 production testing.

**Architecture:** All changes are frontend/API — no database migrations needed. Each bug is an independent fix. TDD for each: write failing test, implement fix, verify green.

**Tech Stack:** Next.js App Router, React, Vitest, @testing-library/react, @supabase/ssr

---

## Task 1: Fix Navigation Order — BUG-010

**Files:**
- Modify: `components/PortalHeader.tsx:95-111` (reorder 5 nav buttons)
- Modify: `__tests__/components/PortalHeader.test.tsx` (add 1 test)

### Step 1: Write the failing test

Add to `__tests__/components/PortalHeader.test.tsx` inside the existing `describe('PortalHeader')` block (after the "plan badge" test):

```tsx
test('nav buttons render in correct order: Services, Clients, Proposals, Contracts, Reports', () => {
  render(<PortalHeader userName="John Doe" plan="free" activeTab="proposals" />);

  const nav = screen.getAllByRole('button').filter((btn) =>
    ['Services', 'Clients', 'Proposals', 'Contracts', 'Reports'].includes(btn.textContent || '')
  );
  expect(nav.map((b) => b.textContent)).toEqual([
    'Services', 'Clients', 'Proposals', 'Contracts', 'Reports',
  ]);
});
```

### Step 2: Run test to verify it fails

Run: `npm test -- --reporter=verbose __tests__/components/PortalHeader.test.tsx`
Expected: FAIL — current order is Clients, Proposals, Contracts, Reports, Services

### Step 3: Implement the fix

In `components/PortalHeader.tsx` lines 95-111, reorder the buttons:

**Before:**
```tsx
<button onClick={() => router.push('/clients')} className={tabClass('clients')}>Clients</button>
<button onClick={() => router.push('/proposals')} className={tabClass('proposals')}>Proposals</button>
<button onClick={() => router.push('/contracts')} className={tabClass('contracts')}>Contracts</button>
<button onClick={() => router.push('/reports')} className={tabClass('reports')}>Reports</button>
<button onClick={() => router.push('/services')} className={tabClass('services')}>Services</button>
```

**After:**
```tsx
<button onClick={() => router.push('/services')} className={tabClass('services')}>Services</button>
<button onClick={() => router.push('/clients')} className={tabClass('clients')}>Clients</button>
<button onClick={() => router.push('/proposals')} className={tabClass('proposals')}>Proposals</button>
<button onClick={() => router.push('/contracts')} className={tabClass('contracts')}>Contracts</button>
<button onClick={() => router.push('/reports')} className={tabClass('reports')}>Reports</button>
```

### Step 4: Run test to verify it passes

Run: `npm test -- --reporter=verbose __tests__/components/PortalHeader.test.tsx`
Expected: 7 tests PASS (6 existing + 1 new)

### Step 5: Commit

```bash
git add components/PortalHeader.tsx __tests__/components/PortalHeader.test.tsx
git commit -m "fix(BUG-010): reorder nav to Services > Clients > Proposals > Contracts > Reports"
```

---

## Task 2: Fix Post-Signup Email Verification Redirect — BUG-011

**Files:**
- Modify: `app/auth/callback/route.ts` (change redirect target)
- Modify: `app/(public)/login/page.tsx` (add verified banner)
- Create: `__tests__/unit/api/auth-callback.test.ts` (3 tests)

### Step 1: Write the failing tests

Create `__tests__/unit/api/auth-callback.test.ts`:

```ts
/**
 * API Tests: /auth/callback
 *
 * Tests the email verification callback redirect behavior.
 * Mocks @/lib/supabase createSupabaseServer for auth code exchange.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

const mockExchangeCode = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: {
      exchangeCodeForSession: mockExchangeCode,
    },
  })),
}));

import { GET } from '@/app/auth/callback/route';

describe('GET /auth/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('valid code exchanges session and redirects to /login?verified=true', async () => {
    mockExchangeCode.mockResolvedValue({ error: null });

    const url = 'http://localhost:3000/auth/callback?code=abc123';
    const request = new Request(url);
    const res = await GET(request as any);

    expect(mockExchangeCode).toHaveBeenCalledWith('abc123');
    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/login?verified=true');
  });

  test('missing code redirects to /login without verified param', async () => {
    const url = 'http://localhost:3000/auth/callback';
    const request = new Request(url);
    const res = await GET(request as any);

    expect(mockExchangeCode).not.toHaveBeenCalled();
    expect(res.status).toBe(307);
    const location = res.headers.get('Location')!;
    expect(location).toContain('/login');
    expect(location).not.toContain('verified=true');
  });

  test('failed code exchange still redirects to /login', async () => {
    mockExchangeCode.mockResolvedValue({ error: { message: 'Invalid code' } });

    const url = 'http://localhost:3000/auth/callback?code=bad';
    const request = new Request(url);
    const res = await GET(request as any);

    expect(res.status).toBe(307);
    const location = res.headers.get('Location')!;
    expect(location).toContain('/login');
    expect(location).not.toContain('verified=true');
  });
});
```

### Step 2: Run test to verify it fails

Run: `npm test -- --reporter=verbose __tests__/unit/api/auth-callback.test.ts`
Expected: FAIL — test 1 fails (redirects to /proposals, not /login?verified=true), tests 2-3 fail similarly

### Step 3: Implement the callback fix

Replace `app/auth/callback/route.ts` entirely:

```ts
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(`${origin}/login?verified=true`);
    }
  }

  // No code or exchange failed — send to plain login
  return NextResponse.redirect(`${origin}/login`);
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- --reporter=verbose __tests__/unit/api/auth-callback.test.ts`
Expected: 3 tests PASS

### Step 5: Implement the login page verified banner

In `app/(public)/login/page.tsx`, add `useSearchParams` and a banner:

After the existing imports, add:
```tsx
import { useSearchParams } from 'next/navigation';
```

Inside the component, after the existing state hooks (line 12), add:
```tsx
const searchParams = useSearchParams();
const verified = searchParams.get('verified') === 'true';
```

After the opening `<div className="text-center mb-8">` section (after line 51 `</p>`), add:
```tsx
{verified && (
  <div className="mt-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg border border-green-200" data-testid="verified-banner">
    Email verified! Please sign in.
  </div>
)}
```

**Note:** The `useSearchParams()` hook requires wrapping in `<Suspense>` in Next.js App Router. Wrap the login form in a Suspense boundary. The simplest approach: extract the form into an inner component, keep the page component as a Suspense wrapper.

Alternative (simpler): Use `window.location.search` instead of `useSearchParams` to avoid Suspense:

```tsx
const [verified, setVerified] = useState(false);

useEffect(() => {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    setVerified(params.get('verified') === 'true');
  }
}, []);
```

This avoids the Suspense requirement entirely.

### Step 6: Commit

```bash
git add app/auth/callback/route.ts app/(public)/login/page.tsx __tests__/unit/api/auth-callback.test.ts
git commit -m "fix(BUG-011): redirect email verification to /login?verified=true with success banner"
```

---

## Task 3: Fix Billing Checkout Redirect — 5C-5

**Files:**
- Modify: `app/api/billing/checkout/route.ts:51` (fix `cancel_url`)
- Create: `__tests__/unit/api/billing-checkout.test.ts` (3 tests)

### Step 1: Write the failing tests

Create `__tests__/unit/api/billing-checkout.test.ts`:

```ts
/**
 * API Tests: /api/billing/checkout
 *
 * Tests checkout session URL configuration.
 * Mocks requireSession, createSupabaseServer, and stripe.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// ── Mocks ──────────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: () => mockRequireSession(),
}));

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => createChain({
      data: { id: 'org-1', name: 'Test Org', plan: 'free', stripe_customer_id: null, stripe_subscription_id: null },
    })),
  })),
}));

const mockCheckoutCreate = vi.fn();
vi.mock('@/lib/stripe', () => ({
  stripe: () => ({
    checkout: {
      sessions: {
        create: mockCheckoutCreate,
      },
    },
  }),
  getStripePriceId: vi.fn(() => 'price_starter'),
  createOrGetStripeCustomer: vi.fn(async () => 'cus_test123'),
}));

import { POST } from '@/app/api/billing/checkout/route';

describe('POST /api/billing/checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_APP_URL = 'https://boots-proposals.vercel.app';
    mockRequireSession.mockResolvedValue({ userId: 'u-1', orgId: 'org-1' });
    mockCheckoutCreate.mockResolvedValue({ url: 'https://checkout.stripe.com/session_123' });
  });

  test('success_url points to /settings/billing', async () => {
    const request = new Request('http://localhost:3000/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: 'starter' }),
    });

    await POST(request as any);

    const createCall = mockCheckoutCreate.mock.calls[0][0];
    expect(createCall.success_url).toContain('/settings/billing');
  });

  test('cancel_url points to /settings/billing', async () => {
    const request = new Request('http://localhost:3000/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: 'starter' }),
    });

    await POST(request as any);

    const createCall = mockCheckoutCreate.mock.calls[0][0];
    expect(createCall.cancel_url).toContain('/settings/billing');
  });

  test('free plan user can initiate checkout and gets URL back', async () => {
    const request = new Request('http://localhost:3000/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: 'starter' }),
    });

    const res = await POST(request as any);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.url).toBe('https://checkout.stripe.com/session_123');
  });
});
```

### Step 2: Run test to verify it fails

Run: `npm test -- --reporter=verbose __tests__/unit/api/billing-checkout.test.ts`
Expected: FAIL — test 2 fails (`cancel_url` currently points to `/pricing`, not `/settings/billing`)

### Step 3: Implement the fix

In `app/api/billing/checkout/route.ts` line 51, change:

```ts
cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pricing`,
```

to:

```ts
cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings/billing`,
```

### Step 4: Run test to verify it passes

Run: `npm test -- --reporter=verbose __tests__/unit/api/billing-checkout.test.ts`
Expected: 3 tests PASS

### Step 5: Commit

```bash
git add app/api/billing/checkout/route.ts __tests__/unit/api/billing-checkout.test.ts
git commit -m "fix: billing checkout cancel_url now returns to /settings/billing"
```

---

## Task 4: Fix Client Creation in ProposalWizard — BUG-008

**Files:**
- Modify: `components/ProposalWizard.tsx` (add "Create New Client" option in Step 2 dropdown)
- Modify: `__tests__/components/ProposalWizard.test.tsx` (add 2 tests)

### Step 1: Write the failing tests

Add to `__tests__/components/ProposalWizard.test.tsx` inside the existing `describe('ProposalWizard')` block:

```tsx
test('step 2 shows "Create new client" option when typing a name with no matches', async () => {
  render(<ProposalWizard {...defaultProps} />);

  // Navigate to step 2
  fireEvent.click(screen.getByText('Answer a few questions'));
  fireEvent.click(screen.getByText('Web Application'));
  fireEvent.click(screen.getByText('Continue'));

  await waitFor(() => {
    expect(mockFetch).toHaveBeenCalledWith('/api/clients');
  });

  const searchInput = screen.getByPlaceholderText('Search existing clients or type a new name...');
  fireEvent.change(searchInput, { target: { value: 'New Corp' } });
  fireEvent.focus(searchInput);

  await waitFor(() => {
    expect(screen.getByText(/Create "New Corp"/)).toBeInTheDocument();
  });
});

test('clicking "Create new client" calls POST /api/clients and sets clientId', async () => {
  const createResponse = { id: 'c-new', name: 'New Corp', org_id: 'org-1' };
  mockFetch
    .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockClients) }) // GET /api/clients
    .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(createResponse) }); // POST /api/clients

  render(<ProposalWizard {...defaultProps} />);

  fireEvent.click(screen.getByText('Answer a few questions'));
  fireEvent.click(screen.getByText('Web Application'));
  fireEvent.click(screen.getByText('Continue'));

  await waitFor(() => {
    expect(mockFetch).toHaveBeenCalledWith('/api/clients');
  });

  const searchInput = screen.getByPlaceholderText('Search existing clients or type a new name...');
  fireEvent.change(searchInput, { target: { value: 'New Corp' } });
  fireEvent.focus(searchInput);

  await waitFor(() => {
    expect(screen.getByText(/Create "New Corp"/)).toBeInTheDocument();
  });

  fireEvent.click(screen.getByText(/Create "New Corp"/));

  await waitFor(() => {
    expect(mockFetch).toHaveBeenCalledWith('/api/clients', expect.objectContaining({
      method: 'POST',
    }));
  });
});
```

### Step 2: Run test to verify it fails

Run: `npm test -- --reporter=verbose __tests__/components/ProposalWizard.test.tsx`
Expected: FAIL — no "Create new client" button exists

### Step 3: Implement the fix

In `components/ProposalWizard.tsx`, modify the Step 2 client search section (around line 234).

After the existing client list dropdown `{filteredClients.map(...)}`, add a "Create new client" button inside the dropdown div. Also add it when `filteredClients.length === 0` and `clientSearch` is non-empty.

The logic:
1. Show filtered existing clients in dropdown
2. Below existing matches (or when no matches), show a "Create New Corp" button if `clientSearch` is a non-empty string that doesn't exactly match an existing client
3. On click: POST to `/api/clients` with `{ name: clientSearch }`, get back the new client, set `wizardData.clientId` and `wizardData.clientName`, close dropdown

Add a `creatingClient` state near the other states:
```tsx
const [creatingClient, setCreatingClient] = useState(false);
```

Add the create function:
```tsx
async function handleCreateClient() {
  if (!clientSearch.trim()) return;
  setCreatingClient(true);
  try {
    const res = await fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: clientSearch.trim() }),
    });
    if (res.ok) {
      const newClient = await res.json();
      setWizardData((d) => ({ ...d, clientName: newClient.name, clientId: newClient.id }));
      setClientSearch('');
      setShowClientDropdown(false);
    }
  } finally {
    setCreatingClient(false);
  }
}
```

Replace the dropdown section (lines 234-251) with:

```tsx
{showClientDropdown && clientSearch && (
  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl max-h-40 overflow-y-auto">
    {filteredClients.map((client) => (
      <button
        key={client.id}
        onClick={() => {
          setWizardData((d) => ({ ...d, clientName: client.name, clientId: client.id }));
          setClientSearch('');
          setShowClientDropdown(false);
        }}
        className="w-full text-left px-4 py-2.5 text-sm text-gray-900 hover:bg-gray-50 transition-colors"
      >
        {client.name}
        {client.location && <span className="text-gray-400 ml-2">{client.location}</span>}
      </button>
    ))}
    {!filteredClients.some((c) => c.name.toLowerCase() === clientSearch.toLowerCase()) && (
      <button
        onClick={handleCreateClient}
        disabled={creatingClient}
        className="w-full text-left px-4 py-2.5 text-sm text-[var(--gold-dark)] hover:bg-amber-50 transition-colors border-t border-gray-100 font-medium"
      >
        {creatingClient ? 'Creating...' : `Create "${clientSearch.trim()}"`}
      </button>
    )}
  </div>
)}
```

### Step 4: Run test to verify it passes

Run: `npm test -- --reporter=verbose __tests__/components/ProposalWizard.test.tsx`
Expected: 10 tests PASS (8 existing + 2 new)

### Step 5: Commit

```bash
git add components/ProposalWizard.tsx __tests__/components/ProposalWizard.test.tsx
git commit -m "fix(BUG-008): ProposalWizard 'Create new client' persists to database"
```

---

## Task 5: Make Service Category Optional + "+Add Service" in Client Form — BUG-009

**Files:**
- Modify: `app/clients/[id]/page.tsx` (update service select UX, add +Add Service button)
- Create: `__tests__/pages/client-editor.test.tsx` (3 tests)

### Step 1: Write the failing tests

Create `__tests__/pages/client-editor.test.tsx`:

```tsx
/**
 * Page Tests: /clients/[id] (Client Editor)
 *
 * Tests the client form behavior: service category optional, +Add Service button.
 * Mocks global.fetch for /api/services and /api/clients.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// Mock next/navigation
const mockRouterPush = vi.fn();
const mockRouterReplace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockRouterPush, replace: mockRouterReplace }),
  useParams: () => ({ id: 'new' }),
}));

const mockFetch = vi.fn();

import ClientEditorPage from '@/app/clients/[id]/page';

describe('Client Editor — New Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    // Default: empty services list, successful client save
    mockFetch.mockImplementation((url: string, opts?: RequestInit) => {
      if (url === '/api/services') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url === '/api/clients' && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'c-new' }) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });
    global.fetch = mockFetch;
  });

  test('client can be saved without selecting a service category', async () => {
    render(<ClientEditorPage />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Client or business name')).toBeInTheDocument();
    });

    // Fill only name, leave service_category empty
    fireEvent.change(screen.getByPlaceholderText('Client or business name'), {
      target: { value: 'Test Client' },
    });

    // Click save
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/clients', expect.objectContaining({
        method: 'POST',
      }));
    });

    // Verify the posted body has service_category as empty string
    const postCall = mockFetch.mock.calls.find(
      (c: any[]) => c[0] === '/api/clients' && c[1]?.method === 'POST'
    );
    const body = JSON.parse(postCall![1].body);
    expect(body.service_category).toBe('');
  });

  test('service select label says "Service Category (optional)"', async () => {
    render(<ClientEditorPage />);

    await waitFor(() => {
      expect(screen.getByText(/Service Category/)).toBeInTheDocument();
    });

    expect(screen.getByText(/optional/i)).toBeInTheDocument();
  });

  test('+Add Service button is visible next to service dropdown', async () => {
    render(<ClientEditorPage />);

    await waitFor(() => {
      expect(screen.getByText(/Service Category/)).toBeInTheDocument();
    });

    expect(screen.getByTestId('add-service-btn')).toBeInTheDocument();
  });
});
```

### Step 2: Run test to verify it fails

Run: `npm test -- --reporter=verbose __tests__/pages/client-editor.test.tsx`
Expected: FAIL — no "(optional)" label, no `add-service-btn` testid

### Step 3: Implement the fix

In `app/clients/[id]/page.tsx`:

**Add state for inline service creation** (after the existing states near line 47):
```tsx
const [showAddService, setShowAddService] = useState(false);
const [newServiceName, setNewServiceName] = useState('');
const [addingService, setAddingService] = useState(false);
```

**Add the service creation handler** (before handleSave):
```tsx
async function handleAddService() {
  if (!newServiceName.trim()) return;
  setAddingService(true);
  try {
    const res = await fetch('/api/services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newServiceName.trim(), active: true }),
    });
    if (res.ok) {
      const created = await res.json();
      setServices((prev) => [...prev, created]);
      setForm((prev) => ({ ...prev, service_category: created.name }));
      setNewServiceName('');
      setShowAddService(false);
    }
  } finally {
    setAddingService(false);
  }
}
```

**Replace the Service Category section** (lines 183-191) with:

```tsx
<div>
  <label className={labelClass}>Service Category <span className="text-gray-400 font-normal">(optional)</span></label>
  <div className="flex gap-2">
    <select className={`${inputClass} flex-1`} value={form.service_category} onChange={(e) => setForm({ ...form, service_category: e.target.value })}>
      <option value="">None</option>
      {services.map((s) => (
        <option key={s.id} value={s.name}>{s.name}</option>
      ))}
    </select>
    <button
      type="button"
      onClick={() => setShowAddService(!showAddService)}
      className="px-3 py-2 text-sm font-medium text-[var(--gold-dark)] border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap"
      data-testid="add-service-btn"
    >
      + Service
    </button>
  </div>
  {showAddService && (
    <div className="flex gap-2 mt-2">
      <input
        type="text"
        value={newServiceName}
        onChange={(e) => setNewServiceName(e.target.value)}
        placeholder="New service name..."
        className={`${inputClass} flex-1`}
        data-testid="new-service-input"
      />
      <button
        type="button"
        onClick={handleAddService}
        disabled={addingService || !newServiceName.trim()}
        className="px-3 py-2 text-sm font-medium text-white bg-[var(--navy)] rounded-lg hover:bg-[var(--navy)]/90 transition-colors disabled:opacity-50"
        data-testid="save-service-btn"
      >
        {addingService ? '...' : 'Add'}
      </button>
    </div>
  )}
</div>
```

### Step 4: Run test to verify it passes

Run: `npm test -- --reporter=verbose __tests__/pages/client-editor.test.tsx`
Expected: 3 tests PASS

### Step 5: Commit

```bash
git add app/clients/[id]/page.tsx __tests__/pages/client-editor.test.tsx
git commit -m "fix(BUG-009): service category optional, +Add Service button in client form"
```

---

## Task 6: Full Regression + Documentation

### Step 1: Run all tests

```bash
cd worker && npm test -- --reporter=verbose
cd .. && npm test -- --reporter=verbose
```

Expected: 69 worker + 275 app = **344 total** (335 existing + 9 new: 1 PortalHeader + 3 auth-callback + 3 billing-checkout + 2 ProposalWizard)

Wait — let me recount the 5C tests from the PRD:
- Task 1: +1 test (nav order) in PortalHeader.test.tsx
- Task 2: +3 tests (auth-callback.test.ts)
- Task 3: +3 tests (billing-checkout.test.ts)
- Task 4: +2 tests (ProposalWizard.test.tsx)
- Task 5: +3 tests (client-editor.test.tsx)

Total new: **12 tests**. New total: 335 + 12 = **347 tests**.

### Step 2: Update BUG_TRACKER.md

Mark BUG-008, BUG-009, BUG-010, BUG-011 as `fixed` with date and phase.

### Step 3: Update TESTING_STRATEGY.md

Update test counts:
- Total: 335 → 347
- Component Tests: 46 → 49 (+1 PortalHeader, +2 ProposalWizard)
- API Unit Tests: 64 → 70 (+3 auth-callback, +3 billing-checkout)
- Page Tests: 12 → 15 (+3 client-editor)

Add new test file entries.

### Step 4: Update MEMORY.md

Add Phase 5C entry with what was fixed and test count.

### Step 5: Final commit

```bash
git add BUG_TRACKER.md __tests__/TESTING_STRATEGY.md
git commit -m "docs: update bug tracker and test inventory for Phase 5C"
```

---

## Verification Checklist (Production)

After deploy:
- [ ] Nav order: Services > Clients > Proposals > Contracts > Reports
- [ ] Create new client in ProposalWizard, verify it persists
- [ ] Create client without services, verify it saves
- [ ] "+Add Service" button in client form works
- [ ] Email verification redirects to /login?verified=true with green banner
- [ ] Billing checkout cancel returns to /settings/billing

---

## Summary

| Task | Bug | Files Changed | New Tests |
|------|-----|---------------|-----------|
| 1 | BUG-010 | PortalHeader.tsx | 1 |
| 2 | BUG-011 | auth/callback/route.ts, login/page.tsx | 3 |
| 3 | 5C-5 | billing/checkout/route.ts | 3 |
| 4 | BUG-008 | ProposalWizard.tsx | 2 |
| 5 | BUG-009 | clients/[id]/page.tsx | 3 |
| 6 | — | Docs (BUG_TRACKER, TESTING_STRATEGY) | 0 |
| **Total** | **5 fixes** | **8 files** | **12 tests** |
