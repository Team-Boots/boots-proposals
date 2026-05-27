# PR: Observability — X-Request-Id + Structured Logs

## What shipped

Cross-service request correlation and structured JSON logging across portal, brain, and worker.

**Before:** Portal used unstructured `console.error('[tag]', ...)`. Brain used Python stdlib unformatted logging. No way to correlate a portal request to the brain log that processed it.

**After:** Every `/api/*` request gets a UUID. It flows portal → brain in the `X-Request-Id` header. All log output is JSON — searchable, filterable, parseable by Fly.io log tooling and Vercel function logs.

## Files changed (7)

| File | Change |
|---|---|
| `middleware.ts` (NEW) | Generates `crypto.randomUUID()` per API request; sets `x-request-id` on both request headers (for server-side reads) and response headers (for client/DevTools visibility). Scoped to `/api/:path*` only. |
| `lib/logger.ts` (NEW) | Thin JSON log wrapper: `log(level, msg, ctx)` → `console.log(JSON.stringify({ts, level, msg, ...ctx}))`. No new npm deps. |
| `lib/auth-helpers.ts` | 6 `console.error`/`console.warn` calls → structured `log()` with `scope`, `userId`, `orgId`, `error` fields |
| `app/api/brain/onboard/route.ts` | Reads `x-request-id` from request; passes it to brain as `X-Request-Id` header; 2 errors → structured log with `request_id` |
| `boots-brain/main.py` | `logging.basicConfig` → `JsonFormatter`; `RequestIdMiddleware` logs `request_id` + `path` at every request start |
| `boots-brain/requirements.txt` | Added `python-json-logger==3.3.0` |
| `worker/src/logger.ts` | Added `LogContext` interface with optional `request_id` field (backward compatible) |

## Design notes

- `app/api/brain/generate/route.ts` and `app/api/generate-proposal/route.ts` had zero `console.error` calls — nothing to change there.
- `app/api/brain/onboard/route.ts` is the only portal route that makes a direct HTTP call to the brain — the right place to propagate `X-Request-Id`.
- Middleware is intentionally minimal: UUID + header injection, no auth, no redirects.

## Deploy targets

- **Vercel**: auto-deploys on merge
- **Fly.io `boots-brain`**: `cd boots-brain && fly deploy` — required for JSON logs + request ID middleware

## Smoke test

1. Trigger brain onboarding (company URL on onboarding page)
2. Browser DevTools → Network → check response headers: `x-request-id` should be present
3. `fly logs -a boots-brain` → log lines should be JSON with `request_id` matching step 2
4. Vercel function logs for `/api/brain/onboard` → JSON lines with `scope: "brain/onboard"`
