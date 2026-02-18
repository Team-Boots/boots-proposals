# Launch Hardening Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Harden the Boots Proposal System for pilot launch by removing dead template code, adding PDF upload guardrails, setting up monitoring/alerts, and preparing Stripe for live mode.

**Architecture:** Four independent priorities executed sequentially. P1 (templates removal) simplifies the codebase. P2 (PDF guardrails) adds client+server validation with friendly error UX. P3 (monitoring) adds a worker health endpoint and Sentry alert guidance. P4 (Stripe live mode) is an env-var swap checklist — no code changes needed.

**Tech Stack:** Next.js 16, React 19, Supabase, Fly.io worker, Sentry, Stripe

---

## Priority 1: Remove Templates (Dead Code Cleanup)

Templates are unused dead code — a "Load Template" dropdown and "Save as Template" button in ProposalEditor that confuse users. The `templates` table, 3 migrations, 2 API routes, types, and test files all need to go.

### Task 1.1: Create migration to drop the templates table

**Files:**
- Create: `supabase/migrations/016_drop_templates_table.sql`

**Step 1: Write the drop-table migration**

```sql
-- Drop templates table and all related objects
-- Templates feature is removed — proposals are generated via AI conversation, not templates.

-- Drop dependent objects first (added in migrations 012 and 013)
-- These columns/policies were added to the templates table and will be dropped with it.

DROP TABLE IF EXISTS templates CASCADE;
```

**Step 2: Verify migration syntax**

Run: `cat supabase/migrations/016_drop_templates_table.sql`
Expected: The SQL above, no syntax errors.

**Step 3: Commit**

```bash
git add supabase/migrations/016_drop_templates_table.sql
git commit -m "feat: add migration to drop templates table"
```

---

### Task 1.2: Delete template API routes

**Files:**
- Delete: `app/api/templates/route.ts`
- Delete: `app/api/templates/[id]/route.ts`
- Delete: `app/api/templates/[id]/` (directory)
- Delete: `app/api/templates/` (directory)

**Step 1: Remove template API route files**

```bash
rm -rf app/api/templates
```

**Step 2: Verify deletion**

Run: `ls app/api/templates 2>&1`
Expected: "No such file or directory"

**Step 3: Commit**

```bash
git add -A app/api/templates
git commit -m "feat: remove template API routes"
```

---

### Task 1.3: Remove template types from lib/types.ts

**Files:**
- Modify: `lib/types.ts` (lines 340-354)

**Step 1: Remove the template type exports**

Remove these lines from `lib/types.ts`:

```typescript
export const TEMPLATE_TYPES = ['proposal', 'contract', 'report'] as const;
export type TemplateType = (typeof TEMPLATE_TYPES)[number];

export interface TemplateRecord {
  id: string;
  org_id: string;
  name: string;
  description: string;
  type: TemplateType;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}
```

**Step 2: Search for remaining references**

Run: `grep -rn "TemplateRecord\|TEMPLATE_TYPES\|TemplateType" lib/ components/ app/ --include='*.ts' --include='*.tsx'`
Expected: Only hits in `components/ProposalEditor.tsx` (handled in next task)

**Step 3: Commit**

```bash
git add lib/types.ts
git commit -m "feat: remove template types from lib/types.ts"
```

---

### Task 1.4: Remove template UI from ProposalEditor

**Files:**
- Modify: `components/ProposalEditor.tsx`

**Step 1: Remove template import**

In the import line (line 9), remove `TemplateRecord` from the import:

```typescript
// Before:
import type { ProposalData, ProposalRecord, ClientRecord, ProposalImages, TemplateRecord } from '@/lib/types';
// After:
import type { ProposalData, ProposalRecord, ClientRecord, ProposalImages } from '@/lib/types';
```

**Step 2: Remove template state variables**

Remove these lines (around lines 104-105):

```typescript
const [templates, setTemplates] = useState<TemplateRecord[]>([]);
const [savingTemplate, setSavingTemplate] = useState(false);
```

**Step 3: Remove template fetch in useEffect**

Remove the template fetching block (around lines 192-197):

```typescript
fetch('/api/templates?type=proposal')
  .then((r) => r.json())
  .then((data) => {
    if (Array.isArray(data)) setTemplates(data);
  })
  .catch((err) => console.error('Failed to fetch templates:', err));
```

**Step 4: Remove handleSaveAsTemplate function**

Remove the entire `handleSaveAsTemplate` function (around lines 555-577).

**Step 5: Remove handleLoadTemplate function**

Remove the entire `handleLoadTemplate` function (around lines 580+).

**Step 6: Remove template UI elements**

Remove the "Save as Template" button (around line 1185-1186):
```tsx
<button onClick={handleSaveAsTemplate} disabled={savingTemplate} ...>
  {savingTemplate ? <Loader2 ... /> : <BookmarkPlus ... />} Template
</button>
```

Remove the "Load Template" dropdown (around lines 1235-1247):
```tsx
{templates.length > 0 && (
  ...Load Template dropdown...
)}
```

**Step 7: Remove BookmarkPlus import if no longer used**

Check if `BookmarkPlus` is used elsewhere in the file. If not, remove it from the lucide-react import.

**Step 8: Verify no TypeScript errors**

Run: `npx tsc --noEmit 2>&1 | head -30`
Expected: No errors related to templates

**Step 9: Commit**

```bash
git add components/ProposalEditor.tsx
git commit -m "feat: remove template UI from ProposalEditor"
```

---

### Task 1.5: Remove template references from other files

**Files:**
- Modify: Files found by grep that reference templates (check each one)

**Step 1: Search for all remaining template references**

Run: `grep -rn "template" lib/ components/ app/ --include='*.ts' --include='*.tsx' -i | grep -v node_modules | grep -v '.test.'`

For each hit, evaluate:
- If it's a reference to the template feature (API calls, types, etc.) → remove it
- If it's unrelated (e.g., "template literal", HTML template) → leave it

Common files to check:
- `components/ContractEditor.tsx` — may have template load/save similar to ProposalEditor
- `components/ReportEditor.tsx` — same
- `lib/usage.ts` — may count template usage
- `lib/tier-limits.ts` — may have template limits
- `lib/check-limit.ts` — may check template limits
- `components/EmptyState.tsx` — may reference templates in empty state text

**Step 2: Clean up each file as needed**

For each file with template references, remove the template-specific code while preserving the rest.

**Step 3: Verify build**

Run: `npx tsc --noEmit 2>&1 | head -30`
Expected: Clean

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: remove remaining template references across codebase"
```

---

### Task 1.6: Remove template test files

**Files:**
- Delete: `__tests__/api/templates.test.ts`
- Modify: `__tests__/components/ProposalEditor.test.tsx` (remove template-related tests)
- Modify: `__tests__/integration/rls-policies.test.ts` (remove template RLS tests)
- Modify: `__tests__/integration/tenant-isolation.test.ts` (remove template isolation tests)
- Modify: `__tests__/helpers/factories.ts` (remove template factory)
- Modify: `__tests__/helpers/supabase-test-client.ts` (remove template references)
- Modify: `__tests__/lib/usage.test.ts` (remove template usage tests)
- Modify: `__tests__/lib/check-limit.test.ts` (remove template limit tests)
- Modify: `__tests__/lib/tier-limits.test.ts` (remove template tier tests)

**Step 1: Delete the dedicated template test file**

```bash
rm __tests__/api/templates.test.ts
```

**Step 2: Remove template tests from other test files**

For each test file listed above, search for and remove test blocks that reference templates. Use `grep -n "template" <file>` to find them, then remove the relevant `describe`/`it`/`test` blocks.

**Step 3: Run tests**

Run: `npm run test 2>&1 | tail -20`
Expected: All remaining tests pass (template tests removed, no failures)

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: remove template test files and test references"
```

---

### Task 1.7: Run lint and verify clean build

**Step 1: Lint**

Run: `npm run lint 2>&1 | tail -20`
Expected: No template-related lint errors

**Step 2: TypeScript check**

Run: `npx tsc --noEmit 2>&1 | tail -20`
Expected: Clean

**Step 3: Commit any lint fixes**

```bash
git add -A
git commit -m "chore: fix lint after template removal"
```

---

## Priority 2: PDF Upload Guardrails + Error Handling

The PDF upload currently has a 25MB client-side check and basic file extension validation. We need: clearer UI guidance, server-side validation in the API route, file size check on the server, and friendly error messages that funnel users to the AI chat fallback.

### Task 2.1: Reduce max file size and add server-side validation

**Files:**
- Modify: `components/ProposalEditor.tsx` (lines 19-20, update constants)
- Modify: `app/api/extract-text/route.ts` (add server-side checks)

**Step 1: Update client-side max file size to 10MB**

In `components/ProposalEditor.tsx`, change:

```typescript
// Before:
const MAX_FILE_SIZE_MB = 25;
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
// After:
const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
```

**Step 2: Add server-side validation to extract-text API route**

In `app/api/extract-text/route.ts`, after the `storage_path`/`filename` validation (line 16), add:

```typescript
// Validate file extension server-side
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];
const ext = filename.toLowerCase().slice(filename.lastIndexOf('.'));
if (!ALLOWED_EXTENSIONS.includes(ext)) {
  return NextResponse.json(
    { error: `Unsupported file type. Please upload a PDF, DOCX, TXT, or MD file.` },
    { status: 400 }
  );
}

// Validate file size server-side (check storage object metadata)
const supabaseAdmin = await createSupabaseServer();
const { data: fileInfo } = await supabaseAdmin.storage
  .from('documents')
  .list(storage_path.substring(0, storage_path.lastIndexOf('/')), {
    search: storage_path.substring(storage_path.lastIndexOf('/') + 1),
  });

const MAX_SERVER_FILE_SIZE = 10 * 1024 * 1024; // 10MB
if (fileInfo?.[0]?.metadata?.size && fileInfo[0].metadata.size > MAX_SERVER_FILE_SIZE) {
  return NextResponse.json(
    { error: 'File is too large. Maximum file size is 10MB.' },
    { status: 400 }
  );
}
```

**Step 3: Verify no TypeScript errors**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: Clean

**Step 4: Commit**

```bash
git add components/ProposalEditor.tsx app/api/extract-text/route.ts
git commit -m "feat: add server-side file validation for PDF uploads"
```

---

### Task 2.2: Add upload guidance UI to ProposalEditor

**Files:**
- Modify: `components/ProposalEditor.tsx` (the file upload area)

**Step 1: Find the file upload UI area**

Search for the file input / drag-and-drop area in ProposalEditor.tsx. Look for the `<input type="file"` element or the drop zone.

**Step 2: Add guidance text below the upload area**

Add a small help text block near the file upload button/area:

```tsx
<p className="text-xs text-gray-500 mt-1">
  PDF, DOCX, TXT, or MD — max 10MB. Best results with meeting notes, project briefs, or scope documents.
</p>
```

**Step 3: Verify it renders correctly**

Run the dev server and visually confirm the guidance text appears near the upload area.

**Step 4: Commit**

```bash
git add components/ProposalEditor.tsx
git commit -m "feat: add file upload guidance text to ProposalEditor"
```

---

### Task 2.3: Add friendly error messages with AI chat fallback

**Files:**
- Modify: `components/ProposalEditor.tsx` (error handling in processFile function)

**Step 1: Find the error handling in the processFile function**

Look for the catch block in `processFile()` (around line 440-520) and the job polling error handling.

**Step 2: Update error messages to be user-friendly with fallback guidance**

When the file processing fails (either during upload, extract-text job creation, or job completion with error), show a friendly toast:

```typescript
// In the catch block of processFile or when job status === 'failed':
toast.error(
  "We couldn't process this document. Try a shorter file or use our AI chat to describe your project instead.",
  { duration: 8000 }
);
```

Also handle specific error codes from the job result:
- If `error_code === 'timeout'`: "This document is taking too long to process. Try a shorter file or describe your project in the AI chat instead."
- If `error_code === 'unknown'` or generic: "We couldn't process this document. Try a shorter file or use our AI chat to describe your project instead."

**Step 3: Verify error handling works**

Manually test by uploading a very small invalid file or checking that the error toast renders.

**Step 4: Commit**

```bash
git add components/ProposalEditor.tsx
git commit -m "feat: add friendly error messages with AI chat fallback for PDF upload failures"
```

---

### Task 2.4: Add worker-side file size guard

**Files:**
- Modify: `worker/src/handlers/extract-text.ts`

**Step 1: Add file size check after download**

In `worker/src/handlers/extract-text.ts`, after `const arrayBuffer = await fileData.arrayBuffer();` (line 30), add:

```typescript
// Guard: reject files over 10MB even if they got past client/server checks
const MAX_WORKER_FILE_SIZE = 10 * 1024 * 1024;
if (arrayBuffer.byteLength > MAX_WORKER_FILE_SIZE) {
  throw new Error('File is too large to process. Maximum size is 10MB.');
}
```

**Step 2: Verify no TypeScript errors**

Run: `cd worker && npx tsc --noEmit 2>&1 | head -10`
Expected: Clean

**Step 3: Commit**

```bash
git add worker/src/handlers/extract-text.ts
git commit -m "feat: add worker-side file size guard for text extraction"
```

---

## Priority 3: Monitoring & Alerts

Sentry is already capturing errors from both frontend and worker. What's missing: a worker health check endpoint for uptime monitoring, and guidance on configuring Sentry alert rules (manual step in Sentry dashboard).

### Task 3.1: Add health check endpoint to Fly.io worker

**Files:**
- Modify: `worker/src/index.ts`
- Modify: `worker/fly.toml`

**Step 1: Add HTTP health check server to worker**

In `worker/src/index.ts`, add a minimal HTTP server before the `main()` call. Import `http` from Node.js:

```typescript
import { createServer } from 'node:http';

// Health check endpoint for uptime monitoring
const healthServer = createServer((req, res) => {
  if (req.url === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }));
  } else {
    res.writeHead(404);
    res.end();
  }
});

const HEALTH_PORT = parseInt(process.env.PORT || '8080', 10);
healthServer.listen(HEALTH_PORT, () => {
  logger.info('Health check server listening', { port: HEALTH_PORT });
});
```

**Step 2: Update fly.toml to expose the health check**

Add HTTP service and health check configuration to `worker/fly.toml`:

```toml
[[services]]
  internal_port = 8080
  protocol = "tcp"

  [[services.ports]]
    port = 80
    handlers = ["http"]

  [[services.http_checks]]
    interval = "30s"
    timeout = "5s"
    grace_period = "10s"
    method = "GET"
    path = "/health"
```

**Step 3: Verify worker still starts locally**

Run: `cd worker && npm run dev`
Expected: "Health check server listening" log message, worker polls for jobs normally.

Test health endpoint: `curl http://localhost:8080/health`
Expected: `{"status":"ok","timestamp":"..."}`

**Step 4: Commit**

```bash
git add worker/src/index.ts worker/fly.toml
git commit -m "feat: add health check endpoint to Fly.io worker"
```

---

### Task 3.2: Document Sentry alert setup (manual steps)

**Files:**
- Create: `docs/monitoring-setup.md`

**Step 1: Write the monitoring setup guide**

```markdown
# Monitoring & Alerts Setup Guide

## Sentry Alert Rules (Manual — Sentry Dashboard)

1. Go to https://sentry.io → boots-on-the-ground-ai → boots-proposals → Alerts
2. Create alert rule: "High Error Rate"
   - Conditions: When number of events > 10 in 1 hour
   - Action: Send email to damara@bootsagentai.com
3. Create alert rule: "New Issue"
   - Conditions: When a new issue is created
   - Action: Send email to damara@bootsagentai.com
4. Create alert rule: "Worker Crash"
   - Filter: tags.environment = production AND message contains "Worker crashed"
   - Action: Send email to damara@bootsagentai.com

## Uptime Monitoring (Manual — UptimeRobot)

1. Sign up at https://uptimerobot.com (free tier)
2. Add monitor:
   - Type: HTTP(s)
   - URL: https://boots-proposal-worker.fly.dev/health
   - Interval: 5 minutes
   - Alert contact: your phone number (SMS) or email
3. Add second monitor:
   - URL: https://boots-proposals.vercel.app/api/health
   - Same settings

## Stripe Webhook Failure Notifications (Manual — Stripe Dashboard)

1. Go to https://dashboard.stripe.com → Developers → Webhooks
2. Click your webhook endpoint
3. Enable "Send me an email when a webhook endpoint is disabled"
4. Stripe automatically retries failed webhooks and emails you after repeated failures

## What This Covers

| System | Monitor | Alert Method |
|--------|---------|-------------|
| Frontend (Vercel) | Sentry errors | Email |
| Worker (Fly.io) | Sentry errors + health check | Email + SMS |
| Payments (Stripe) | Webhook failures | Email (native) |
| Uptime | UptimeRobot pings /health | Email + SMS |
```

**Step 2: Commit**

```bash
git add docs/monitoring-setup.md
git commit -m "docs: add monitoring and alerts setup guide"
```

---

## Priority 4: Stripe Live Mode (Checklist — No Code Changes)

All Stripe code is already environment-agnostic. Switching to live mode is purely an environment variable swap. This task is a checklist for the human operator.

### Task 4.1: Document Stripe live mode checklist

**Files:**
- Create: `docs/stripe-live-mode-checklist.md`

**Step 1: Write the checklist**

```markdown
# Stripe Live Mode Checklist

## Pre-Flight

- [ ] Stripe account is fully activated (not restricted)
- [ ] Business verification complete in Stripe dashboard
- [ ] Live mode products/prices created (matching test mode structure)

## Environment Variables to Update

Update these in **both** Vercel env vars AND Fly.io secrets:

| Variable | Current (Test) | Replace With |
|----------|---------------|-------------|
| `STRIPE_SECRET_KEY` | `sk_test_...` | `sk_live_...` from Stripe Dashboard → API Keys |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (test) | `whsec_...` (live) — see webhook setup below |
| `STRIPE_STARTER_PRICE_ID` | `price_...` (test) | `price_...` (live) — from Products → Starter plan |
| `STRIPE_PRO_PRICE_ID` | `price_...` (test) | `price_...` (live) — from Products → Professional plan |

### Vercel
```bash
# In Vercel dashboard → Settings → Environment Variables
# Update each variable for Production environment
```

### Fly.io
```bash
fly secrets set STRIPE_SECRET_KEY=sk_live_xxx -a boots-proposal-worker
fly secrets set STRIPE_WEBHOOK_SECRET=whsec_xxx -a boots-proposal-worker
fly secrets set STRIPE_STARTER_PRICE_ID=price_xxx -a boots-proposal-worker
fly secrets set STRIPE_PRO_PRICE_ID=price_xxx -a boots-proposal-worker
```

## Webhook Endpoint Setup

1. Go to Stripe Dashboard → Developers → Webhooks (live mode)
2. Add endpoint: `https://boots-proposals.vercel.app/api/webhooks/stripe`
3. Select events:
   - `checkout.session.completed`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
4. Copy the signing secret → use as `STRIPE_WEBHOOK_SECRET`

## Verification

- [ ] Do ONE real transaction yourself ($0.50 test or real subscription)
- [ ] Confirm: checkout page loads ✓
- [ ] Confirm: payment succeeds ✓
- [ ] Confirm: webhook received (check Stripe dashboard → Webhooks → Recent events) ✓
- [ ] Confirm: org plan updated in Supabase ✓
- [ ] Confirm: billing portal accessible ✓
- [ ] Confirm: cancellation flow works ✓
```

**Step 2: Commit**

```bash
git add docs/stripe-live-mode-checklist.md
git commit -m "docs: add Stripe live mode activation checklist"
```

---

## Summary

| Priority | Tasks | Type | Estimated Steps |
|----------|-------|------|----------------|
| P1: Remove Templates | 1.1–1.7 | Code deletion + migration | ~30 steps |
| P2: PDF Guardrails | 2.1–2.4 | Code changes (client + server + worker) | ~16 steps |
| P3: Monitoring | 3.1–3.2 | Worker health endpoint + docs | ~8 steps |
| P4: Stripe Live | 4.1 | Documentation checklist (manual) | ~2 steps |

**Total: 11 tasks, ~56 bite-sized steps**

**Dependencies:** None between priorities — they can be executed in any order. Recommended order: P1 → P2 → P3 → P4 (P1 simplifies the codebase first).
