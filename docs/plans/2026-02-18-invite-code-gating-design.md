# Invite Code Gating — Design Doc

**Date:** 2026-02-18
**Status:** Approved
**PRD:** `go-live-prep/priority-0-invite-code-gating.md`

## Problem

Anyone can sign up for Boots Portal today. Before public launch, we need to gate signups to approved pilot users only — protecting the brand while PDF generation, monitoring, and Stripe are stabilized.

## Design Decisions

### 1. Atomic validation inside signup route (not separate endpoint)

The PRD proposed a separate `/api/auth/validate-invite` endpoint called before signup. We chose to validate the invite code inside the existing `/api/auth/signup` route instead:

- No race condition between validation and account creation
- Fewer network requests (1 instead of 2)
- Simpler client code

### 2. Smart mailto for lead capture

Users without an invite code see a "Request Access" button that opens a pre-filled mailto to `damara@bootsagentai.com`. The email draft auto-includes the user's name and email if they've already typed them into the form. Zero infrastructure, leads go directly to Damara's inbox.

## Architecture

### Flow

1. User fills out signup form (invite code + name + email + password)
2. Client POSTs to `/api/auth/signup` with `inviteCode` in the body
3. Server validates invite code FIRST via service-role client:
   - Code exists in `invite_codes` table
   - `used_at` is NULL (not already consumed)
   - `expires_at` is NULL or in the future
4. Invalid code → 403 response, no account created
5. Valid code → proceed with `auth.signUp()`
6. After successful signup → UPDATE `invite_codes` SET `used_at = NOW()`, `used_by = user.id`
7. If marking fails → log to Sentry, don't block the user

### Database

New table: `invite_codes`

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK, gen_random_uuid() |
| code | TEXT | UNIQUE NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| used_at | TIMESTAMPTZ | NULL = unused |
| used_by | UUID | FK to auth.users |
| expires_at | TIMESTAMPTZ | NULL = never expires |
| notes | TEXT | Admin context |

RLS enabled, service-role-only policy. Index on `code` column.

10 seed codes: `BOOTS-PILOT-001` through `BOOTS-PILOT-010`.

Migration: `015_add_invite_codes.sql`

### Input Validation

- Server: regex `/^[A-Z0-9-]{3,30}$/` (alphanumeric + hyphens, 3-30 chars)
- Client: `required` attribute, uppercase transform on display

### Frontend Changes

**Signup page** (`app/(public)/signup/page.tsx`):
- Add "Invite Code" field as the FIRST field (above Full Name)
- Helper text below: "Boots Portal is in private pilot. Don't have a code?"
- "Request Access" mailto link with pre-filled subject + body (includes typed name/email)
- Field-level error for invalid codes

**Login page**: Untouched.

## Files to Create/Modify

**Create:**
- `supabase/migrations/015_add_invite_codes.sql`

**Modify:**
- `app/api/auth/signup/route.ts` — add invite code validation + consumption
- `app/(public)/signup/page.tsx` — add invite code field + mailto link

## Testing

- Signup route: valid code, invalid code, used code, expired code, missing code
- Signup form: invite code field renders, error displays, mailto link works
- Login page: confirm no invite code field present

## Out of Scope

- Admin UI for invite codes (use Supabase dashboard)
- Bulk code generation
- Email notifications on code use
- Waitlist table / inline form
