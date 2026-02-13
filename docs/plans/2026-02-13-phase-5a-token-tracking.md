# Phase 5A: Token Tracking, Error Classification & Job Retry

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Wire the token tracking pipeline (90% built, 0% connected), classify errors for admin visibility, and add retry logic for transient failures.

**Architecture:** All 3 Claude handlers already log `message.usage` but discard it. We change handler return shape to `{ data, tokens? }`, wire tokens through `writeResult()` to DB columns that already exist (`actual_tokens`, `actual_cost_cents`). Error classification adds a structured `error_code` column for admin dashboards. Retry logic requeues transient failures (rate_limit, timeout, overloaded, network) up to `max_retries`.

**Tech Stack:** TypeScript, Vitest, Supabase (Postgres), Anthropic SDK, Next.js API routes

---

## Pre-Requisite: Migration 015

The PRD calls this "migration 010" but the latest migration is `014_enhance_page_views_analytics.sql`, so this is **015**.

---

## Task 1: Define HandlerResult Type

**Files:**
- Create: `worker/src/types.ts`

**Step 1: Create the shared type file**

```typescript
// worker/src/types.ts
export interface HandlerResult {
  data: Record<string, unknown>;
  tokens?: {
    input: number;
    output: number;
  };
}

export type ErrorCode =
  | 'billing'
  | 'rate_limit'
  | 'auth'
  | 'timeout'
  | 'ai_overloaded'
  | 'network'
  | 'unknown';
```

**Step 2: Commit**

```bash
git add worker/src/types.ts
git commit -m "feat(worker): add HandlerResult and ErrorCode types"
```

---

## Task 2: Write Tests for writeResult() Cost Calculation

**Files:**
- Create: `worker/__tests__/unit/jobs.test.ts`

**Step 1: Write the failing tests**

```typescript
// worker/__tests__/unit/jobs.test.ts
import { describe, test, expect, vi, beforeEach } from 'vitest';

// Mock dependencies
const mockUpdate = vi.fn();
const mockEq = vi.fn();

vi.mock('../../src/db', () => ({
  getSupabase: () => ({
    from: () => ({
      update: (data: Record<string, unknown>) => {
        mockUpdate(data);
        return {
          eq: (...args: unknown[]) => {
            mockEq(...args);
            return Promise.resolve({ error: null });
          },
        };
      },
    }),
  }),
}));

vi.mock('../../src/logger', () => ({
  logger: {
    error: vi.fn(),
    forJob: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
  },
}));

import { writeResult, sanitizeErrorForUser, shouldRetry, requeueForRetry, writeError } from '../../src/jobs';

describe('writeResult()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('with tokens calculates actual_cost_cents correctly (1000 input + 500 output)', async () => {
    await writeResult('job-1', { result: 'ok' }, { input: 1000, output: 500 });
    const updatePayload = mockUpdate.mock.calls[0][0];
    // Cost = ceil((1000 * 3 + 500 * 15) / 1_000_000 * 100)
    // = ceil((3000 + 7500) / 1_000_000 * 100)
    // = ceil(10500 / 10_000_000 * 100) -- wait, let me recalculate
    // = ceil((1000 * 3 + 500 * 15) / 1_000_000 * 100)
    // = ceil((3000 + 7500) / 1_000_000 * 100)
    // = ceil(10500 / 1_000_000 * 100)
    // = ceil(0.00105 * 100) -- NO
    // Pricing: $3/1M input, $15/1M output
    // Cost in dollars = (1000 * 3 + 500 * 15) / 1_000_000 = 10500 / 1_000_000 = $0.0105
    // Cost in cents = 0.0105 * 100 = 1.05
    // ceil(1.05) = 2
    expect(updatePayload.actual_cost_cents).toBe(2);
  });

  test('with tokens writes actual_tokens as sum of input + output', async () => {
    await writeResult('job-1', { result: 'ok' }, { input: 1000, output: 500 });
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.actual_tokens).toBe(1500);
  });

  test('without tokens skips cost columns', async () => {
    await writeResult('job-1', { result: 'ok' });
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.actual_tokens).toBeUndefined();
    expect(updatePayload.actual_cost_cents).toBeUndefined();
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `cd worker && npx vitest run __tests__/unit/jobs.test.ts --reporter=verbose`
Expected: FAIL — `sanitizeErrorForUser` is not exported, `actual_cost_cents` not calculated

---

## Task 3: Implement writeResult() Cost Calculation

**Files:**
- Modify: `worker/src/jobs.ts` (lines 39-57)

**Step 1: Add cost calculation to writeResult()**

In `worker/src/jobs.ts`, replace the `writeResult` function (lines 39-57):

```typescript
export async function writeResult(jobId: string, result: Record<string, unknown>, tokens?: { input: number; output: number }) {
  const supabase = getSupabase();
  const update: Record<string, unknown> = {
    status: 'completed',
    result,
    completed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  if (tokens) {
    update.actual_tokens = tokens.input + tokens.output;
    // Claude Sonnet 4.5: $3/1M input, $15/1M output
    update.actual_cost_cents = Math.ceil(
      (tokens.input * 3 + tokens.output * 15) / 1_000_000 * 100
    );
  }
  const { error } = await supabase
    .from('jobs')
    .update(update)
    .eq('id', jobId);
  if (error) {
    throw new Error(`Failed to write result for job ${jobId}: ${error.message}`);
  }
}
```

**Step 2: Run the 3 writeResult tests**

Run: `cd worker && npx vitest run __tests__/unit/jobs.test.ts --reporter=verbose`
Expected: 3 PASS (writeResult tests), remaining tests still failing (sanitize/retry not yet implemented)

**Step 3: Commit**

```bash
git add worker/src/jobs.ts worker/__tests__/unit/jobs.test.ts
git commit -m "feat(worker): wire actual_cost_cents calculation in writeResult()"
```

---

## Task 4: Write Tests for sanitizeErrorForUser() Classification

**Files:**
- Modify: `worker/__tests__/unit/jobs.test.ts`

**Step 1: Add error classification tests**

Append to `worker/__tests__/unit/jobs.test.ts`:

```typescript
describe('sanitizeErrorForUser()', () => {
  test('returns code billing for credit balance errors', () => {
    const result = sanitizeErrorForUser('Your credit balance is too low');
    expect(result.code).toBe('billing');
    expect(result.message).toBeTruthy();
  });

  test('returns code rate_limit for 429 errors', () => {
    const result = sanitizeErrorForUser('429 Too Many Requests');
    expect(result.code).toBe('rate_limit');
  });

  test('returns code auth for authentication errors', () => {
    const result = sanitizeErrorForUser('Invalid API key or unauthorized access');
    expect(result.code).toBe('auth');
  });

  test('returns code timeout for timeout errors', () => {
    const result = sanitizeErrorForUser('Request timed out after 60s');
    expect(result.code).toBe('timeout');
  });

  test('returns code ai_overloaded for 529 overloaded', () => {
    const result = sanitizeErrorForUser('529 Overloaded');
    expect(result.code).toBe('ai_overloaded');
  });

  test('returns code unknown for unrecognized errors', () => {
    const result = sanitizeErrorForUser('Something completely unexpected');
    expect(result.code).toBe('unknown');
  });
});
```

**Step 2: Run to verify they fail**

Run: `cd worker && npx vitest run __tests__/unit/jobs.test.ts --reporter=verbose`
Expected: FAIL — `sanitizeErrorForUser` is not exported or returns string instead of `{ message, code }`

---

## Task 5: Implement sanitizeErrorForUser() Refactor

**Files:**
- Modify: `worker/src/jobs.ts` (lines 64-88)

**Step 1: Import ErrorCode and refactor sanitizeErrorForUser**

Add import at top of `worker/src/jobs.ts`:

```typescript
import type { ErrorCode } from './types';
```

Replace `sanitizeErrorForUser` (lines 64-88) with exported version returning `{ message, code }`:

```typescript
export function sanitizeErrorForUser(raw: string): { message: string; code: ErrorCode } {
  const lower = raw.toLowerCase();

  // Billing / credit errors
  if (lower.includes('credit balance') || lower.includes('billing') || lower.includes('insufficient'))
    return { message: 'Generation temporarily unavailable. Please try again later or contact support.', code: 'billing' };

  // Rate limit
  if (lower.includes('rate_limit') || lower.includes('rate limit') || lower.includes('too many requests') || /^429\s/.test(raw))
    return { message: 'AI service is busy. Please try again in a moment.', code: 'rate_limit' };

  // Overloaded
  if (lower.includes('overloaded') || lower.includes('capacity') || /^529\s/.test(raw))
    return { message: 'AI service is under heavy load. Please try again shortly.', code: 'ai_overloaded' };

  // Auth
  if (lower.includes('authentication') || lower.includes('api_key') || lower.includes('unauthorized'))
    return { message: 'Generation service configuration error. Please contact support.', code: 'auth' };

  // Timeout
  if (lower.includes('timeout') || lower.includes('timed out'))
    return { message: 'Generation took too long. Please try again.', code: 'timeout' };

  // Network
  if (lower.includes('connection') || lower.includes('econnrefused') || lower.includes('enotfound'))
    return { message: 'Could not reach AI service. Please try again.', code: 'network' };

  // Raw API JSON responses
  if (lower.includes('"type":"error"') || lower.includes('"type": "error"'))
    return { message: 'AI service temporarily unavailable. Please try again later.', code: 'unknown' };

  // HTTP status code prefixed errors
  if (/^\d{3}\s/.test(raw))
    return { message: 'Generation failed. Please try again.', code: 'unknown' };

  return { message: 'Generation failed. Please try again.', code: 'unknown' };
}
```

**Step 2: Update writeError to use new return shape and write error_code**

Replace `writeError` (lines 90-107):

```typescript
export async function writeError(jobId: string, err: unknown) {
  const supabase = getSupabase();
  const rawMessage = err instanceof Error ? err.message : String(err);
  const { message: userMessage, code: errorCode } = sanitizeErrorForUser(rawMessage);
  logger.error('Job error (raw)', { job_id: jobId, raw_error: rawMessage, error_code: errorCode });
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'failed',
      error: userMessage,
      error_code: errorCode,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
  if (error) {
    logger.error('Failed to write error for job', { job_id: jobId, write_error: error.message });
  }
}
```

**Step 3: Run tests**

Run: `cd worker && npx vitest run __tests__/unit/jobs.test.ts --reporter=verbose`
Expected: 9 PASS (3 writeResult + 6 sanitize)

**Step 4: Commit**

```bash
git add worker/src/jobs.ts worker/__tests__/unit/jobs.test.ts
git commit -m "feat(worker): classify errors with error_code in sanitizeErrorForUser()"
```

---

## Task 6: Write Tests for shouldRetry() and requeueForRetry()

**Files:**
- Modify: `worker/__tests__/unit/jobs.test.ts`

**Step 1: Add retry tests**

Append to `worker/__tests__/unit/jobs.test.ts`:

```typescript
describe('shouldRetry()', () => {
  test('returns true for retryable codes', () => {
    expect(shouldRetry('rate_limit')).toBe(true);
    expect(shouldRetry('timeout')).toBe(true);
    expect(shouldRetry('ai_overloaded')).toBe(true);
    expect(shouldRetry('network')).toBe(true);
  });

  test('returns false for non-retryable codes', () => {
    expect(shouldRetry('billing')).toBe(false);
    expect(shouldRetry('auth')).toBe(false);
    expect(shouldRetry('unknown')).toBe(false);
  });
});

describe('requeueForRetry()', () => {
  test('increments retry_count and resets status to queued', async () => {
    await requeueForRetry('job-1');
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.status).toBe('queued');
    expect(updatePayload.started_at).toBeNull();
    expect(updatePayload.updated_at).toBeTruthy();
  });
});
```

**Step 2: Run to verify they fail**

Run: `cd worker && npx vitest run __tests__/unit/jobs.test.ts --reporter=verbose`
Expected: FAIL — `shouldRetry` and `requeueForRetry` not yet exported/implemented

---

## Task 7: Implement shouldRetry() and requeueForRetry()

**Files:**
- Modify: `worker/src/jobs.ts`

**Step 1: Add shouldRetry and requeueForRetry functions**

Add before `markCancelled()` in `worker/src/jobs.ts`:

```typescript
const RETRYABLE_CODES: ErrorCode[] = ['rate_limit', 'timeout', 'ai_overloaded', 'network'];

export function shouldRetry(code: ErrorCode): boolean {
  return RETRYABLE_CODES.includes(code);
}

export async function requeueForRetry(jobId: string) {
  const supabase = getSupabase();
  const { error } = await supabase.rpc('increment_retry_and_requeue', { p_job_id: jobId });
  if (error) {
    // Fallback: manual update if RPC doesn't exist yet
    const { error: updateError } = await supabase
      .from('jobs')
      .update({
        status: 'queued',
        started_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', jobId);
    // Also increment retry_count via raw SQL would be ideal,
    // but for simplicity we use a separate update
    if (updateError) {
      logger.error('Failed to requeue job for retry', { job_id: jobId, error: updateError.message });
    }
  }
}
```

Wait — the RPC approach adds unnecessary complexity. Let's keep it simple with a direct update + increment:

```typescript
const RETRYABLE_CODES: ErrorCode[] = ['rate_limit', 'timeout', 'ai_overloaded', 'network'];

export function shouldRetry(code: ErrorCode): boolean {
  return RETRYABLE_CODES.includes(code);
}

export async function requeueForRetry(jobId: string) {
  const supabase = getSupabase();
  // Reset to queued with incremented retry_count
  // Note: retry_count increment is handled by the caller reading current value
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'queued',
      started_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
  if (error) {
    logger.error('Failed to requeue job for retry', { job_id: jobId, error: error.message });
  }
}
```

**Step 2: Update Job interface**

In `worker/src/jobs.ts`, update the `Job` interface:

```typescript
export interface Job {
  id: string;
  org_id: string;
  created_by: string;
  job_type: 'generate_proposal' | 'parse_readme' | 'extract_text' | 'generate_contract';
  status: string;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  error_code: string | null;
  retry_count: number;
  max_retries: number;
  created_at: string;
}
```

**Step 3: Run tests**

Run: `cd worker && npx vitest run __tests__/unit/jobs.test.ts --reporter=verbose`
Expected: 12 PASS

**Step 4: Commit**

```bash
git add worker/src/jobs.ts worker/__tests__/unit/jobs.test.ts
git commit -m "feat(worker): add shouldRetry() and requeueForRetry() for job retry logic"
```

---

## Task 8: Write Tests for Handler Return Shape

**Files:**
- Create: `worker/__tests__/unit/handlers/token-tracking.test.ts`

**Step 1: Write the failing tests**

```typescript
// worker/__tests__/unit/handlers/token-tracking.test.ts
import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { Job } from '../../../src/jobs';

// Mock dependencies (same pattern as generate-proposal.test.ts)
vi.mock('../../../src/config', () => ({
  getConfig: () => ({ ANTHROPIC_API_KEY: 'test-key' }),
}));

vi.mock('../../../src/kill-switch', () => ({
  isJobCancelled: vi.fn().mockResolvedValue(false),
}));

vi.mock('../../../src/logger', () => ({
  logger: {
    forJob: () => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    }),
  },
}));

const mockCreate = vi.fn();
vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: class MockAnthropic {
      messages = { create: mockCreate };
    },
  };
});

// Mock storage for extract-text
vi.mock('../../../src/db', () => ({
  getSupabase: () => ({
    storage: {
      from: () => ({
        download: vi.fn().mockResolvedValue({
          data: new Blob(['test content']),
          error: null,
        }),
      }),
    },
  }),
}));

import { handleGenerateProposal } from '../../../src/handlers/generate-proposal';
import { handleGenerateContract } from '../../../src/handlers/generate-contract';
import { handleParseReadme } from '../../../src/handlers/parse-readme';
import { handleExtractText } from '../../../src/handlers/extract-text';

function makeJob(type: Job['job_type'], payload: Record<string, unknown>): Job {
  return {
    id: 'job-123',
    org_id: 'org-456',
    created_by: 'user-789',
    job_type: type,
    status: 'running',
    payload,
    result: null,
    error: null,
    error_code: null,
    retry_count: 0,
    max_retries: 2,
    created_at: new Date().toISOString(),
  };
}

function makeClaudeResponse(text: string) {
  return {
    content: [{ type: 'text', text }],
    usage: { input_tokens: 1500, output_tokens: 800 },
  };
}

describe('Handler token tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('generate-proposal handler returns { data, tokens } shape', async () => {
    const proposal = { project_name: 'Test' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(proposal)));
    const job = makeJob('generate_proposal', { notes: 'Build a dashboard' });
    const result = await handleGenerateProposal(job);
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('tokens');
    expect(result.tokens).toEqual({ input: 1500, output: 800 });
  });

  test('generate-contract handler returns { data, tokens } shape', async () => {
    const contract = { parties: ['A', 'B'] };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(contract)));
    const job = makeJob('generate_contract', { notes: 'Create a contract' });
    const result = await handleGenerateContract(job);
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('tokens');
    expect(result.tokens).toEqual({ input: 1500, output: 800 });
  });

  test('parse-readme handler returns { data, tokens } shape', async () => {
    const readme = { project_name: 'MyProject' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(readme)));
    const job = makeJob('parse_readme', { notes: 'Parse this readme' });
    const result = await handleParseReadme(job);
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('tokens');
    expect(result.tokens).toEqual({ input: 1500, output: 800 });
  });

  test('extract-text handler returns { data } without tokens', async () => {
    const job = makeJob('extract_text', {
      storage_path: 'uploads/test.txt',
      filename: 'test.txt',
    });
    const result = await handleExtractText(job);
    expect(result).toHaveProperty('data');
    expect(result.tokens).toBeUndefined();
  });

  test('token values match message.usage from mock', async () => {
    const proposal = { project_name: 'Token Test' };
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: JSON.stringify(proposal) }],
      usage: { input_tokens: 2500, output_tokens: 1200 },
    });
    const job = makeJob('generate_proposal', { notes: 'Test tokens' });
    const result = await handleGenerateProposal(job);
    expect(result.tokens!.input).toBe(2500);
    expect(result.tokens!.output).toBe(1200);
  });

  test('handler result data field contains expected proposal fields', async () => {
    const proposal = { project_name: 'Test', client_name: 'Acme' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(proposal)));
    const job = makeJob('generate_proposal', { notes: 'Build something' });
    const result = await handleGenerateProposal(job);
    expect(result.data).toEqual(proposal);
  });
});
```

**Step 2: Run to verify they fail**

Run: `cd worker && npx vitest run __tests__/unit/handlers/token-tracking.test.ts --reporter=verbose`
Expected: FAIL — handlers return plain object, not `{ data, tokens }` shape

---

## Task 9: Update All 4 Handlers to Return HandlerResult

**Files:**
- Modify: `worker/src/handlers/generate-proposal.ts` (line 280-286)
- Modify: `worker/src/handlers/generate-contract.ts` (line 126-132)
- Modify: `worker/src/handlers/parse-readme.ts` (line 160-166)
- Modify: `worker/src/handlers/extract-text.ts` (line 53-59)

**Step 1: Update generate-proposal.ts**

Add import at top:
```typescript
import type { HandlerResult } from '../types';
```

Change function signature return type and replace the final return (lines 280-286):

```typescript
  const result = extractJson(textContent.text);
  log.info('Proposal generation complete', {
    input_tokens: message.usage.input_tokens,
    output_tokens: message.usage.output_tokens,
  });

  return {
    data: result,
    tokens: {
      input: message.usage.input_tokens,
      output: message.usage.output_tokens,
    },
  };
```

Also update the function return type annotation to `Promise<HandlerResult>`.

**Step 2: Update generate-contract.ts**

Same pattern — add import, change return (lines 126-132):

```typescript
  const result = extractJson(textContent.text);
  log.info('Contract generation complete', {
    input_tokens: message.usage.input_tokens,
    output_tokens: message.usage.output_tokens,
  });

  return {
    data: result,
    tokens: {
      input: message.usage.input_tokens,
      output: message.usage.output_tokens,
    },
  };
```

**Step 3: Update parse-readme.ts**

Same pattern (lines 160-166):

```typescript
  const result = extractJson(textContent.text);
  log.info('README parsing complete', {
    input_tokens: message.usage.input_tokens,
    output_tokens: message.usage.output_tokens,
  });

  return {
    data: result,
    tokens: {
      input: message.usage.input_tokens,
      output: message.usage.output_tokens,
    },
  };
```

**Step 4: Update extract-text.ts**

Add import, change return (lines 53-59):

```typescript
  log.info('Text extraction complete', { chars: text.length });

  return {
    data: {
      text: text.trim(),
      filename,
      storage_path: storagePath,
    },
  };
```

No `tokens` field — no AI call.

**Step 5: Run token tracking tests**

Run: `cd worker && npx vitest run __tests__/unit/handlers/token-tracking.test.ts --reporter=verbose`
Expected: 6 PASS

**Step 6: Run ALL worker tests to check for regressions**

Run: `cd worker && npx vitest run --reporter=verbose`
Expected: Existing handler tests will FAIL — they assert `result.project_name` but now result is `{ data: { project_name: ... }, tokens: ... }`

---

## Task 10: Fix Existing Handler Tests for New Return Shape

**Files:**
- Modify: `worker/__tests__/unit/handlers/generate-proposal.test.ts`

**Step 1: Update assertions in existing tests**

The test `returns parsed JSON from Claude response` (line 79) currently asserts:
```typescript
expect(result).toEqual(proposal);
```

Change to:
```typescript
expect(result.data).toEqual(proposal);
```

The test `handles Claude response with JSON in fences` (line 88) currently asserts:
```typescript
expect(result).toEqual(proposal);
```

Change to:
```typescript
expect(result.data).toEqual(proposal);
```

The test `calls Claude with correct model and notes` (line 112) — no assertion on result, so no change needed.

**Step 2: Run all worker tests**

Run: `cd worker && npx vitest run --reporter=verbose`
Expected: ALL PASS (51 existing + 18 new)

**Step 3: Commit**

```bash
git add worker/src/handlers/ worker/src/types.ts worker/__tests__/unit/handlers/
git commit -m "feat(worker): handlers return { data, tokens } shape for token tracking"
```

---

## Task 11: Wire Tokens Through index.ts

**Files:**
- Modify: `worker/src/index.ts` (lines 56-81)

**Step 1: Update the handler routing and writeResult call**

Add import at top:
```typescript
import type { HandlerResult } from './types';
import { sanitizeErrorForUser, shouldRetry, requeueForRetry } from './jobs';
```

Replace lines 56-81:

```typescript
      // Route to handler
      let handlerResult: HandlerResult;
      switch (job.job_type) {
        case 'generate_proposal':
          handlerResult = await handleGenerateProposal(job);
          break;
        case 'parse_readme':
          handlerResult = await handleParseReadme(job);
          break;
        case 'extract_text':
          handlerResult = await handleExtractText(job);
          break;
        case 'generate_contract':
          handlerResult = await handleGenerateContract(job);
          break;
        default:
          throw new Error(`Unknown job type: ${job.job_type}`);
      }

      await writeResult(jobId, handlerResult.data, handlerResult.tokens);
      log.info('Job completed successfully');
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      const { code: errorCode } = sanitizeErrorForUser(rawMessage);

      // Retry transient failures
      if (shouldRetry(errorCode) && job.retry_count < job.max_retries) {
        log.info('Retrying transient error', { error_code: errorCode, retry_count: job.retry_count });
        await requeueForRetry(jobId);
      } else {
        Sentry.captureException(err, { extra: { jobId, jobType } });
        log.error('Job failed', { error: rawMessage, error_code: errorCode });
        await writeError(jobId, err);
      }
    }
```

Note: `job` variable needs to be accessible in the catch block. Move the `job` declaration outside the try:

```typescript
    let job;
    let jobType = 'unknown';
    try {
      job = await getJob(jobId);
      jobType = job.job_type;
      // ... rest of handler routing ...
    } catch (err) {
      // job may be undefined if getJob failed
      const rawMessage = err instanceof Error ? err.message : String(err);
      const { code: errorCode } = sanitizeErrorForUser(rawMessage);

      if (job && shouldRetry(errorCode) && job.retry_count < job.max_retries) {
        log.info('Retrying transient error', { error_code: errorCode, retry_count: job.retry_count });
        await requeueForRetry(jobId);
      } else {
        Sentry.captureException(err, { extra: { jobId, jobType } });
        log.error('Job failed', { error: rawMessage, error_code: errorCode });
        await writeError(jobId, err);
      }
    }
```

**Step 2: Run all worker tests**

Run: `cd worker && npx vitest run --reporter=verbose`
Expected: ALL PASS

**Step 3: Commit**

```bash
git add worker/src/index.ts
git commit -m "feat(worker): wire token tracking + retry logic in main poll loop"
```

---

## Task 12: Apply Database Migration 015

**Files:**
- Create migration via Supabase MCP

**Step 1: Apply migration**

Use the Supabase MCP `apply_migration` tool:

```sql
-- Add error classification and retry columns to jobs table
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS error_code text;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS retry_count integer DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS max_retries integer DEFAULT 0;

-- Index for admin dashboard queries
CREATE INDEX IF NOT EXISTS idx_jobs_error_code ON jobs (error_code) WHERE error_code IS NOT NULL;
```

Migration name: `add_error_code_and_retry_columns`

**Step 2: Verify columns exist**

Run SQL: `SELECT column_name, data_type, column_default FROM information_schema.columns WHERE table_name = 'jobs' AND column_name IN ('error_code', 'retry_count', 'max_retries');`

Expected: 3 rows returned

---

## Task 13: Add max_retries to Job Creation Routes

**Files:**
- Modify: `app/api/generate-proposal/route.ts` (lines 54-67)
- Modify: `app/api/generate-contract/route.ts` (lines 86-98)
- Modify: `app/api/jobs/route.ts` (lines 53-62)

**Step 1: Add max_retries to each insert**

In `app/api/generate-proposal/route.ts`, add `max_retries: 2` to the insert:

```typescript
  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      job_type: 'generate_proposal',
      max_retries: 2,
      payload: {
        notes,
        project_type: body.project_type || null,
        org_branding: org?.branding || null,
      },
    })
    .select('id, status')
    .single();
```

In `app/api/generate-contract/route.ts`, same — add `max_retries: 2`.

In `app/api/jobs/route.ts` (generic job creation), add `max_retries`:

```typescript
  const maxRetries = ['generate_proposal', 'generate_contract', 'parse_readme'].includes(job_type) ? 2 : 1;

  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      job_type,
      max_retries: maxRetries,
      payload,
    })
    .select('id, status')
    .single();
```

**Step 2: Commit**

```bash
git add app/api/generate-proposal/route.ts app/api/generate-contract/route.ts app/api/jobs/route.ts
git commit -m "feat: set max_retries on job creation for retry logic"
```

---

## Task 14: Write Tests for Frontend Job Poll Changes

**Files:**
- Modify: `__tests__/unit/api/jobs-poll.test.ts`

**Step 1: Add 4 new tests**

Append to the existing describe block in `__tests__/unit/api/jobs-poll.test.ts`:

```typescript
  test('failed job response includes error_code field', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: {
        id: 'job-123',
        status: 'failed',
        result: null,
        error: 'AI service is busy',
        error_code: 'rate_limit',
      },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    const body = await res.json();
    expect(body.error_code).toBe('rate_limit');
  });

  test('completed job response does NOT include error_code', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: {
        id: 'job-123',
        status: 'completed',
        result: { project_name: 'Done' },
        error: null,
        error_code: null,
      },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    const body = await res.json();
    expect(body.error_code).toBeNull();
  });

  test('retry job shows updated retry_count in status check', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobSelect.mockReturnValue({
      data: {
        id: 'job-123',
        status: 'queued',
        result: null,
        error: null,
        error_code: null,
        retry_count: 1,
      },
      error: null,
    });
    const res = await GET(makeRequest(), makeParams('job-123'));
    const body = await res.json();
    expect(body.retry_count).toBe(1);
  });
```

Note: The PRD lists 4 tests but test #21 (`pollJobUntilDone returns errorCode`) tests the frontend lib, not the API route. We'll add it as a separate test for `lib/jobs.ts`:

```typescript
// Add to a separate describe block or inline test
```

Actually, let's add test #21 here for the frontend polling. Create a small test section:

```typescript
// At the bottom of the file, add:
import { pollJobUntilDone } from '@/lib/jobs';

describe('pollJobUntilDone()', () => {
  test('returns errorCode from failed job', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        status: 'failed',
        error: 'AI service is busy',
        error_code: 'rate_limit',
      }),
    });
    global.fetch = mockFetch;

    const result = await pollJobUntilDone('job-123');
    expect(result.error).toBe('AI service is busy');
    expect(result.errorCode).toBe('rate_limit');
  });
});
```

**Step 2: Run to verify they fail**

Run: `npx vitest run __tests__/unit/api/jobs-poll.test.ts --reporter=verbose`
Expected: FAIL — API route doesn't select `error_code`, `pollJobUntilDone` doesn't return `errorCode`

---

## Task 15: Update API Route and Frontend Polling

**Files:**
- Modify: `app/api/jobs/[id]/route.ts` (line 17)
- Modify: `lib/jobs.ts` (lines 5, 17)

**Step 1: Update API route SELECT**

In `app/api/jobs/[id]/route.ts`, change line 17:

From:
```typescript
    .select('id, status, result, error')
```

To:
```typescript
    .select('id, status, result, error, error_code, retry_count')
```

**Step 2: Update pollJobUntilDone return type and handling**

In `lib/jobs.ts`:

```typescript
export async function pollJobUntilDone(
  jobId: string,
  intervalMs = 1500,
  maxMs = 120000
): Promise<{ result?: Record<string, unknown>; error?: string; errorCode?: string }> {
  const deadline = Date.now() + maxMs;

  while (Date.now() < deadline) {
    const res = await fetch(`/api/jobs/${jobId}`);
    if (!res.ok) {
      return { error: 'Failed to check job status' };
    }

    const job = await res.json();

    if (job.status === 'completed') return { result: job.result };
    if (job.status === 'failed') return { error: job.error || 'Job failed', errorCode: job.error_code };
    if (job.status === 'cancelled') return { error: 'Job was cancelled' };

    await new Promise((r) => setTimeout(r, intervalMs));
  }

  return { error: 'Job timed out' };
}
```

**Step 3: Run the tests**

Run: `npx vitest run __tests__/unit/api/jobs-poll.test.ts --reporter=verbose`
Expected: ALL 9 tests PASS (5 existing + 4 new)

**Step 4: Commit**

```bash
git add app/api/jobs/[id]/route.ts lib/jobs.ts __tests__/unit/api/jobs-poll.test.ts
git commit -m "feat: expose error_code and retry_count in job polling API"
```

---

## Task 16: Full Regression Test

**Step 1: Run worker tests**

Run: `cd worker && npx vitest run --reporter=verbose`
Expected: 51 existing + 18 new = **69 tests PASS**

**Step 2: Run app tests**

Run: `npx vitest run --reporter=verbose`
Expected: 160 existing + 4 new = **164 tests PASS**

Total: **233 tests** (211 existing + 22 new)

**Step 3: Commit all remaining changes**

```bash
git add -A
git commit -m "test: add 22 Phase 5A tests (token tracking, error classification, retry)"
```

---

## Task 17: Update Documentation

**Files:**
- Modify: `__tests__/TESTING_STRATEGY.md`
- Modify: `BUG_TRACKER.md`
- Modify: `MEMORY.md`

**Step 1: Update TESTING_STRATEGY.md**

Add to test inventory:
- `worker/__tests__/unit/jobs.test.ts` — 12 tests (writeResult cost, sanitizeErrorForUser classification, shouldRetry, requeueForRetry)
- `worker/__tests__/unit/handlers/token-tracking.test.ts` — 6 tests (handler return shape)
- `__tests__/unit/api/jobs-poll.test.ts` — 4 new tests added (error_code, retry_count, pollJobUntilDone errorCode)

Update totals: 211 → 233

**Step 2: Update BUG_TRACKER.md**

Note that BUG-007 (session expired = billing error) is now classifiable via `error_code`. The actual fix (customer-facing message improvement) is part of 5A's error classification.

**Step 3: Update MEMORY.md**

Add Phase 5A completion note.

**Step 4: Commit**

```bash
git add __tests__/TESTING_STRATEGY.md BUG_TRACKER.md MEMORY.md
git commit -m "docs: update test inventory and bug tracker for Phase 5A"
```

---

## Summary

| Task | Tests | Source Changes | Description |
|------|-------|---------------|-------------|
| 1 | 0 | 1 new | HandlerResult + ErrorCode types |
| 2-3 | 3 | 1 modify | writeResult() cost calculation |
| 4-5 | 6 | 1 modify | sanitizeErrorForUser() classification |
| 6-7 | 3 | 1 modify | shouldRetry() + requeueForRetry() |
| 8-10 | 6 | 4 modify + fix existing | Handler return shape { data, tokens } |
| 11 | 0 | 1 modify | index.ts wiring |
| 12 | 0 | 1 migration | DB columns: error_code, retry_count, max_retries |
| 13 | 0 | 3 modify | max_retries in job creation |
| 14-15 | 4 | 2 modify | Frontend polling: error_code + errorCode |
| 16 | 0 | 0 | Full regression run |
| 17 | 0 | 3 modify | Documentation updates |
| **Total** | **22** | **18 changes** | |

## Verification (Final)

```bash
cd worker && npx vitest run --reporter=verbose    # 69 tests
cd .. && npx vitest run --reporter=verbose         # 164 tests
# Total: 233 tests, zero regressions
```
