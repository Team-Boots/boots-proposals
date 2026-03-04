# Codebase Review — 2026-02-23

**Reviewed by:** 4-agent team (security, code health, legal, infrastructure)
**Scope:** Full boots-proposal-system codebase
**Overall Verdict:** Production-ready with actionable items below

---

## Executive Summary

| Domain | Status | Blockers | Action Items |
|--------|--------|----------|--------------|
| Security | Strong | 1 real blocker | 6 items |
| Code Health | Good | 0 | 5 items |
| Legal/Compliance | Needs attention | 2 gaps | 5 items |
| Infrastructure | Production-ready | 1 cleanup | 3 items |

---

## SECURITY

### What's Solid
- All tables have RLS enabled with proper org_id scoping
- All protected routes enforce `requireSession()` or `requireRole()`
- Stripe webhook signature verification implemented correctly
- IDOR protection — API routes check `eq('org_id', ctx.orgId)`
- XSS prevention via DOMPurify in SafeHtml component
- SQL injection safe — Supabase query builder (parameterized)
- Same-origin CORS (safe by default)
- Security headers configured (X-Frame-Options, HSTS)

### Action Items

| # | Severity | Issue | File | Fix |
|---|----------|-------|------|-----|
| S1 | **HIGH** | `/api/org` PATCH has no role check — any member can edit org name, branding, chatbot instructions | `app/api/org/route.ts:23` | Add `requireRole('owner', 'admin')` check |
| S2 | **HIGH** | Rate limit uses `x-forwarded-for` (client-spoofable) | `lib/rate-limit.ts` + all callers | Use `x-real-ip` header first (Vercel sets this) |
| S3 | **HIGH** | Storage upload policy has no org-level path scoping | `supabase/migrations/008_storage_upload_policy.sql` | Scope uploads to user/org folder path |
| S4 | **MEDIUM** | Stripe webhook secret uses `!` non-null assertion — silent failure if env var missing | `app/api/webhooks/stripe/route.ts:8` | Add explicit env var check + error log |
| S5 | **MEDIUM** | Error messages leak DB internals (Supabase error.message returned to client) | Multiple API routes | Return generic messages, log details server-side |
| S6 | **MEDIUM** | No file size limit enforced before storage upload / text extraction | `app/api/extract-text/route.ts` | Add MAX_FILE_SIZE check (50MB) |

> **Note on CRITICAL-001 from security audit:** The `.env.local` file is on your local machine and IS in `.gitignore` — this is expected behavior, not an exposure. However, it's good practice to rotate secrets periodically. The Supabase service role key, Stripe test key, and Anthropic API key in that file are for local dev only.

---

## CODE HEALTH

### What's Solid
- 388 tests across 55 test files (69 worker + 319 app)
- Consistent patterns: `requireSession()` return-based auth, job queue with `claim_next_job()` RPC
- Auto-save, version history, error classification all well-structured
- Worker has Zod-validated config, graceful shutdown, retry logic

### Action Items

| # | Priority | Issue | File | Fix |
|---|----------|-------|------|-----|
| C1 | **HIGH** | Diagnostic `console.warn` left in production code | `lib/auth-helpers.ts` (3 locations) | Remove before go-live |
| C2 | **MEDIUM** | Middleware 401 response includes `source: 'middleware'` and `path: pathname` — leaks internals | `middleware.ts:72` | Remove `source` and `path` fields |
| C3 | **MEDIUM** | 2 pricing page tests are stale (expect "Upgrade Now" but Pro tier now says "Launching March 1st") | `__tests__/pages/pricing.test.tsx`, `__tests__/components/PricingPage.test.tsx` | Update test expectations |
| C4 | **MEDIUM** | 2 middleware tests expect redirect to `/proposals` but code redirects to `/dashboard` | `__tests__/middleware.test.ts` | Update test expectations |
| C5 | **LOW** | `BUG-012` (track PATCH never 404s) still open | `app/api/track/route.ts` | Low priority cosmetic fix |

---

## LEGAL & COMPLIANCE

### What's Solid
- Privacy policy and Terms of Service pages exist at `/privacy` and `/terms`
- Stripe handles all card data (PCI compliant — no raw card data touches our servers)
- Supabase handles auth tokens (HttpOnly, Secure cookies)
- Invite code gating limits access during pilot

### Action Items

| # | Risk | Issue | Recommendation |
|---|------|-------|----------------|
| L1 | **HIGH** | No cookie consent banner | Add cookie consent for GDPR/CCPA compliance. You use Supabase auth cookies + potential analytics. EU visitors need opt-in. |
| L2 | **HIGH** | No account deletion / data export flow | GDPR requires "right to erasure" and "right to portability." Add a Settings > Delete Account button that removes user data, or at minimum a mailto link to request deletion. |
| L3 | **MEDIUM** | Privacy policy should explicitly name third parties | List: Supabase (database/auth), Anthropic/Claude (AI generation), Stripe (payments), Vercel (hosting), Sentry (error monitoring). Users should know who processes their data. |
| L4 | **MEDIUM** | AI-generated content disclaimer | Add a visible note that proposals are AI-generated and should be reviewed before sending to clients. Protects against liability if AI produces inaccurate content. |
| L5 | **LOW** | Waitlist has no CAN-SPAM unsubscribe mechanism | Currently just stores emails. When you email the waitlist, include an unsubscribe link. Not urgent until you actually send emails. |

---

## INFRASTRUCTURE

### What's Solid
- Environment variables fully documented with Zod validation on worker
- Security headers complete (HSTS, X-Frame-Options)
- Sentry integrated on all 3 layers (server, client, edge + worker)
- 30+ database indexes covering worker polling, tenant scopes
- Graceful SIGTERM/SIGINT shutdown on worker
- Bundle chunks well-sized (40-100KB), Suspense boundaries used
- Fly.io health check + auto-restart configured

### Action Items

| # | Priority | Issue | Fix |
|---|----------|-------|-----|
| I1 | **MEDIUM** | `next.config.ts` has `ignoreBuildErrors: true` | Fine for now, but add TypeScript check step in CI before production |
| I2 | **LOW** | Verify `min_machines_running=1` in Fly.io dashboard | Worker needs to always be running for poll loop (no HTTP traffic to keep it alive) |
| I3 | **LOW** | In-memory rate limiter doesn't persist across Vercel instances | Fine on Hobby plan (1 instance). Upgrade to Redis (Upstash) when scaling to Pro. |

---

## Prioritized Action Plan

### Before Go-Live (Do Now)
1. **S1** — Add role check to `/api/org` PATCH (~15 min)
2. **C1** — Remove diagnostic `console.warn` from auth-helpers (~10 min)
3. **C2** — Remove `source`/`path` from middleware 401 response (~5 min)
4. **L4** — Add AI-generated content disclaimer to proposal output (~15 min)

### This Week
5. **S2** — Switch rate limit IP detection to `x-real-ip` (~30 min)
6. **S4** — Add Stripe webhook secret env var validation (~15 min)
7. **S5** — Sanitize error messages across API routes (~1 hour)
8. **L1** — Add cookie consent banner (~1 hour)
9. **C3/C4** — Fix 4 stale tests (~30 min)

### Before Scaling / Paid Launch
10. **S3** — Scope storage upload policy to org folders (~1 hour)
11. **S6** — Add file size limits (~15 min)
12. **L2** — Account deletion flow (~2-3 hours)
13. **L3** — Update privacy policy with third-party names (~30 min)
14. **I1** — Add TypeScript check to CI pipeline (~30 min)
15. **I3** — Upgrade to Redis rate limiting (~1 hour)

---

*Review conducted 2026-02-23 by automated agent team. All findings should be verified by a human before remediation.*
