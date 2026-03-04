# Boots Proposals — Enterprise Audit Log Implementation PRD

> **For Claude Code:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task.
>
> **Goal:** Add enterprise-grade runtime audit logging to Boots Proposals, covering kill switches, AI generation, authentication, and Stripe billing events.
>
> **Architecture:** Upgrade the existing `audit_log` table (migration 002), create reusable helper functions for both Vercel API and Fly.io worker, then wire audit writes into 4 event categories.
>
> **Tech Stack:** Next.js 16 (App Router), Supabase (PostgreSQL + RLS), Fly.io worker, Stripe webhooks, Vitest
>
> **Context:** This is Item 2 of 5 on the enterprise readiness roadmap. Kill switches already work (3-level hierarchy). The `audit_log` table exists but is empty. After this ships, the `/security` landing page content becomes accurate.

---

## Current State Assessment

### What EXISTS and WORKS:
- `audit_log` table created in migration 002 with columns: id, org_id, user_id, action, resource_type, resource_id, metadata (jsonb), ip_address, created_at
- RLS policy in migration 004: admin-only SELECT scoped to active org
- Indexes on: org_id, created_at DESC, (resource_type, resource_id)
- 3-level kill switch hierarchy: global (system_settings), org (organizations.ai_enabled), job (jobs.status = 'cancelled')
- Worker checks all 3 levels before every job in `worker/src/kill-switch.ts`
- Structured logging via `worker/src/logger.ts`

### What is MISSING:
- `audit_log` table has zero rows — nothing writes to it
- No `actor_scope` column (can't distinguish user vs system vs worker vs stripe)
- No `user_agent` column
- No `session_id` column
- `org_id` is NOT NULL — blocks logging system-level events like failed logins
- No helper functions for writing audit logs
- No `getActiveKillSwitchLevel()` function to identify which switch fired
- No audit writes in any API route or worker code

---

## Phase A — Upgrade the audit_log Table

**Migration number:** 024 (latest was 023_pilot_control.sql)

### Task A.1: Create migration file

**File:** `supabase/migrations/024_enhance_audit_log.sql`

```sql
-- ============================================================
-- MIGRATION 024: Enhance audit_log for enterprise audit trails
-- ============================================================
-- The audit_log table exists (migration 002) but needs:
-- 1. actor_scope: distinguishes system/user/worker actions
-- 2. user_agent: helps identify how actions were performed
-- 3. session_id: correlates actions within a single session
-- 4. org_id nullable: allows system-level events (failed logins, global actions)
-- ============================================================

-- Allow null org_id for system-level events (failed logins, global actions)
ALTER TABLE audit_log ALTER COLUMN org_id DROP NOT NULL;

-- Add actor scope (who triggered the action)
ALTER TABLE audit_log
  ADD COLUMN IF NOT EXISTS actor_scope TEXT NOT NULL DEFAULT 'user'
  CHECK (actor_scope IN ('user', 'system', 'worker', 'stripe'));

-- Add user_agent for request forensics
ALTER TABLE audit_log
  ADD COLUMN IF NOT EXISTS user_agent TEXT;

-- Add session_id to correlate actions within a session
ALTER TABLE audit_log
  ADD COLUMN IF NOT EXISTS session_id TEXT;

-- Index for filtering by scope (enterprise security reviews)
CREATE INDEX IF NOT EXISTS idx_audit_log_scope ON audit_log(actor_scope);

-- Index for session correlation
CREATE INDEX IF NOT EXISTS idx_audit_log_session ON audit_log(session_id)
  WHERE session_id IS NOT NULL;

-- Composite index for common enterprise query:
-- "show me all system/worker actions for this org in the last 30 days"
CREATE INDEX IF NOT EXISTS idx_audit_log_org_scope_created
  ON audit_log(org_id, actor_scope, created_at DESC);
```

### Task A.2: Apply and verify

```bash
-- Applied via Supabase MCP apply_migration tool
-- Types regenerated via Supabase MCP generate_typescript_types
```

### Task A.3: Commit

```bash
git add supabase/migrations/024_enhance_audit_log.sql lib/database.types.ts
git commit -m "feat: enhance audit_log with actor_scope, user_agent, session_id, nullable org_id"
```

---

## Phase B — Create Reusable Audit Log Helpers

Two files. One for Vercel API routes, one for the Fly.io worker.

### Task B.1: API-side helper

**File:** `lib/audit-log.ts`

```typescript
import { supabaseAdmin } from '@/lib/supabase';

interface AuditLogEntry {
  orgId: string | null;
  userId?: string | null;
  action: string;
  actorScope: 'user' | 'system' | 'stripe';
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  request?: Request;
  sessionId?: string;
}

export async function writeAuditLog(entry: AuditLogEntry): Promise<void> {
  try {
    await supabaseAdmin().from('audit_log').insert({
      org_id: entry.orgId,
      user_id: entry.userId ?? null,
      action: entry.action,
      actor_scope: entry.actorScope,
      resource_type: entry.resourceType ?? null,
      resource_id: entry.resourceId ?? null,
      metadata: entry.metadata ?? {},
      ip_address: entry.request?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      user_agent: entry.request?.headers.get('user-agent') ?? null,
      session_id: entry.sessionId ?? null,
    });
  } catch (err) {
    // Audit logging should NEVER crash the main operation
    console.error('[audit-log] Failed to write:', err);
  }
}
```

### Task B.2: Worker-side helper

**File:** `worker/src/audit-log.ts`

```typescript
import { getSupabase } from './db';
import { logger } from './logger';

interface WorkerAuditEntry {
  orgId: string;
  userId?: string | null;
  action: string;
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
}

export async function writeWorkerAuditLog(entry: WorkerAuditEntry): Promise<void> {
  try {
    const supabase = getSupabase();
    await supabase.from('audit_log').insert({
      org_id: entry.orgId,
      user_id: entry.userId ?? null,
      action: entry.action,
      actor_scope: 'worker',
      resource_type: entry.resourceType ?? null,
      resource_id: entry.resourceId ?? null,
      metadata: entry.metadata ?? {},
      ip_address: null,
      user_agent: null,
      session_id: null,
    });
  } catch (err) {
    // Never let audit logging crash the worker
    logger.error('Failed to write audit log', { error: err, action: entry.action });
  }
}
```

### Task B.3: Commit

```bash
git add lib/audit-log.ts worker/src/audit-log.ts
git commit -m "feat: add reusable audit log helpers for API and worker"
```

---

## Phase C — Wire Audit Logs Into Kill Switches

### Task C.1: Add getActiveKillSwitchLevel() to kill-switch.ts

**File to modify:** `worker/src/kill-switch.ts`

Add this function alongside the existing `isKillSwitchActive`:

```typescript
export async function getActiveKillSwitchLevel(
  jobId: string,
  orgId: string
): Promise<'global' | 'org' | 'job' | null> {
  const supabase = getSupabase();

  // 1. Global kill switch
  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'ai_kill_switch')
    .single();

  if (setting?.value && (setting.value as { enabled?: boolean }).enabled === true) {
    return 'global';
  }

  // 2. Org-level kill switch
  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled')
    .eq('id', orgId)
    .single();

  if (org && org.ai_enabled === false) {
    return 'org';
  }

  // 3. Job-level cancellation
  const { data: job } = await supabase
    .from('jobs')
    .select('status')
    .eq('id', jobId)
    .single();

  if (job?.status === 'cancelled') {
    return 'job';
  }

  return null;
}
```

### Task C.2: Wire audit log into worker kill switch block

**File to modify:** `worker/src/index.ts`

Add import at top:
```typescript
import { writeWorkerAuditLog } from './audit-log';
import { getActiveKillSwitchLevel } from './kill-switch';
```

Find this block:
```typescript
if (await isKillSwitchActive(jobId, job.org_id)) {
  await markCancelled(jobId);
  log.info('Job cancelled due to kill switch');
  continue;
}
```

Replace with:
```typescript
if (await isKillSwitchActive(jobId, job.org_id)) {
  await markCancelled(jobId);
  await writeWorkerAuditLog({
    orgId: job.org_id,
    userId: job.created_by,
    action: 'job.cancelled_by_kill_switch',
    resourceType: 'job',
    resourceId: jobId,
    metadata: {
      job_type: job.job_type,
      kill_switch_level: await getActiveKillSwitchLevel(jobId, job.org_id),
    },
  });
  log.info('Job cancelled due to kill switch');
  continue;
}
```

### Task C.3: Wire audit log into API route kill switch checks

**Files to modify:** `app/api/generate-proposal/route.ts`, `app/api/generate-contract/route.ts`

Add import at top of each file:
```typescript
import { writeAuditLog } from '@/lib/audit-log';
```

Wherever the API route checks the kill switch and returns a 503/403, add BEFORE the return:
```typescript
await writeAuditLog({
  orgId,
  userId,
  action: 'proposal.blocked_by_kill_switch',
  actorScope: 'system',
  resourceType: 'job',
  metadata: { reason: 'kill_switch_active', job_type: 'generate_proposal' },
  request: req,
});
```

(Use `'contract.blocked_by_kill_switch'` and `job_type: 'generate_contract'` for the contract route.)

### Task C.4: Commit

```bash
git add worker/src/kill-switch.ts worker/src/index.ts worker/src/audit-log.ts \
  app/api/generate-proposal/route.ts app/api/generate-contract/route.ts
git commit -m "feat: audit log kill switch activations and job blocks"
```

---

## Phase D — Wire Audit Logs Into Generation Events

### Task D.1: Log job creation in API routes

**Files to modify:**
- `app/api/generate-proposal/route.ts`
- `app/api/generate-contract/route.ts`
- `app/api/extract-text/route.ts`
- `app/api/parse-readme/route.ts`

In each file, right AFTER the successful `INSERT INTO jobs` and BEFORE the response return, add:

```typescript
await writeAuditLog({
  orgId,
  userId,
  action: `${jobType}.requested`,
  actorScope: 'user',
  resourceType: 'job',
  resourceId: jobId,
  metadata: {
    job_type: jobType,
    input_source: inputSource, // 'notes', 'pdf_upload', 'docx_upload', 'readme', 'wizard'
  },
  request: req,
});
```

**Variable mapping per route:**
| Route | jobType | inputSource |
|-------|---------|-------------|
| generate-proposal | `'generate_proposal'` | Determine from payload: `'notes'`, `'pdf_upload'`, `'docx_upload'`, `'wizard'` |
| generate-contract | `'generate_contract'` | Determine from payload: `'notes'`, `'pdf_upload'`, `'docx_upload'` |
| extract-text | `'extract_text'` | `'file_upload'` |
| parse-readme | `'parse_readme'` | `'readme'` |

### Task D.2: Log job completion in worker

**File to modify:** `worker/src/index.ts`

Add a `claimedAt` timestamp right after claiming:
```typescript
const jobId = await claimNextJob();
if (!jobId) {
  await sleep(config.POLL_INTERVAL_MS);
  continue;
}

const claimedAt = Date.now(); // ADD THIS LINE
```

Right AFTER `await writeResult(jobId, handlerResult.data, handlerResult.tokens)`, add:

```typescript
await writeWorkerAuditLog({
  orgId: job.org_id,
  userId: job.created_by,
  action: `${job.job_type}.completed`,
  resourceType: 'job',
  resourceId: jobId,
  metadata: {
    job_type: job.job_type,
    tokens_input: handlerResult.tokens?.input ?? null,
    tokens_output: handlerResult.tokens?.output ?? null,
    duration_ms: Date.now() - claimedAt,
  },
});
```

### Task D.3: Log job failure in worker

**File to modify:** `worker/src/index.ts`

In the catch block, right AFTER `await writeError(jobId, ...)`, add:

```typescript
await writeWorkerAuditLog({
  orgId: job.org_id,
  userId: job.created_by,
  action: `${jobType}.failed`,
  resourceType: 'job',
  resourceId: jobId,
  metadata: {
    job_type: jobType,
    error_message: sanitizeErrorForUser(rawMessage),
    error_code: classifyError ? classifyError(rawMessage) : 'unknown',
    will_retry: shouldRetry ? shouldRetry(rawMessage) : false,
    duration_ms: Date.now() - claimedAt,
  },
});
```

### Task D.4: Log job retry (if retry logic exists from Phase 5A)

If `requeueForRetry` is called anywhere, add BEFORE it:

```typescript
await writeWorkerAuditLog({
  orgId: job.org_id,
  userId: job.created_by,
  action: `${jobType}.retried`,
  resourceType: 'job',
  resourceId: jobId,
  metadata: {
    job_type: jobType,
    retry_count: (job.retry_count ?? 0) + 1,
    error_code: classifyError ? classifyError(rawMessage) : 'unknown',
  },
});
```

### Task D.5: Commit

```bash
git add app/api/generate-proposal/route.ts app/api/generate-contract/route.ts \
  app/api/extract-text/route.ts app/api/parse-readme/route.ts worker/src/index.ts
git commit -m "feat: audit log all AI generation lifecycle events"
```

---

## Phase E — Wire Audit Logs Into Auth Events

### Task E.1: Log successful login

**File to modify:** `app/api/auth/route.ts` (handles `signInWithPassword`)

Add import:
```typescript
import { writeAuditLog } from '@/lib/audit-log';
```

After successful sign-in:
```typescript
await writeAuditLog({
  orgId: user.active_org_id,
  userId: user.id,
  action: 'auth.login.success',
  actorScope: 'user',
  resourceType: 'user',
  resourceId: user.id,
  metadata: {
    email: user.email,
    method: 'password',
  },
  request: req,
});
```

### Task E.2: Log failed login

Same file, in the error path:

```typescript
await writeAuditLog({
  orgId: null,
  userId: null,
  action: 'auth.login.failed',
  actorScope: 'system',
  resourceType: 'user',
  metadata: {
    email: requestBody.email,
    reason: error.message,
  },
  request: req,
});
```

**NOTE:** `orgId: null` works because Phase A made org_id nullable.

### Task E.3: Log successful signup

**File to modify:** `app/api/auth/signup/route.ts`

After user is created and invite code is consumed:
```typescript
await writeAuditLog({
  orgId: newOrg.id,
  userId: newUser.id,
  action: 'auth.signup.success',
  actorScope: 'user',
  resourceType: 'user',
  resourceId: newUser.id,
  metadata: {
    email: newUser.email,
    invite_code: inviteCode,
    plan: 'free',
  },
  request: req,
});
```

### Task E.4: Log invite code redemption

Same file, right after the invite code is marked as used:

```typescript
await writeAuditLog({
  orgId: newOrg.id,
  userId: newUser.id,
  action: 'auth.invite_code.redeemed',
  actorScope: 'system',
  resourceType: 'invite_code',
  metadata: {
    code: inviteCode,
    code_id: inviteCodeRecord.id,
  },
  request: req,
});
```

### Task E.5: Commit

```bash
git add app/api/auth/route.ts app/api/auth/signup/route.ts
git commit -m "feat: audit log auth events (login, signup, invite codes)"
```

---

## Phase F — Wire Audit Logs Into Stripe Events

### Task F.1: All Stripe audit writes go in one file

**File to modify:** `app/api/webhooks/stripe/route.ts`

Add import:
```typescript
import { writeAuditLog } from '@/lib/audit-log';
```

### Task F.2: Log every webhook received

Right after Stripe signature verification, before processing:

```typescript
await writeAuditLog({
  orgId: orgId ?? null,
  userId: null,
  action: 'stripe.webhook.received',
  actorScope: 'stripe',
  resourceType: 'stripe_event',
  metadata: {
    stripe_event_id: event.id,
    event_type: event.type,
  },
  request: req,
});
```

### Task F.3: Log subscription created

Inside `checkout.session.completed` handler:

```typescript
await writeAuditLog({
  orgId,
  userId: null,
  action: 'stripe.subscription.created',
  actorScope: 'stripe',
  resourceType: 'subscription',
  resourceId: subscriptionId,
  metadata: {
    stripe_event_id: event.id,
    plan: newPlan,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId,
  },
  request: req,
});
```

### Task F.4: Log subscription updated

Inside `customer.subscription.updated` handler:

```typescript
await writeAuditLog({
  orgId,
  userId: null,
  action: 'stripe.subscription.updated',
  actorScope: 'stripe',
  resourceType: 'subscription',
  resourceId: subscriptionId,
  metadata: {
    stripe_event_id: event.id,
    previous_plan: previousPlan,
    new_plan: newPlan,
    status: subscription.status,
  },
  request: req,
});
```

### Task F.5: Log subscription cancelled

Inside `customer.subscription.deleted` handler:

```typescript
await writeAuditLog({
  orgId,
  userId: null,
  action: 'stripe.subscription.cancelled',
  actorScope: 'stripe',
  resourceType: 'subscription',
  resourceId: subscriptionId,
  metadata: {
    stripe_event_id: event.id,
    plan_at_cancellation: plan,
    cancel_reason: subscription.cancellation_details?.reason ?? null,
  },
  request: req,
});
```

### Task F.6: Log payment succeeded

Inside `invoice.payment_succeeded` handler:

```typescript
await writeAuditLog({
  orgId,
  userId: null,
  action: 'stripe.payment.succeeded',
  actorScope: 'stripe',
  resourceType: 'invoice',
  metadata: {
    stripe_event_id: event.id,
    amount_cents: invoice.amount_paid,
    currency: invoice.currency,
    stripe_invoice_id: invoice.id,
  },
  request: req,
});
```

### Task F.7: Log payment failed

Inside `invoice.payment_failed` handler:

```typescript
await writeAuditLog({
  orgId,
  userId: null,
  action: 'stripe.payment.failed',
  actorScope: 'stripe',
  resourceType: 'invoice',
  metadata: {
    stripe_event_id: event.id,
    amount_cents: invoice.amount_due,
    currency: invoice.currency,
    failure_reason: invoice.last_finalization_error?.message ?? null,
    attempt_count: invoice.attempt_count,
  },
  request: req,
});
```

### Task F.8: Commit

```bash
git add app/api/webhooks/stripe/route.ts
git commit -m "feat: audit log all Stripe billing events"
```

---

## Post-Implementation: Deploy

After all 6 phases are committed:

```bash
# 1. Push to trigger Vercel auto-deploy
git push origin main

# 2. Deploy worker to Fly.io
cd worker && npm run build && fly deploy

# 3. Apply migration to production Supabase
# Use Supabase MCP apply_migration or:
supabase db push
```

### Smoke Test Checklist

After deploying, verify audit logs are being written:

```sql
-- Check if any audit logs exist
SELECT COUNT(*) FROM audit_log;

-- Check by scope
SELECT actor_scope, COUNT(*) FROM audit_log GROUP BY actor_scope;

-- Check recent events
SELECT action, actor_scope, created_at
FROM audit_log
ORDER BY created_at DESC
LIMIT 20;
```

---

## Action Naming Convention Reference

| Category | Action | Actor Scope |
|----------|--------|-------------|
| **Kill Switches** | `kill_switch.global.activated` | user |
| | `kill_switch.global.deactivated` | user |
| | `kill_switch.org.activated` | user |
| | `kill_switch.org.deactivated` | user |
| | `job.cancelled_by_kill_switch` | worker |
| | `proposal.blocked_by_kill_switch` | system |
| | `contract.blocked_by_kill_switch` | system |
| **Generation** | `generate_proposal.requested` | user |
| | `generate_proposal.completed` | worker |
| | `generate_proposal.failed` | worker |
| | `generate_proposal.retried` | worker |
| | `generate_contract.requested` | user |
| | `generate_contract.completed` | worker |
| | `generate_contract.failed` | worker |
| | `extract_text.requested` | user |
| | `extract_text.completed` | worker |
| | `parse_readme.requested` | user |
| | `parse_readme.completed` | worker |
| **Auth** | `auth.login.success` | user |
| | `auth.login.failed` | system |
| | `auth.signup.success` | user |
| | `auth.invite_code.redeemed` | system |
| **Stripe** | `stripe.webhook.received` | stripe |
| | `stripe.subscription.created` | stripe |
| | `stripe.subscription.updated` | stripe |
| | `stripe.subscription.cancelled` | stripe |
| | `stripe.payment.succeeded` | stripe |
| | `stripe.payment.failed` | stripe |

---

## Files Created (2 new)

| File | Purpose |
|------|---------|
| `supabase/migrations/024_enhance_audit_log.sql` | Table upgrade |
| `lib/audit-log.ts` | API-side audit helper |
| `worker/src/audit-log.ts` | Worker-side audit helper |

## Files Modified (8 existing)

| File | Changes |
|------|---------|
| `worker/src/kill-switch.ts` | Add `getActiveKillSwitchLevel()` |
| `worker/src/index.ts` | Add audit writes for kill switch, completion, failure, retry |
| `app/api/generate-proposal/route.ts` | Add audit writes for requested + kill switch block |
| `app/api/generate-contract/route.ts` | Add audit writes for requested + kill switch block |
| `app/api/extract-text/route.ts` | Add audit write for requested |
| `app/api/parse-readme/route.ts` | Add audit write for requested |
| `app/api/auth/route.ts` | Add audit writes for login success + failure |
| `app/api/auth/signup/route.ts` | Add audit writes for signup + invite code |
| `app/api/webhooks/stripe/route.ts` | Add audit writes for all Stripe events |

## Estimated Effort

| Phase | What | Effort |
|-------|------|--------|
| A | Table upgrade migration | Small (15 min) |
| B | Helper functions (2 files) | Small (20 min) |
| C | Kill switch audit logs | Small (30 min) |
| D | Generation event logs | Medium (45 min) |
| E | Auth event logs | Small (30 min) |
| F | Stripe event logs | Medium (45 min) |
| — | Deploy + smoke test | Small (15 min) |
| **Total** | | **~3 hours** |

---

## Enterprise Queries Enabled After Implementation

```sql
-- Brute force detection
SELECT ip_address, COUNT(*) as attempts, MIN(created_at), MAX(created_at)
FROM audit_log
WHERE action = 'auth.login.failed'
  AND created_at > now() - interval '24 hours'
GROUP BY ip_address
HAVING COUNT(*) > 5
ORDER BY attempts DESC;

-- Kill switch timeline for a specific org
SELECT action, actor_scope, metadata, created_at
FROM audit_log
WHERE org_id = '<org-id>'
  AND (action LIKE 'kill_switch%' OR action LIKE '%blocked%' OR action LIKE '%cancelled_by%')
ORDER BY created_at DESC;

-- Full job lifecycle for an org
SELECT action, metadata, created_at
FROM audit_log
WHERE org_id = '<org-id>'
  AND resource_type = 'job'
ORDER BY created_at DESC
LIMIT 50;

-- Subscription lifecycle
SELECT action, metadata->>'plan_at_cancellation' as plan,
       metadata->>'cancel_reason' as reason, created_at
FROM audit_log
WHERE action LIKE 'stripe.subscription%'
ORDER BY created_at DESC;

-- Generation success rate by job type
SELECT
  metadata->>'job_type' as job_type,
  COUNT(*) FILTER (WHERE action LIKE '%.completed') as succeeded,
  COUNT(*) FILTER (WHERE action LIKE '%.failed') as failed,
  ROUND(
    COUNT(*) FILTER (WHERE action LIKE '%.completed')::numeric /
    NULLIF(COUNT(*), 0) * 100, 1
  ) as success_rate
FROM audit_log
WHERE resource_type = 'job'
  AND action NOT LIKE '%.requested'
GROUP BY metadata->>'job_type';
```
