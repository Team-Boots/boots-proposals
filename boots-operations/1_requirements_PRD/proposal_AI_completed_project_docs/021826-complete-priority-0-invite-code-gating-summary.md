# Invite Code Gating - Feature Summary

**Shipped:** Feb 18, 2026
**Status:** Live on production

---

## What It Does

Boots Portal signup is now gated behind invite codes. Only users with a valid code can create an account. This protects the brand during pilot launch while PDF generation, monitoring, and Stripe are stabilized.

## How It Works

1. User visits `/signup` and sees an **Invite Code** field as the first form field
2. They enter their code + name + email + password
3. The server validates the code atomically inside the signup route:
   - Code exists, hasn't been used, hasn't expired
4. Valid code: account created, code marked as consumed
5. Invalid/missing code: signup blocked with a friendly error message
6. Users without a code see a **"Request Access"** link that opens a pre-filled email to `damara@bootsagentai.com` with their name and email auto-included

## Your Invite Codes

| Code | Assigned To |
|------|-------------|
| BOOTS-PILOT-001 | Bestie - testing |
| BOOTS-PILOT-002 | Pilot user 2 |
| BOOTS-PILOT-003 | Pilot user 3 |
| BOOTS-PILOT-004 | Pilot user 4 |
| BOOTS-PILOT-005 | Pilot user 5 |
| BOOTS-PILOT-006 | Pilot user 6 |
| BOOTS-PILOT-007 | Pilot user 7 |
| BOOTS-PILOT-008 | Pilot user 8 |
| BOOTS-PILOT-009 | Pilot user 9 |
| BOOTS-PILOT-010 | Pilot user 10 |

Each code is **single-use**. Once someone signs up with it, it's consumed.

## How to Add More Codes

Go to **Supabase Dashboard > SQL Editor** and run:

```sql
INSERT INTO invite_codes (code, notes) VALUES
  ('BOOTS-PILOT-011', 'Sarah - real estate agent'),
  ('BOOTS-PILOT-012', 'Mike - contractor');
```

## How to Check Who Used What

```sql
SELECT code, notes, used_at, used_by FROM invite_codes ORDER BY code;
```

## What's NOT Included (By Design)

- No admin UI for managing codes (use Supabase dashboard)
- No bulk generation (manually insert via SQL)
- No email notifications when codes are used
- No self-service code requests or referral system
- Login page is completely unchanged -- existing users unaffected

## Files Changed

| File | What |
|------|------|
| `supabase/migrations/015_add_invite_codes.sql` | Table, RLS, seed data |
| `app/api/auth/signup/route.ts` | Server-side validation + consumption |
| `app/(public)/signup/page.tsx` | Invite code field + Request Access link |
| `__tests__/api/auth/signup.test.ts` | 10 tests (5 existing updated + 5 new) |
| `__tests__/pages/signup.test.tsx` | 3 tests for the form |
| `__tests__/pages/login-no-invite.test.tsx` | Guard test: login has no invite field |

## Removing the Gate Later

When you're ready for public signups, revert the invite code check in `app/api/auth/signup/route.ts` -- remove the validation block and the `inviteCode` field from the frontend. The table can stay for historical records.
