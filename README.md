Web app (root project)

Next.js 16 + React 19 + TypeScript (app/, components/, lib/)
App Router structure (app/...) with page routes and API routes (app/api/...)
Auth/session gating in middleware.ts using Supabase SSR cookies
Shared business logic/utilities in lib/ (auth, Supabase, Stripe, rate limits, sanitization, jobs)
Background worker (worker/)

Node/TypeScript process on Fly.io
Polls DB jobs queue, runs handlers (generate_proposal, extract_text, etc.), writes results/errors back
Has retries, timeout handling, kill switch, audit logging
AI brain service (boots-brain/)

Python FastAPI service on Fly.io
Runs agent pipeline/orchestration and onboarding intelligence extraction
Includes internal auth + SSRF protections in API logic

Key technologies
Frontend/Server: Next.js, React, TypeScript
DB/Auth: Supabase (@supabase/supabase-js, @supabase/ssr)
Billing: Stripe
AI: Anthropic SDK (plus OpenAI in brain service)
Observability: Sentry
Rate limiting: Upstash Redis/ratelimit
Testing: Vitest (unit/integration), Playwright (e2e)
How code is organized
app/ → routes, pages, API endpoints (feature/domain grouped)
components/ → reusable UI pieces
lib/ → shared server/client utilities and domain helpers
__tests__/ → unit/integration tests
e2e/ → Playwright suites
supabase/ → DB-related artifacts
docs/ + boots-operations/ → process docs/PRDs/operational plans
