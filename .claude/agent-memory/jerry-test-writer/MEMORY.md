# Jerry (Test Writer) — Agent Memory

## Test Infrastructure
- **Framework**: Vitest + @testing-library/react + @testing-library/user-event
- **Config**: `vitest.config.ts` at project root, jsdom environment, setup file at `__tests__/setup.ts`
- **Setup file**: Mocks `next/headers` (cookies), `next/navigation` (useRouter, usePathname, useSearchParams), auto-cleanup
- **Test directory**: `__tests__/` with subdirs: `api/`, `unit/api/`, `components/`, `pages/`, `lib/`, `unit/lib/`, `integration/`, `smoke/`, `helpers/`, `fixtures/`
- **Total tests**: ~436 app + 69 worker across ~63 files (as of 2026-02-24)

## Mocking Patterns
- See `mocking-patterns.md` for details

## Integration Test Patterns
- Use `createTestOrgWithClient()` from `__tests__/helpers/supabase-test-client.ts`
- Use `getAdminClient()` for service-role operations
- Skip guard: `const SKIP_INTEGRATION = !process.env.NEXT_PUBLIC_SUPABASE_URL`
- Always cleanup in `afterAll` with reverse-dependency order deletes
- 60s timeout for `beforeAll`, 30s for `afterAll`

## Key Conventions
- API route tests: mock `@/lib/auth-helpers` (requireSession) + `@/lib/supabase` (supabaseAdmin/createBrowserClient)
- Page tests: mock `@/lib/supabase` (createBrowserClient) + `global.fetch` + `next/navigation`
- Component tests: mock `@/lib/supabase` + `@/config/brand`
- ADMIN_ORG_ID constant: `'00000000-0000-0000-0000-000000000001'`
- createChain() helper pattern for Supabase query builder mocking (select/eq/single/etc.)
- PortalHeader tests use `fromCallCount` trick: odd = profiles, even = organizations

## Worker Test Patterns (confirmed 2026-02-28)
- Worker tests live in `worker/__tests__/unit/` — use RELATIVE imports like `../../src/db`
- Worker vitest.config.ts: globals=true, includes `__tests__/**/*.{test,spec}.ts`
- Worker logger mock: `{ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }` (no forJob needed unless testing job handlers)
- For multi-operation files (select + insert/update), wire individual leaf mocks and chain them:
  `mockFrom → mockSelect → mockSelectEq1 → mockSelectEq2 → mockLimit → mockSingle`
  `mockFrom → mockUpdate → mockUpdateEq`
  `mockFrom → mockInsert`
- `vi.clearAllMocks()` in beforeEach resets call records but NOT factory implementations (correct behavior)
- Re-configure leaf mocks with `.mockResolvedValue()` in beforeEach; override per-test as needed
- Fire-and-forget tests: assert `resolves.toBeUndefined()` for the never-throws contract
- logger.error assertions: use `expect.objectContaining({...})` to match partial context
- See `mocking-patterns.md` for app-side patterns
