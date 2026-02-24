# Testing Strategy

## The Bug That Drove This

When `extract_text` was added as a job type in Phase 2.2, we correctly updated 5 places (DB CHECK constraint, `claim_next_job()` RPC, worker switch statement, `Job` type union, dedicated API route) but **missed** the hardcoded allowlist in `app/api/jobs/route.ts:13`:

```typescript
if (!['generate_proposal', 'parse_readme'].includes(job_type)) {
```

This was a latent bug — any code calling `POST /api/jobs` with `job_type: 'extract_text'` would get a silent 400 rejection. The pattern would repeat every time we add a new job type.

Three production bugs in a row (CHECK constraint, RPC default param, malformed JSON) were caught only by manual testing. This strategy ensures automated tests catch them first.

---

## The Three Rules

1. **Every new job type gets a checklist test** — `job-pipeline.test.ts` explicitly inserts and claims each job type. Adding a type without updating the test will fail.

2. **Every API route gets a unit test file** — mocked auth + mocked Supabase, testing validation/auth/kill-switches/success/error. Runs in <1 second.

3. **Every worker handler gets a unit test file** — mocked external dependencies (Anthropic, Storage, etc), testing input validation, cancellation, success parsing, and error shapes.

---

## When to Write Tests (By Change Type)

| Change Type | Required Tests |
|---|---|
| **New job type** | (a) Add to `job-pipeline.test.ts` CHECK + claim tests, (b) New handler unit test in `worker/__tests__/`, (c) New API route unit test in `__tests__/unit/api/`, (d) Add to `job-factories.ts` |
| **New API route** | Unit test file with auth/validation/kill-switch/success/error cases |
| **New worker handler** | Unit test file with mocked deps, input validation, success/error paths |
| **Bug fix** | Write the failing test FIRST, then fix the code |
| **Refactor** | Existing tests must still pass — no new tests unless behavior changes |
| **DB migration** | Integration test if it touches constraints, RPC, or RLS policies |

---

## The New Job Type Checklist

This is the pattern that burned us three times. Every new job type requires all 10 steps:

1. DB: Add to `jobs_job_type_check` CHECK constraint
2. DB: Add to `claim_next_job()` RPC default `p_job_types` array
3. Worker: Add handler file in `worker/src/handlers/`
4. Worker: Add case to `index.ts` switch statement
5. Worker: Update `Job` type union in `jobs.ts`
6. API: Add dedicated route OR update `/api/jobs` allowlist + payload validation
7. Tests: Add to `job-pipeline.test.ts` (CHECK + claim)
8. Tests: Add handler unit test in `worker/__tests__/`
9. Tests: Add API route unit test in `__tests__/unit/api/`
10. Tests: Add factory helper in `job-factories.ts`

**Critical reminder**: ALWAYS query the actual DB schema (`pg_constraint`, `pg_proc`) before adding new job types — never assume from code alone.

---

## Test Run Order

```bash
# Fast feedback loop during development (~200ms)
cd worker && npm test           # 69 worker unit tests

# Full unit suite before committing (~2s)
npm test -- __tests__/unit/ __tests__/api/ __tests__/lib/ __tests__/components/ __tests__/pages/

# Full suite including integration before pushing (~16s)
npm test                        # 278 app tests (hits real Supabase for integration)

# Worker + app combined (all 347 tests)
cd worker && npm test && cd .. && npm test
```

---

## Current Test Inventory (347 total)

### Worker Tests (69) — `cd worker && npm test`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/unit/extract-json.test.ts` | 13 | JSON extraction edge cases: bare, fenced, prose-wrapped, malformed, empty, arrays |
| `__tests__/unit/jobs.test.ts` | 12 | writeResult cost calc (3), sanitizeErrorForUser classification (6), shouldRetry (2), requeueForRetry (1) |
| `__tests__/unit/handlers/extract-text.test.ts` | 11 | Storage download, PDF/DOCX/TXT extraction, missing fields, empty content |
| `__tests__/unit/handlers/generate-proposal.test.ts` | 7 | Anthropic mock, missing notes, cancellation, malformed response |
| `__tests__/unit/handlers/token-tracking.test.ts` | 6 | All 4 handlers return { data, tokens? } shape, token values match mock |
| `__tests__/unit/handlers/dynamic-prompt.test.ts` | 6 | buildDynamicSystemPrompt: section inclusion/exclusion by project type, branding overrides |
| `__tests__/unit/handlers/generate-contract.test.ts` | 6 | Anthropic mock, branding injection, missing notes, cancellation, malformed response |
| `__tests__/unit/handlers/parse-readme.test.ts` | 4 | Anthropic mock, missing readme, cancellation, malformed response |

### App Unit Tests (70) — `npm test -- __tests__/unit/ __tests__/api/`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/unit/lib/auth-helpers.test.ts` | 11 | getSessionContext, requireSession, requireRole |
| `__tests__/unit/api/admin-ai-usage.test.ts` | 7 | Auth, admin gating (403), aggregation, period filter, by-org, errors, by-job_type |
| `__tests__/unit/api/auth-callback.test.ts` | 3 | Email verification: valid code → /login?verified=true, missing code → /login, failed exchange → /login |
| `__tests__/unit/api/billing-checkout.test.ts` | 3 | Checkout session: success_url, cancel_url → /settings/billing, free plan checkout |
| `__tests__/unit/api/extract-text.test.ts` | 7 | Auth, validation, kill switches, success, DB error |
| `__tests__/unit/api/generate-proposal.test.ts` | 7 | Auth, validation, kill switches, success, DB error |
| `__tests__/unit/api/jobs-poll.test.ts` | 9 | Auth, 404, queued/completed/failed states, error_code, retry_count, pollJobUntilDone errorCode |
| `__tests__/api/proposals/versions.test.ts` | 7 | GET/POST versions: pagination, incrementing, auth, 404 |
| `__tests__/api/templates.test.ts` | 5 | GET/POST templates: org-scoped, system templates, auth |
| `__tests__/api/analytics.test.ts` | 6 | GET analytics: period filtering, document_type, IP masking, zeros |
| `__tests__/api/track.test.ts` | 5 | POST/PATCH tracking: page_view creation, duration/sections update, no-auth |

### App Integration Tests (59) — `npm test -- __tests__/integration/`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/integration/rls-policies.test.ts` | 31 | RLS tenant isolation across all tables |
| `__tests__/integration/tenant-isolation.test.ts` | 16 | Cross-tenant CRUD lifecycle |
| `__tests__/integration/job-pipeline.test.ts` | 12 | CHECK constraint, claim_next_job RPC, RLS for jobs |

### Hook Tests (7) — `npm test -- __tests__/lib/`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/lib/useAutoSave.test.ts` | 7 | Debounce save, skip unchanged, saveNow bypass, status transitions, version creation |

### Component Tests (49) — `npm test -- __tests__/components/`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/components/SafeHtml.test.tsx` | 32 | XSS sanitization, HTML rendering |
| `__tests__/components/ProposalWizard.test.tsx` | 10 | Multi-step wizard: entry choices, project types, client search, review, generate, create client |
| `__tests__/components/PortalHeader.test.tsx` | 7 | Avatar/name rendering, dropdown links, plan badge, admin nav visibility/gating, nav order |

### Page Tests (15) — `npm test -- __tests__/pages/`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/pages/branding.test.tsx` | 5 | Branding settings: load, save PATCH, reset, empty string stripping |
| `__tests__/pages/landing.test.tsx` | 5 | Landing page rendering, feature sections |
| `__tests__/pages/admin-ai-usage.test.tsx` | 2 | Cost summary card rendering, non-admin redirect |
| `__tests__/pages/client-editor.test.tsx` | 3 | Service category optional, label text, add-service button visible |

---

## What We Don't Test (And Why)

- **Claude output quality** — non-deterministic, tested manually via production smoke tests
- **Fly.io deployment** — infrastructure concern, verified by deploy + healthcheck
- **Simple CRUD UI components** — Phase 4 added ProposalWizard and branding page tests; remaining CRUD UI (clients, services lists) not yet justified
- **E2E flows** — Playwright is set up but not invested in yet; save for Phase 3 when there's a real user flow (signup -> pricing -> onboarding)

---

## Key Test Files

| File | Purpose |
|---|---|
| `__tests__/helpers/supabase-test-client.ts` | `createTestOrgWithClient()`, `getAdminClient()` for integration tests |
| `__tests__/helpers/factories.ts` | Proposal, contract, client, template, report builders |
| `__tests__/helpers/job-factories.ts` | `buildJobInsert()`, `buildExtractTextJobInsert()`, `buildParseReadmeJobInsert()` |
| `__tests__/setup.ts` | Global mocks for `next/headers`, `next/navigation`, jest-dom |
| `vitest.config.ts` | Main app test config (jsdom, path aliases, .env.local loading) |
| `worker/vitest.config.ts` | Worker test config (node environment, no setup file) |
