# Phase 4: Security Hardening — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix all 10 security findings from the audit to bring the system to enterprise-ready standards.

**Architecture:** Work through findings from highest to lowest severity. Each task is self-contained with its own tests and commit. Create branch `phase4/security-hardening` off `main` (or latest merged branch).

**Tech Stack:** Next.js 16, TypeScript, Supabase (RLS/Storage policies), isomorphic-dompurify, Vitest

---

### Task 1: Replace Regex HTML Sanitizer with isomorphic-dompurify

Server-side HTML sanitization in `lib/sanitize.ts` uses regex — trivially bypassable. Replace with a real parser.

**Files:**
- Modify: `lib/sanitize.ts`
- Test: `__tests__/lib/sanitize.test.ts` (create if doesn't exist, or check `__tests__/unit/lib/` for existing)

**Step 1: Install isomorphic-dompurify**

Run: `npm install isomorphic-dompurify`

**Step 2: Write failing tests for regex bypass vectors**

```typescript
import { sanitizeHtml } from '@/lib/sanitize';

describe('sanitizeHtml', () => {
  it('strips script tags', () => {
    expect(sanitizeHtml('<script>alert(1)</script>')).not.toContain('script');
  });
  it('strips onerror with single quotes', () => {
    expect(sanitizeHtml("<img onerror='alert(1)' src=x>")).not.toContain('onerror');
  });
  it('strips mixed case event handlers', () => {
    expect(sanitizeHtml('<img OnErRoR="alert(1)" src=x>')).not.toContain('OnErRoR');
  });
  it('strips javascript: in href with entity encoding', () => {
    expect(sanitizeHtml('<a href="&#106;avascript:alert(1)">click</a>')).not.toContain('javascript');
  });
  it('preserves safe HTML', () => {
    expect(sanitizeHtml('<strong>bold</strong>')).toContain('<strong>bold</strong>');
  });
});
```

**Step 3: Run tests to verify they fail**

Run: `npx vitest run __tests__/lib/sanitize.test.ts --reporter=verbose`
Expected: At least the single-quote and entity-encoding tests FAIL with current regex sanitizer

**Step 4: Replace implementation**

```typescript
import DOMPurify from 'isomorphic-dompurify';

const PURIFY_CONFIG = {
  ALLOWED_TAGS: ['strong', 'em', 'br', 'span', 'a', 'b', 'i', 'ul', 'ol', 'li', 'p', 'div', 'h3', 'h4'],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
  // Removed 'style' — prevents CSS injection
};

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, PURIFY_CONFIG);
}
```

**Step 5: Run tests to verify they pass**

Run: `npx vitest run __tests__/lib/sanitize.test.ts --reporter=verbose`
Expected: ALL PASS

**Step 6: Update SafeHtml component to remove 'style' from ALLOWED_ATTR**

In `components/SafeHtml.tsx`, remove `'style'` from `ALLOWED_ATTR` to prevent CSS injection. Keep `'class'` since it's controlled by the app.

**Step 7: Run SafeHtml tests**

Run: `npx vitest run __tests__/components/SafeHtml.test.tsx --reporter=verbose`
Expected: PASS (existing tests should still work — they test tag stripping, not style attributes)

**Step 8: Commit**

```bash
git add lib/sanitize.ts components/SafeHtml.tsx __tests__/lib/sanitize.test.ts package.json package-lock.json
git commit -m "security: replace regex HTML sanitizer with isomorphic-dompurify"
```

---

### Task 2: Add Field Allowlists to CRUD PUT Routes

The proposals PUT route passes arbitrary body fields to Supabase. Fix this and check contracts/clients/reports.

**Files:**
- Modify: `app/api/proposals/[id]/route.ts`
- Modify: `app/api/contracts/[id]/route.ts`
- Modify: `app/api/clients/[id]/route.ts`
- Modify: `app/api/reports/[id]/route.ts` (if same pattern)
- Test: `__tests__/api/proposals/update.test.ts` (or existing test file)

**Step 1: Read each PUT route to understand current field handling**

Read the PUT handler in each file. Document which fields each route currently allows.

**Step 2: Write failing test for field injection**

```typescript
it('rejects attempts to set brain_status via PUT', async () => {
  // Mock supabase to capture the update call
  const updateMock = vi.fn().mockReturnValue({ data: {}, error: null });
  // ... setup mock chain

  await PUT(mockRequest({ brain_status: 'completed', title: 'Test' }), { params: { id: 'xxx' } });

  // The update call should NOT include brain_status
  expect(updateMock).toHaveBeenCalledWith(expect.not.objectContaining({ brain_status: expect.anything() }));
});
```

**Step 3: Run test to verify it fails**

Run: `npx vitest run __tests__/api/proposals/ --reporter=verbose`
Expected: FAIL — current code passes all fields through

**Step 4: Add allowlist to proposals PUT**

```typescript
const MUTABLE_FIELDS = [
  'title', 'client_name', 'client_email', 'client_id',
  'notes', 'content', 'services', 'total_amount',
  'proposal_type', 'tone', 'length_preference',
] as const;

// Pick only allowed fields from body
const updateData: Record<string, unknown> = {};
for (const field of MUTABLE_FIELDS) {
  if (body[field] !== undefined) {
    updateData[field] = body[field];
  }
}
```

**Step 5: Repeat for contracts, clients, reports**

Each route gets its own `MUTABLE_FIELDS` array appropriate to its schema.

**Step 6: Run all CRUD tests**

Run: `npx vitest run __tests__/api/ --reporter=verbose`
Expected: PASS

**Step 7: Commit**

```bash
git add app/api/proposals/[id]/route.ts app/api/contracts/[id]/route.ts app/api/clients/[id]/route.ts app/api/reports/[id]/route.ts __tests__/api/
git commit -m "security: add field allowlists to CRUD PUT routes"
```

---

### Task 3: Add Content-Security-Policy Header

**Files:**
- Modify: `next.config.ts`

**Step 1: Add CSP in report-only mode first**

In the `headers()` function in `next.config.ts`, add:

```typescript
{
  key: 'Content-Security-Policy-Report-Only',
  value: [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",  // Next.js needs these
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://gqqzaphchpedaczatonq.supabase.co https://udceylqxhnbvomommdnu.supabase.co",
    "font-src 'self'",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io https://api.stripe.com https://*.fly.dev",
    "frame-src https://js.stripe.com https://hooks.stripe.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '),
},
```

Note: Start with `Content-Security-Policy-Report-Only` so violations are logged but nothing breaks. Switch to `Content-Security-Policy` after verifying in production.

**Step 2: Test locally**

Run: `npm run dev` and open the app. Check browser console for CSP violations. Adjust directives as needed.

**Step 3: Commit**

```bash
git add next.config.ts
git commit -m "security: add Content-Security-Policy header (report-only mode)"
```

---

### Task 4: Add Per-Org Storage Path Isolation

**Files:**
- Migration: `supabase/migrations/` (new migration file)

**Step 1: Check current storage policies**

Run via Supabase MCP: `execute_sql` to list storage policies:
```sql
SELECT policyname, tablename, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'storage';
```

**Step 2: Create migration for path-scoped storage policies**

```sql
-- Drop the overly permissive insert policy
DROP POLICY IF EXISTS "Authenticated users can upload documents" ON storage.objects;

-- New INSERT policy: files must go into {org_id}/ folder
CREATE POLICY "Org-scoped document uploads"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = (SELECT active_org_id()::text)
  );

-- New SELECT policy: users can only read their org's files
CREATE POLICY "Org-scoped document reads"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = (SELECT active_org_id()::text)
  );
```

**Step 3: Apply migration via Supabase MCP**

Use: `apply_migration` with name `add_org_scoped_storage_policies`

**Step 4: Verify upload code uses org_id prefix**

Check all places that upload to storage (likely in frontend components). Ensure the upload path starts with `{orgId}/`.

**Step 5: Commit migration**

```bash
git add supabase/migrations/
git commit -m "security: add per-org storage path isolation policies"
```

---

### Task 5: Document Rate Limiter Limitation

The in-memory rate limiter resets per Vercel instance. Cloudflare handles the primary rate limiting at the edge. The app-level limiter is defense-in-depth.

**Files:**
- Modify: `lib/rate-limit.ts` (add documentation comment)

**Step 1: Add clear documentation**

At the top of `lib/rate-limit.ts`, add:

```typescript
/**
 * In-memory rate limiter — defense-in-depth layer behind Cloudflare edge rate limiting.
 *
 * LIMITATION: On Vercel serverless, each function instance has its own in-memory store.
 * The counter resets on cold starts and is not shared across instances.
 * Primary rate limiting is handled by Cloudflare (see docs/cloudflare-security-setup.md).
 *
 * For enterprise-grade distributed rate limiting, replace with @vercel/kv or Upstash Redis.
 */
```

**Step 2: Commit**

```bash
git add lib/rate-limit.ts
git commit -m "docs: document in-memory rate limiter limitation"
```

---

### Task 6: Add File Size and MIME Type Validation

**Files:**
- Modify: `app/api/extract-text/route.ts`
- Test: `__tests__/api/extract-text.test.ts` (or `__tests__/unit/api/extract-text.test.ts`)

**Step 1: Read the current route handler**

Understand how the file reference is passed (it's a `storage_path`, not a direct upload).

**Step 2: Add size validation**

Since the file is already in Supabase Storage, check its metadata:

```typescript
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// Check file size via storage metadata
const { data: fileInfo } = await supabase.storage
  .from('documents')
  .list(storagePath.split('/').slice(0, -1).join('/'), {
    search: storagePath.split('/').pop(),
  });

if (fileInfo?.[0]?.metadata?.size > MAX_FILE_SIZE) {
  return NextResponse.json(
    { error: 'File too large. Maximum size is 10MB.' },
    { status: 413 },
  );
}
```

**Step 3: Write test for oversized file rejection**

**Step 4: Run tests**

Run: `npx vitest run __tests__/ -- extract-text --reporter=verbose`
Expected: PASS

**Step 5: Commit**

```bash
git add app/api/extract-text/route.ts __tests__/
git commit -m "security: add file size validation to extract-text endpoint"
```

---

### Task 7: Add Role Check to Admin Routes

**Files:**
- Create: `lib/constants.ts`
- Modify: `app/api/admin/ai-usage/route.ts`
- Modify: `app/api/admin/pilot/route.ts`
- Modify: `components/PortalHeader.tsx` (uses hardcoded admin org ID)

**Step 1: Create shared constants file**

```typescript
// lib/constants.ts
export const PLATFORM_ADMIN_ORG_ID = '00000000-0000-0000-0000-000000000001';
```

**Step 2: Update admin routes to check role**

```typescript
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';

if (ctx.orgId !== PLATFORM_ADMIN_ORG_ID || !['owner', 'admin'].includes(ctx.role)) {
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}
```

**Step 3: Update PortalHeader to import from constants**

Replace the hardcoded `PLATFORM_ADMIN_ORG_ID` in `components/PortalHeader.tsx` with the import.

**Step 4: Run admin tests**

Run: `npx vitest run __tests__/ -- admin --reporter=verbose`
Expected: PASS (update test mocks if needed to include `role` in context)

**Step 5: Commit**

```bash
git add lib/constants.ts app/api/admin/ components/PortalHeader.tsx
git commit -m "security: add role check to admin routes, extract shared constant"
```

---

### Task 8: Harden SSRF Protections

**Files:**
- Modify: `app/api/brain/onboard/route.ts`

**Step 1: Add IPv6 private range checks**

```typescript
// Add to BLOCKED_HOSTS or isBlockedUrl():
const IPV6_PRIVATE_PATTERNS = [
  /^::1$/,           // loopback
  /^fe80:/i,         // link-local
  /^f[cd]/i,         // unique local (fc00::/7)
  /^::ffff:(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/i,  // IPv4-mapped
];

// Add octal/hex IP check
const SUSPICIOUS_IP = /^(0x|0\d)/;  // hex or octal notation
if (SUSPICIOUS_IP.test(hostname)) return 'Suspicious IP format';
```

**Step 2: Add DNS resolution check**

```typescript
import { resolve4 } from 'node:dns/promises';

// After URL validation, resolve and check the actual IP
const ips = await resolve4(hostname).catch(() => []);
for (const ip of ips) {
  if (/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|0\.)/.test(ip)) {
    return 'DNS resolves to private IP';
  }
}
```

**Step 3: Write tests for new vectors**

**Step 4: Run tests**

**Step 5: Commit**

```bash
git add app/api/brain/onboard/route.ts
git commit -m "security: harden SSRF protection with IPv6 and DNS rebinding checks"
```

---

### Task 9: Add Audit Logging to CRUD and Admin Routes

**Files:**
- Modify: All proposal/contract/client/report/team/admin route handlers
- No new test files needed — audit logging is fire-and-forget

**Step 1: Add audit log calls to proposal CRUD**

In `app/api/proposals/route.ts` (POST) and `app/api/proposals/[id]/route.ts` (PUT, DELETE):

```typescript
await writeAuditLog({
  orgId: ctx.orgId, userId: ctx.userId,
  action: 'proposal.created',  // or .updated, .deleted
  actorScope: 'user', resourceType: 'proposal', resourceId: data.id,
  metadata: { title: body.title }, request,
});
```

**Step 2: Repeat for contracts, clients, reports, team, admin**

Same pattern for each. Use appropriate action names:
- `contract.created/updated/deleted/published`
- `client.created/updated/deleted`
- `team.member_added/member_removed/role_changed`
- `admin.org_set_test/admin.limit_changed`
- `settings.brain_updated/branding_updated`

**Step 3: Run full test suite to verify nothing breaks**

Run: `npx vitest run --reporter=verbose`
Expected: PASS — audit logging is fire-and-forget, shouldn't affect test behavior

**Step 4: Commit**

```bash
git add app/api/
git commit -m "security: add audit logging to CRUD and admin operations"
```

---

### Task 10: Fix Hardcoded UUIDs

**Files:**
- Already handled: `PLATFORM_ADMIN_ORG_ID` moved to `lib/constants.ts` in Task 7
- Migration: new migration to replace Damara's hardcoded UUID policy

**Step 1: Create migration to replace UUID-based policy**

```sql
-- Replace Damara's personal UUID policy with a role-based one
DROP POLICY IF EXISTS "admin_damara_by_uid" ON public.stripe_webhook_events;
DROP POLICY IF EXISTS "deny_authenticated_and_anon" ON public.stripe_webhook_events;

-- Allow platform admin org owners to view webhook events
CREATE POLICY "platform_admin_webhook_access" ON public.stripe_webhook_events
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM org_members
      WHERE org_members.user_id = auth.uid()
        AND org_members.org_id = '00000000-0000-0000-0000-000000000001'::uuid
        AND org_members.role IN ('owner', 'admin')
    )
  );
```

**Step 2: Apply migration**

Use Supabase MCP `apply_migration` with name `replace_hardcoded_uid_policy`

**Step 3: Commit**

```bash
git add supabase/migrations/
git commit -m "security: replace hardcoded UUID policy with role-based access"
```

---

### Task 11: Final Verification and PR

**Step 1: Run full test suite**

```bash
npm run lint && npm run typecheck && npm test
```
Expected: all green

**Step 2: Run integration tests**

```bash
npm run test:integration
```
Expected: PASS (storage policy changes may need integration test updates)

**Step 3: Push and create PR**

```bash
git push origin phase4/security-hardening
```

Create PR targeting `main` summarizing all 10 security fixes.
