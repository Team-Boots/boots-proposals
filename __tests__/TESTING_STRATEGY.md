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
cd worker && npm test           # 35 worker unit tests

# Full unit suite before committing (~600ms)
npm test -- __tests__/unit/     # 30 app unit tests

# Full suite including integration before pushing (~13s)
npm test                        # 121 total (hits real Supabase)

# Worker + app combined
cd worker && npm test && cd .. && npm test
```

---

## Current Test Inventory (156 total)

### Worker Tests (35) — `cd worker && npm test`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/unit/extract-json.test.ts` | 13 | JSON extraction edge cases: bare, fenced, prose-wrapped, malformed, empty, arrays |
| `__tests__/unit/handlers/extract-text.test.ts` | 11 | Storage download, PDF/DOCX/TXT extraction, missing fields, empty content |
| `__tests__/unit/handlers/generate-proposal.test.ts` | 7 | Anthropic mock, missing notes, cancellation, malformed response |
| `__tests__/unit/handlers/parse-readme.test.ts` | 4 | Anthropic mock, missing readme, cancellation, malformed response |

### App Unit Tests (30) — `npm test -- __tests__/unit/`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/unit/lib/auth-helpers.test.ts` | 11 | getSessionContext, requireSession, requireRole |
| `__tests__/unit/api/extract-text.test.ts` | 7 | Auth, validation, kill switches, success, DB error |
| `__tests__/unit/api/generate-proposal.test.ts` | 7 | Auth, validation, kill switches, success, DB error |
| `__tests__/unit/api/jobs-poll.test.ts` | 5 | Auth, 404, queued/completed/failed states |

### App Integration Tests (59) — `npm test -- __tests__/integration/`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/integration/rls-policies.test.ts` | 31 | RLS tenant isolation across all tables |
| `__tests__/integration/tenant-isolation.test.ts` | 16 | Cross-tenant CRUD lifecycle |
| `__tests__/integration/job-pipeline.test.ts` | 12 | CHECK constraint, claim_next_job RPC, RLS for jobs |

### Component Tests (32) — `npm test -- __tests__/components/`

| File | Tests | What It Covers |
|---|---|---|
| `__tests__/components/SafeHtml.test.tsx` | 32 | XSS sanitization, HTML rendering |

---

## What We Don't Test (And Why)

- **Claude output quality** — non-deterministic, tested manually via production smoke tests
- **Fly.io deployment** — infrastructure concern, verified by deploy + healthcheck
- **Frontend components** — SafeHtml tests cover the one complex component; simple CRUD UI doesn't justify React Testing Library overhead yet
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
