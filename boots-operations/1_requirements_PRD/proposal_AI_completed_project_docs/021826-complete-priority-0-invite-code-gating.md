# Priority 0: Invite Code Gating for Pilot Launch

## What & Why

Add an invite code gate to the Boots Portal sign-up flow so only approved pilot users can create accounts. This protects the brand during launch by ensuring only a controlled group of users can access the system while PDF generation, monitoring, and Stripe are being stabilized. Without this, any random visitor could sign up, hit bugs, and form a negative first impression.

## Success Criteria

- [ ] New users CANNOT create an account without a valid invite code
- [ ] Existing users are NOT affected (they can still log in normally)
- [ ] Invalid invite codes show a clear, friendly error message
- [ ] Each invite code tracks: who used it, when it was used
- [ ] Boots (admin) can create new invite codes easily via Supabase dashboard
- [ ] Used invite codes are marked as consumed (single-use)
- [ ] Sign-up page looks professional with the invite code field (not hacky)

## User Flow

1. New user visits boots-proposals.vercel.app
2. User clicks "Sign Up" or "Get Started"
3. Sign-up form now includes an **"Invite Code"** field above or below the email field
4. User enters their invite code + email + password (or whatever current auth fields exist)
5. System validates the invite code FIRST before creating the Supabase Auth account
6. If valid: account is created, invite code is marked as used, user proceeds normally
7. If invalid/expired/already used: show error "Invalid or expired invite code. Contact us for access." — account is NOT created
8. Existing users who go to the login page see NO invite code field (login is unchanged)

## Technical Requirements

### Database Migration

**File:** `supabase/migrations/[timestamp]_add_invite_codes.sql`

```sql
-- Invite codes table for pilot launch gating
-- check_rls
CREATE TABLE public.invite_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  used_at TIMESTAMPTZ,
  used_by UUID REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ,
  notes TEXT -- e.g., "For Sarah - real estate agent pilot"
);

-- Enable RLS
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;

-- Policy: Only service_role can read/write invite codes
-- No user-facing policies needed - validation happens server-side
CREATE POLICY "Service role only" ON public.invite_codes
  FOR ALL USING (auth.role() = 'service_role');

-- Insert initial pilot invite codes
INSERT INTO public.invite_codes (code, notes) VALUES
  ('BOOTS-PILOT-001', 'Bestie - testing'),
  ('BOOTS-PILOT-002', 'Pilot user 2'),
  ('BOOTS-PILOT-003', 'Pilot user 3'),
  ('BOOTS-PILOT-004', 'Pilot user 4'),
  ('BOOTS-PILOT-005', 'Pilot user 5'),
  ('BOOTS-PILOT-006', 'Pilot user 6'),
  ('BOOTS-PILOT-007', 'Pilot user 7'),
  ('BOOTS-PILOT-008', 'Pilot user 8'),
  ('BOOTS-PILOT-009', 'Pilot user 9'),
  ('BOOTS-PILOT-010', 'Pilot user 10');

-- Index for fast code lookup
CREATE INDEX idx_invite_codes_code ON public.invite_codes(code);
```

### Backend - Server Action or API Route

**IMPORTANT:** Use `supabase.auth.admin` ONLY in server-side code (Server Action or API Route), never client-side. This follows the project's coding standards.

**File:** Create `app/api/auth/validate-invite/route.ts` (or add to existing auth flow)

```typescript
// POST /api/auth/validate-invite
// Request: { code: string }
// Response: { valid: boolean, message?: string }
```

**Logic:**
1. Receive the invite code from the client
2. Use Supabase service_role client (server-side only) to query `invite_codes` table
3. Check: Does the code exist? Is `used_at` NULL? Is `expires_at` either NULL or in the future?
4. If valid: return `{ valid: true }`
5. If invalid: return `{ valid: false, message: "Invalid or expired invite code." }`

**DO NOT** mark the code as used during validation. Mark it as used AFTER successful account creation (to prevent race conditions where validation passes but sign-up fails).

### Backend - Post-Signup Hook

After a user successfully creates an account, mark the invite code as consumed:

**Where:** This should hook into your existing sign-up success flow. Look for where Supabase `auth.signUp()` is called.

```typescript
// After successful auth.signUp():
// UPDATE invite_codes SET used_at = NOW(), used_by = newUser.id WHERE code = inviteCode
```

### Frontend - Sign-Up Page Modification

**Where:** Find the existing sign-up page/component. It will be in `app/` directory (App Router). Look for:
- `app/auth/signup/page.tsx`
- `app/signup/page.tsx`
- `app/(auth)/signup/page.tsx`
- Or a shared auth component used by the sign-up route

**Changes:**
1. Add an "Invite Code" text input field to the sign-up form
2. Field should be REQUIRED
3. Placeholder text: "Enter your invite code"
4. Label: "Invite Code"
5. Style it to match the existing form fields (TailwindCSS v4)
6. On form submit: call `/api/auth/validate-invite` FIRST, then proceed with sign-up only if valid
7. Show error state on the invite code field if invalid

**DO NOT** modify the login page. Only the sign-up flow is gated.

### Frontend - UX Polish

Add a small helper text below the invite code field:
> "Boots Portal is currently in private pilot. Need an invite code? [Contact us](mailto:damara@bootsagentai.com)"

This turns a blocker into a lead generation opportunity.

## Edge Cases & Error Handling

1. **Invalid code** → Show "Invalid or expired invite code" below the field, highlight field red. Do NOT create the account.
2. **Already-used code** → Same message as invalid (don't reveal that it existed but was used — security best practice)
3. **Expired code** → Same message as invalid
4. **Empty invite code field** → Standard "This field is required" validation
5. **Network error on validation** → Show "Unable to verify invite code. Please try again."
6. **User creates account but post-signup hook fails to mark code** → Log error to Sentry, but allow the user in. You can manually check later. Don't block the user for an internal bookkeeping failure.
7. **SQL injection via code field** → Supabase parameterized queries handle this, but validate: code should be alphanumeric + hyphens only, max 30 chars

## Files to Modify/Create

**Create:**
- `supabase/migrations/[timestamp]_add_invite_codes.sql` — New table + seed data
- `app/api/auth/validate-invite/route.ts` — Server-side validation endpoint

**Modify:**
- Sign-up page component (find via `ls -R app/` — look for signup/register) — Add invite code field
- Sign-up form handler — Add validation call before `auth.signUp()`
- Sign-up success handler — Add code consumption after successful signup

## Execution Steps for Claude Code

1. First run `ls -R app/` to find the exact sign-up page and auth-related files
2. Run `ls supabase/migrations/` to see the latest migration number for naming
3. Create the migration file
4. Run `npx supabase db reset` to apply locally and verify
5. Run `npx supabase gen types typescript --local > lib/database.types.ts` to update types
6. Create the validation API route
7. Modify the sign-up page to add the invite code field and validation flow
8. Run `npm run lint` to check for errors
9. Run `supabase db lint` to check migration
10. Test: Try signing up WITHOUT an invite code (should fail)
11. Test: Try signing up WITH "BOOTS-PILOT-001" (should succeed)
12. Test: Try signing up with "BOOTS-PILOT-001" AGAIN (should fail — already used)

## Dependencies

**No new packages needed.** Uses existing:
- Supabase client (already in project)
- TailwindCSS v4 (already in project)
- Sentry (already in project — for error logging)

## Testing Checklist

- [ ] Migration applies cleanly with `npx supabase db reset`
- [ ] Types regenerated successfully
- [ ] Sign-up form shows invite code field
- [ ] Valid invite code allows sign-up
- [ ] Invalid invite code blocks sign-up with clear error
- [ ] Used invite code cannot be reused
- [ ] Login page is UNCHANGED (no invite code field)
- [ ] Existing users can still log in normally
- [ ] `npm run lint` passes
- [ ] `supabase db lint` passes
- [ ] Error logged to Sentry if post-signup hook fails

## Out of Scope

- Admin UI to manage invite codes (use Supabase dashboard directly for now)
- Bulk invite code generation (manually insert via SQL for pilot)
- Email notifications when invite codes are used
- Self-service invite code requests
- Referral/invite-a-friend system

## Risk Assessment

- **Risk:** Breaking existing auth flow → **Mitigation:** Only modify sign-up, not login. Test both flows.
- **Risk:** RLS blocking the validation → **Mitigation:** Use service_role client server-side. Test the query directly.
- **Risk:** Race condition on code consumption → **Mitigation:** Validate first, consume after signup success. Add UNIQUE constraint.

---

**Estimated Completion Time:** 30-45 minutes
**Priority:** CRITICAL — Must be done before public launch
**Deployment:** After local testing, `git push origin main` → GitHub Actions deploys automatically
