# Phase 4: Security Hardening — Design

## Goal

Harden the Boots Proposal System to enterprise-ready security standards by fixing all 10 identified vulnerabilities from the security audit.

## Current Strengths (no changes needed)

- RLS on all 36 public tables with org-scoped isolation
- Security headers: HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy
- Cloudflare 7-layer defense: WAF, rate limiting, bot protection, API Shield, DDoS, health checks
- Audit logging for auth + billing events (fire-and-forget, service_role writes)
- SSRF protection on `/api/brain/onboard` (blocklist, RFC-1918 regex, protocol validation)
- DOMPurify client-side XSS sanitization in `components/SafeHtml.tsx`

## Findings to Fix (All 10)

### HIGH SEVERITY

#### 1. Server-Side HTML Sanitizer Uses Regex (Bypassable)

**File:** `lib/sanitize.ts`
**Problem:** Server-side path uses manual regex to strip `<script>`, `on*` attributes, and `javascript:` URIs. Regex-based HTML sanitization is a known anti-pattern — trivially bypassed with mixed case, single quotes, malformed HTML, or novel vectors.
**Fix:** Replace with `isomorphic-dompurify` (uses jsdom server-side, real DOMPurify client-side). Same config as `SafeHtml.tsx`.

#### 2. Proposals PUT Accepts Arbitrary Fields (No Allowlist)

**File:** `app/api/proposals/[id]/route.ts`
**Problem:** The PUT handler destructures the body and passes `...updateData` to Supabase after only stripping `id`, `org_id`, `created_at`, `updated_at`. An attacker could attempt to set `brain_status`, `slug`, `status`, or other sensitive fields.
**Fix:** Add an explicit field allowlist. Only allow known mutable fields: `title`, `client_name`, `client_email`, `notes`, `content`, `services`, `total_amount`, etc. Strip everything else.
**Also check:** `app/api/contracts/[id]/route.ts`, `app/api/clients/[id]/route.ts`, `app/api/reports/[id]/route.ts` for the same pattern.

### MEDIUM SEVERITY

#### 3. No Content-Security-Policy Header

**File:** `next.config.ts`
**Problem:** All other security headers are present, but CSP is missing. Without CSP, any XSS that bypasses DOMPurify can load external scripts, exfiltrate data, etc.
**Fix:** Add a CSP header. Start with a report-only policy to avoid breaking things, then tighten. Key directives:
- `default-src 'self'`
- `script-src 'self' 'unsafe-inline'` (needed for Next.js)
- `style-src 'self' 'unsafe-inline'` (needed for inline styles)
- `img-src 'self' data: https://gqqzaphchpedaczatonq.supabase.co https://udceylqxhnbvomommdnu.supabase.co`
- `connect-src 'self' https://*.supabase.co https://*.sentry.io https://*.stripe.com`
- `frame-ancestors 'none'`

#### 4. Storage Bucket Has No Per-Org Path Isolation

**Problem:** The `documents` Supabase Storage bucket allows any authenticated user to INSERT. The policy only checks `bucket_id = 'documents'`. A user in Org A could potentially read Org B's uploaded documents if they know the path.
**Fix:** Add path-based RLS policy requiring uploads to follow `{org_id}/{filename}` convention. Update the storage policy to enforce `(storage.foldername(name))[1] = active_org_id()::text` on INSERT and SELECT.

#### 5. In-Memory Rate Limiter Resets Per Vercel Instance

**File:** `lib/rate-limit.ts`
**Problem:** `Map<string, RateLimitEntry>` is per-function-instance. On Vercel serverless, each cold start gets a fresh map. A determined attacker can bypass by triggering new instances.
**Fix options (choose one):**
- **Option A (Recommended):** Use Vercel KV (Redis) — `@vercel/kv` is a drop-in. Minimal code change, handles distributed state.
- **Option B:** Use Upstash Redis — similar but vendor-independent.
- **Option C:** Accept the risk — Cloudflare rate limiting is the primary defense. Document the in-memory limiter as a secondary/best-effort layer.
**Note:** Cloudflare already rate-limits the same endpoints at the edge. The app-level limiter is defense-in-depth. Option C may be acceptable.

#### 6. No File Size/MIME Validation on Uploads

**File:** `app/api/extract-text/route.ts`
**Problem:** Only checks file extension. No file size cap, no MIME type verification. Supabase Storage config has a 50MiB global limit (in `config.toml`), but the API route doesn't enforce its own limit.
**Fix:**
- Add a file size check (e.g., reject files > 10MB for text extraction)
- Validate MIME type matches extension (check `Content-Type` header or use `file-type` library on the uploaded blob)

### LOW SEVERITY

#### 7. Admin Routes Don't Check Role Within Admin Org

**Files:** `app/api/admin/ai-usage/route.ts`, `app/api/admin/pilot/route.ts`
**Problem:** Any member of org `00000000-0000-0000-0000-000000000001`, regardless of role (`viewer`, `member`, `admin`, `owner`), gets full platform admin access.
**Fix:** Add `ctx.role === 'owner' || ctx.role === 'admin'` check. Also extract `PLATFORM_ADMIN_ORG_ID` to a shared constant (`lib/constants.ts`).

#### 8. SSRF Gaps (IPv6, DNS Rebinding)

**File:** `app/api/brain/onboard/route.ts`
**Problem:** The `isBlockedUrl()` function doesn't cover IPv6 private ranges (`fc00::/7`), decimal/octal IP notation (`0x7f000001`), or DNS rebinding attacks.
**Fix:**
- Add IPv6 private range checks: `/^(fc|fd)/i`, `::1` variants, `fe80:` link-local
- Use `node:dns` to resolve the hostname BEFORE fetching and validate the resolved IP isn't private
- Block octal/hex IP notations with a regex

#### 9. No Audit Logging for CRUD or Admin Actions

**Problem:** Only auth and billing events are logged. Proposal/contract/client CRUD, team management, and admin actions are not logged.
**Fix:** Add `writeAuditLog()` calls to:
- Proposal create/update/delete/publish
- Contract create/update/delete/publish
- Client create/update/delete
- Team member add/remove/role-change
- Admin actions (set_test, set_limit)
- Settings changes (brain, branding, org)

#### 10. Hardcoded UUIDs

**Problem:** `PLATFORM_ADMIN_ORG_ID` is hardcoded in two files. Damara's personal UUID is hardcoded in a migration policy.
**Fix:**
- Extract `PLATFORM_ADMIN_ORG_ID` to `lib/constants.ts` and import everywhere
- For Damara's UUID in the migration: add a new migration that replaces the UID-based policy with a role-based one (e.g., check `has_role('owner')` in the admin org, or use a `system_settings` flag)

## Success Criteria

- All 10 findings fixed and verified
- No new security warnings from `npm audit`
- Security reviewer agent created and operational
- All existing tests still pass
- New tests cover the security fixes (field allowlists, sanitizer, CSP, storage isolation)

## Out of Scope

- Secret rotation automation (can be a follow-up)
- Containerization (separate infrastructure work)
- Penetration testing (requires external vendor)
- GDPR/CCPA implementation (legal review needed first)
