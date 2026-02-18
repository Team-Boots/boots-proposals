# Invite Code Gating Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Gate signup to invite-code holders only, with a smart mailto link for lead capture.

**Architecture:** New `invite_codes` table validated atomically inside the existing `/api/auth/signup` route. Frontend adds an invite code field to the signup form with a "Request Access" mailto link. Login page untouched.

**Tech Stack:** Supabase (migration + service-role client), Next.js API route, React client component, Vitest.

---

### Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/015_add_invite_codes.sql`

**Step 1: Create the migration file**

```sql
-- Invite codes table for pilot launch gating
-- check_rls
CREATE TABLE public.invite_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  used_at TIMESTAMPTZ,
  used_by UUID REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ,
  notes TEXT
);

-- Enable RLS
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;

-- Only service_role can read/write invite codes
CREATE POLICY "Service role only" ON public.invite_codes
  FOR ALL USING (auth.role() = 'service_role');

-- Seed pilot invite codes
INSERT INTO public.invite_codes (code, notes) VALUES
  ('BOOTS-PILOT-001', 'Bestie - testing'),
  ('BOOTS-PILOT-002', 'Pilot user 2'),
  ('BOOTS-PILOT-003', 'Pilot user 3'),
  ('BOOTS-PILOT-004', 'Pilot user 4'),
  ('BOOTS-PILOT-005', 'Pilot user 5'),
  ('BOOTS-PILOT-006', 'Pilot user 6'),
  ('BOOTS-PILOT-007', 'Pilot user 7'),
  ('BOOTS-PILOT-008', 'Pilot user 8'),
  ('BOOTS-PILOT-009', 'Pilot user 9'),
  ('BOOTS-PILOT-010', 'Pilot user 10');

-- Index for fast code lookup
CREATE INDEX idx_invite_codes_code ON public.invite_codes(code);
```

**Step 2: Apply migration locally**

Run: `npx supabase db reset`
Expected: Migration applies cleanly, no errors.

**Step 3: Regenerate types**

Run: `npx supabase gen types typescript --local > lib/database.types.ts`
Expected: `invite_codes` table appears in the generated types.

**Step 4: Commit**

```bash
git add supabase/migrations/015_add_invite_codes.sql lib/database.types.ts
git commit -m "feat: add invite_codes table for pilot gating"
```

---

### Task 2: Signup API Route — Invite Code Validation

**Files:**
- Modify: `app/api/auth/signup/route.ts`
- Test: `__tests__/api/auth/signup.test.ts`

**Step 1: Write the failing tests**

Add these tests to `__tests__/api/auth/signup.test.ts`. The existing mock setup needs `supabaseAdmin` added:

```typescript
// Add to the top-level mocks (alongside existing mockSignUp):
const mockSelect = vi.fn();
const mockEq = vi.fn();
const mockIs = vi.fn();
const mockSingle = vi.fn();
const mockUpdate = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: { signUp: mockSignUp },
  })),
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn(() => ({
      select: mockSelect.mockReturnValue({
        eq: mockEq.mockReturnValue({
          is: mockIs.mockReturnValue({
            single: mockSingle,
          }),
        }),
      }),
      update: mockUpdate.mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    })),
  })),
}));
```

Update the existing `makeRequest` helper to include `inviteCode`:

```typescript
function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
```

Add these new tests inside the existing `describe` block:

```typescript
  test('missing invite code returns 422', async () => {
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
      }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/invite code/i);
  });

  test('invalid invite code format returns 422', async () => {
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        inviteCode: 'DROP TABLE users;',
      }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/invite code/i);
  });

  test('nonexistent invite code returns 403', async () => {
    mockSingle.mockResolvedValue({ data: null, error: null });
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        inviteCode: 'FAKE-CODE-999',
      }),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/invalid or expired/i);
  });

  test('already-used invite code returns 403', async () => {
    mockSingle.mockResolvedValue({
      data: { id: 'code-1', code: 'BOOTS-PILOT-001', used_at: '2026-01-01T00:00:00Z', expires_at: null },
      error: null,
    });
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        inviteCode: 'BOOTS-PILOT-001',
      }),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/invalid or expired/i);
  });

  test('expired invite code returns 403', async () => {
    mockSingle.mockResolvedValue({
      data: { id: 'code-2', code: 'BOOTS-PILOT-002', used_at: null, expires_at: '2025-01-01T00:00:00Z' },
      error: null,
    });
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        inviteCode: 'BOOTS-PILOT-002',
      }),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/invalid or expired/i);
  });

  test('valid invite code allows signup and marks code as used', async () => {
    mockSingle.mockResolvedValue({
      data: { id: 'code-3', code: 'BOOTS-PILOT-003', used_at: null, expires_at: null },
      error: null,
    });
    mockSignUp.mockResolvedValue({
      data: { user: { id: 'new-user-1', email: 'pilot@example.com' } },
      error: null,
    });
    const res = await POST(
      makeRequest({
        email: 'pilot@example.com',
        password: 'securepass123',
        fullName: 'Pilot User',
        orgName: 'Pilot Co',
        inviteCode: 'BOOTS-PILOT-003',
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalled();
  });
```

**Step 2: Run tests to verify they fail**

Run: `npm test -- __tests__/api/auth/signup.test.ts`
Expected: New tests FAIL (invite code not implemented yet). Existing tests may also fail due to missing `inviteCode` — that's expected.

**Step 3: Implement invite code validation in the signup route**

Replace the full contents of `app/api/auth/signup/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

const INVITE_CODE_PATTERN = /^[A-Z0-9-]{3,30}$/;

// POST /api/auth/signup — Create account + org (invite code required)
export async function POST(request: NextRequest) {
  // Rate limit: protect against signup abuse
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'signup', RATE_LIMITS.auth);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const { email, password, fullName, orgName, plan, inviteCode } = await request.json();

  // Validate required fields
  if (!email || typeof email !== 'string') {
    return NextResponse.json({ error: 'Email is required' }, { status: 422 });
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    return NextResponse.json(
      { error: 'Password must be at least 8 characters' },
      { status: 422 },
    );
  }
  if (!inviteCode || typeof inviteCode !== 'string') {
    return NextResponse.json({ error: 'Invite code is required' }, { status: 422 });
  }

  const normalizedCode = inviteCode.trim().toUpperCase();
  if (!INVITE_CODE_PATTERN.test(normalizedCode)) {
    return NextResponse.json({ error: 'Invalid invite code format' }, { status: 422 });
  }

  // Validate invite code using service-role client (bypasses RLS)
  const admin = supabaseAdmin();
  const { data: codeRow, error: codeError } = await admin
    .from('invite_codes')
    .select('id, code, used_at, expires_at')
    .eq('code', normalizedCode)
    .is('used_at', null)
    .single();

  if (codeError || !codeRow) {
    return NextResponse.json(
      { error: 'Invalid or expired invite code. Contact us for access.' },
      { status: 403 },
    );
  }

  // Check expiration
  if (codeRow.expires_at && new Date(codeRow.expires_at) < new Date()) {
    return NextResponse.json(
      { error: 'Invalid or expired invite code. Contact us for access.' },
      { status: 403 },
    );
  }

  // Invite code is valid — proceed with signup
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        org_name: orgName,
        ...(plan && { plan }),
      },
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes('already registered')) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Mark invite code as consumed (don't block user if this fails)
  const { error: updateError } = await admin
    .from('invite_codes')
    .update({ used_at: new Date().toISOString(), used_by: data.user?.id })
    .eq('id', codeRow.id);

  if (updateError) {
    console.error('[invite-code] Failed to mark code as used:', updateError);
    // TODO: Log to Sentry — but don't block the user
  }

  // Profile + org creation happens in database trigger
  return NextResponse.json({
    success: true,
    user: { id: data.user?.id, email: data.user?.email },
  });
}
```

**Step 4: Update existing tests to include inviteCode**

The existing passing tests need `inviteCode` added to their request bodies. Update the `valid signup` test and `plan query param` test to include:
```typescript
inviteCode: 'BOOTS-PILOT-001',
```

And ensure `mockSingle` returns a valid unused code for those tests (add to their `beforeEach` or at the top of each test):
```typescript
mockSingle.mockResolvedValue({
  data: { id: 'code-1', code: 'BOOTS-PILOT-001', used_at: null, expires_at: null },
  error: null,
});
```

**Step 5: Run all tests to verify they pass**

Run: `npm test -- __tests__/api/auth/signup.test.ts`
Expected: ALL tests pass (old + new).

**Step 6: Commit**

```bash
git add app/api/auth/signup/route.ts __tests__/api/auth/signup.test.ts
git commit -m "feat: add invite code validation to signup route"
```

---

### Task 3: Signup Form — Invite Code Field + Lead Capture

**Files:**
- Modify: `app/(public)/signup/page.tsx`
- Test: `__tests__/pages/signup.test.tsx` (create if needed)

**Step 1: Write the failing test**

Create `__tests__/pages/signup.test.tsx`:

```typescript
import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));

// Mock brand config
vi.mock('@/config/brand', () => ({
  BRAND: { companyShort: 'Boots' },
}));

import SignupPage from '@/app/(public)/signup/page';

describe('Signup Page', () => {
  test('renders invite code field', () => {
    render(<SignupPage />);
    expect(screen.getByLabelText(/invite code/i)).toBeInTheDocument();
  });

  test('renders Request Access mailto link', () => {
    render(<SignupPage />);
    const link = screen.getByRole('link', { name: /request access/i });
    expect(link).toBeInTheDocument();
    expect(link.getAttribute('href')).toContain('mailto:damara@bootsagentai.com');
  });

  test('invite code field is required', () => {
    render(<SignupPage />);
    const input = screen.getByLabelText(/invite code/i);
    expect(input).toBeRequired();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- __tests__/pages/signup.test.tsx`
Expected: FAIL — no invite code field exists yet.

**Step 3: Modify the signup form**

In `app/(public)/signup/page.tsx`:

Add state:
```typescript
const [inviteCode, setInviteCode] = useState('');
```

Add `inviteCode` to the fetch body in `handleSubmit`:
```typescript
body: JSON.stringify({
  email,
  password,
  fullName,
  orgName: orgName || `${fullName}'s Org`,
  inviteCode,
}),
```

Add this as the FIRST field inside the `<form>`, before the Full Name field:

```tsx
<div>
  <label htmlFor="inviteCode" className="block text-sm font-medium text-gray-700 mb-1">
    Invite Code
  </label>
  <input
    id="inviteCode"
    type="text"
    required
    value={inviteCode}
    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors uppercase tracking-wider"
    placeholder="BOOTS-PILOT-XXX"
  />
  <p className="mt-1.5 text-xs text-gray-400">
    Boots Portal is in private pilot. Don&apos;t have a code?{' '}
    <a
      href={`mailto:damara@bootsagentai.com?subject=${encodeURIComponent('Boots Portal Access Request')}&body=${encodeURIComponent(`Hi! I'd like access to Boots Portal.\n\nName: ${fullName}\nEmail: ${email}`)}`}
      className="text-[var(--gold-dark)] hover:underline font-medium"
    >
      Request Access &rarr;
    </a>
  </p>
</div>
```

**Step 4: Run tests to verify they pass**

Run: `npm test -- __tests__/pages/signup.test.tsx`
Expected: ALL 3 tests pass.

**Step 5: Commit**

```bash
git add app/(public)/signup/page.tsx __tests__/pages/signup.test.tsx
git commit -m "feat: add invite code field and Request Access link to signup form"
```

---

### Task 4: Verify Login Page Unchanged + Full Test Suite

**Files:**
- Test: `__tests__/pages/login-no-invite.test.tsx` (create)

**Step 1: Write a guard test**

Create `__tests__/pages/login-no-invite.test.tsx`:

```typescript
import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@supabase/ssr', () => ({
  createBrowserClient: vi.fn(() => ({
    auth: {
      signInWithPassword: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  })),
}));

vi.mock('@/config/brand', () => ({
  BRAND: { companyShort: 'Boots' },
}));

import LoginPage from '@/app/(public)/login/page';

describe('Login Page', () => {
  test('does NOT have an invite code field', () => {
    render(<LoginPage />);
    expect(screen.queryByLabelText(/invite code/i)).not.toBeInTheDocument();
  });
});
```

**Step 2: Run that test**

Run: `npm test -- __tests__/pages/login-no-invite.test.tsx`
Expected: PASS — login page has no invite code field.

**Step 3: Run the full test suite**

Run: `npm test`
Expected: All tests pass. Note any failures and fix.

**Step 4: Run lint**

Run: `npm run lint`
Expected: No errors.

**Step 5: Commit**

```bash
git add __tests__/pages/login-no-invite.test.tsx
git commit -m "test: add guard test confirming login page has no invite code"
```

---

### Task 5: Apply Migration to Production Supabase

**Step 1: Apply migration via Supabase MCP**

Use the Supabase MCP `apply_migration` tool to push `015_add_invite_codes.sql` to production.

**Step 2: Verify seed data**

Run SQL via Supabase MCP: `SELECT code, used_at FROM invite_codes ORDER BY code;`
Expected: 10 rows, all with `used_at = NULL`.

**Step 3: Final commit with all changes**

Verify `git status` is clean. If any uncommitted changes remain, commit them.

Push: `git push origin main` (triggers Vercel auto-deploy).

---

### Summary

| Task | Tests | Files |
|------|-------|-------|
| 1. Migration | — | 1 create, 1 regen |
| 2. API route | 6 new | 1 modify, 1 modify |
| 3. Signup form | 3 new | 1 modify, 1 create |
| 4. Guard tests | 1 new | 1 create |
| 5. Deploy | — | — |
| **Total** | **10 new tests** | **2 create, 3 modify** |
