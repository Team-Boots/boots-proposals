# # Pre-Pilot Launch Checklist

**Use this checklist before inviting pilot users.** For full details, see [docs/DEPLOYMENT_GUIDE.md](../docs/DEPLOYMENT_GUIDE.md).

---

## Quick Verification (15 min)

### 1. GitHub Secrets
- [ ] `SUPABASE_ACCESS_TOKEN`
- [ ] `SUPABASE_DB_PASSWORD`
- [ ] `SUPABASE_PROJECT_ID`
- [ ] `FLY_API_TOKEN`

### 2. Vercel Environment Variables
- [ ] `NEXT_PUBLIC_SUPABASE_URL`
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] `SUPABASE_SERVICE_ROLE_KEY`
- [ ] `NEXT_PUBLIC_APP_URL` = `https://boots-proposals.vercel.app`
- [ ] `ANTHROPIC_API_KEY`
- [ ] `STRIPE_SECRET_KEY`
- [ ] `STRIPE_WEBHOOK_SECRET`
- [ ] `STRIPE_STARTER_PRICE_ID`
- [ ] `STRIPE_PRO_PRICE_ID`
- [ ] `BOOTS_BRAIN_URL` = `https://boots-brain.fly.dev`
- [ ] `BRAIN_API_SECRET`
- [ ] `NEXT_PUBLIC_REQUIRE_INVITE_CODE` (omit or `true` for pilot)

### 3. Supabase
- [ ] Site URL: `https://boots-proposals.vercel.app`
- [ ] Redirect URL: `https://boots-proposals.vercel.app/auth/callback`
- [ ] Google OAuth enabled with correct Client ID & Secret
- [ ] Invite codes seeded (run `SELECT COUNT(*) FROM invite_codes WHERE used_at IS NULL`)

### 4. Google Cloud Console
- [ ] OAuth client: Authorized JavaScript origins include production URL
- [ ] OAuth client: Authorized redirect URI = Supabase callback URL

### 5. Fly.io
- [ ] `./scripts/sync-secrets.sh` run successfully
- [ ] `fly status -a boots-brain` — app running
- [ ] `fly status -a boots-proposal-worker` — app running
- [ ] `curl https://boots-brain.fly.dev/health` — returns 200

### 6. Stripe
- [ ] Webhook endpoint: `https://boots-proposals.vercel.app/api/webhooks/stripe`
- [ ] Required events configured
- [ ] Webhook secret added to Vercel

---

## Smoke Tests (10 min)

| Test | Expected |
|------|----------|
| Email signup with invite code | Account created, verification email sent |
| Google sign-in | Redirects to app, no 401 invalid_client |
| Magic Onboarding (enter website URL) | Scan completes, profile extracted |
| Generate with Brain | Proposal generated, redirects to editor |
| Pricing → Upgrade | Redirects to Stripe Checkout |

---

## Sign-Off

- [ ] All checklist items completed
- [ ] Smoke tests passed
- [ ] Stakeholder approved for pilot launch

**Date:** _______________  
**Signed:** _______________

