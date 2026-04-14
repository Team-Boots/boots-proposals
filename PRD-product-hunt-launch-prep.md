# Product Hunt Launch Prep — 4 Feature PRD

## What & Why
Boots Portal is launching on Product Hunt tomorrow. Four blockers must be resolved:
1. Invite code gate must be removed so anyone can sign up freely
2. Stripe must be wired so Free/Starter/Professional plan upgrades actually process payments
3. Chat-to-proposal quick reply buttons must pass the correct selected value
4. Summary card at the end of the chat-to-proposal flow must populate correctly

This PRD must be executed carefully. Read the full repo before touching any file.
Do NOT assume file locations — search the codebase first.

---

## Success Criteria
- [ ] A new user can sign up at /signup with no invite code field and no invite code API check
- [ ] Stripe checkout launches correctly when a user clicks "Upgrade Now" on Free or Starter plan
- [ ] After Stripe payment completes, the user's plan updates in Supabase and the UI reflects it
- [ ] Quick reply buttons in chat-to-proposal pass the exact label text as the user message
- [ ] Summary card at end of chat-to-proposal flow populates with client name, industry, project type, budget, timeline, and description

---

## CHANGE 1: Remove Invite Code Gate

### What to do
Remove all invite code enforcement from the signup flow. Keep the `invite_codes` table in Supabase untouched — do NOT drop or alter it. Just stop using it.

### Backend
**File to find:** Search for `invite_codes` and `inviteCode` across the entire codebase to find all files that reference invite codes.

**In the signup API route (find it by searching for `inviteCode`):**
- Remove the `INVITE_CODE_PATTERN` constant
- Remove destructuring of `inviteCode` from request body
- Remove the block that validates `inviteCode` is present and matches the pattern
- Remove the Supabase query that claims the invite code (`invite_codes` update)
- Remove the expiration check block
- Remove the release-on-failure block inside the signUp error handler
- Remove the backfill block (`update({ used_by: data.user?.id })`)
- Remove the audit log entry for `auth.invite_code.redeemed`
- Keep everything else exactly as-is: rate limiting, email/password validation, signUp call, signup success audit log, response

**In any middleware files:** Search for `invite` and remove any middleware-level invite code checks.

### Frontend
**Find the signup page** by searching for `inviteCode` or `invite_code` or `Invite Code` in the frontend components/pages.

- Remove the invite code input field from the signup form UI
- Remove the invite code state variable
- Remove invite code from the form submission payload sent to the API
- Remove any invite code validation error display
- Keep all other form fields: email, password, full name, org name, plan

### Error States After Removal
- If user submits signup form, the only errors should be: missing email, invalid email, password too short, email already exists, generic signup failure
- No invite code errors should ever appear

---

## CHANGE 2: Wire Stripe for Plan Upgrades

### Context
Stripe env vars already exist in `.env.local`. The pricing page shows Free ($0), Starter ($29/mo), Professional ($79/mo), Enterprise (Contact Sales). "Upgrade Now" buttons exist on Free and Starter cards. These buttons currently do nothing or link incorrectly.

### What to do

**Search the codebase first for:**
- Existing Stripe checkout session API routes (look for `stripe` in `/api/` directory)
- Existing Stripe webhook handler
- The `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` env var usage
- The `plan` field on the `orgs` or `profiles` table in Supabase

**Stripe Products/Prices:**
Claude Code must check if Stripe price IDs already exist in the codebase or env vars. Look for `STRIPE_PRICE_` env vars. If they don't exist, add placeholder comments — do NOT hardcode price IDs. The developer will add the real price IDs from the Stripe dashboard.

### Plan Limits (enforce these in Supabase/backend — do not change existing limit logic):
- Free: 3 AI proposals/month, 10 proposals total, 1 team member, 5 clients
- Starter ($29/mo): 25 AI proposals/month, 3 team members, 25 clients
- Professional ($79/mo): Unlimited AI proposals, 10 team members, unlimited clients
- Enterprise: Contact Sales (no Stripe checkout — keep as mailto or contact form link)

### Checkout Flow
1. User clicks "Upgrade Now" on pricing page or upgrade prompt inside portal
2. Frontend calls `POST /api/billing/checkout` with `{ plan: 'starter' | 'professional' }`
3. API creates a Stripe Checkout Session with:
   - The correct price ID for the plan
   - `success_url`: `${NEXT_PUBLIC_APP_URL}/dashboard?upgraded=true`
   - `cancel_url`: `${NEXT_PUBLIC_APP_URL}/billing`
   - `customer_email`: the authenticated user's email
   - `metadata`: `{ org_id: user's org_id, plan: plan }`
   - `mode: 'subscription'`
4. Frontend redirects to Stripe hosted checkout URL
5. After payment: Stripe webhook fires `checkout.session.completed`
6. Webhook handler updates the org's `plan` field in Supabase to the purchased plan

### Backend — Checkout Route
**Find existing route first.** Search for `/api/billing/checkout` or `/api/checkout`. If it exists, review and fix it. If it doesn't exist, create it.

**File:** `app/api/billing/checkout/route.ts`
- Requires authenticated user (use existing auth helper pattern)
- Validate `plan` is `'starter'` or `'professional'`
- Look up price ID from env var: `STRIPE_PRICE_STARTER` and `STRIPE_PRICE_PROFESSIONAL`
- If env var missing, return 500 with message: "Stripe price not configured"
- Create Stripe checkout session
- Return `{ url: session.url }`

**Request:**
```typescript
{ plan: 'starter' | 'professional' }
```

**Response (success):**
```json
{ "url": "https://checkout.stripe.com/..." }
```

**Response (error):**
```json
{ "error": "Stripe price not configured" }
```

### Backend — Webhook Handler
**Find existing webhook handler first.** Search for `stripe` in the `/api/` directory. If it exists, review and add `checkout.session.completed` handling if missing. If it doesn't exist, create it.

**File:** `app/api/webhooks/stripe/route.ts`
- Verify Stripe signature using `STRIPE_WEBHOOK_SECRET`
- Handle `checkout.session.completed` event:
  - Get `org_id` and `plan` from `session.metadata`
  - Update `orgs` table: set `plan = metadata.plan` where `id = metadata.org_id`
  - Write audit log entry: `billing.plan.upgraded`
- Handle `customer.subscription.deleted` event:
  - Downgrade org plan back to `'free'`
- Return 200 for all unhandled events (don't throw)

### Frontend — Upgrade Button Wiring
**Find the pricing page and any UpgradePrompt components** in the codebase.

- "Upgrade Now" on Free tier → calls checkout with `plan: 'starter'`
- "Upgrade Now" on Starter tier → calls checkout with `plan: 'professional'`
- "Contact Sales" on Professional and Enterprise → keep as-is (mailto or external link)
- On click: show loading state on button, call `/api/billing/checkout`, redirect to returned URL
- On error: show toast or inline error: "Unable to start checkout. Please try again."
- After redirect back with `?upgraded=true` query param: show success banner "Your plan has been upgraded!"

---

## CHANGE 3: Fix Chat-to-Proposal Quick Reply Buttons

### Problem
When a user clicks a quick reply button (e.g., "Technology", "Marketing Campaign"), the selected value is not being passed correctly into the chat flow. The AI response sometimes doesn't match what was selected.

### What to do
**Find the chat-to-proposal component** by searching for `quickReply` or `quick_reply` or the industry selector UI (the colored grid buttons showing Technology, Healthcare, etc.).

**The fix:**
- When a quick reply button is clicked, the exact label text of the button must be sent as the user message
- The value sent to the API must match exactly what is displayed on the button
- Do NOT transform, lowercase, or modify the label before sending
- After clicking, the button grid should disappear and the selected value should appear as a user chat bubble (dark background, right-aligned) showing exactly what was clicked
- The next AI message should reference exactly what was selected

**Search for where quick reply options are defined** — they may be hardcoded or returned from the AI. Ensure the value in the response matches the display label.

**Specific bug to fix:** "Technology" was selected but a different value was being processed. Trace the data flow from button click → state update → API call → AI prompt to find where the mismatch occurs.

---

## CHANGE 4: Fix Chat-to-Proposal Summary Card

### Problem
At the end of the chat-to-proposal conversation, a summary card should display showing what was collected. It is currently not populating correctly.

### What to do
**Find the summary card component** by searching for "summary" or "proposal summary" or "Ready to generate" in the chat component files.

**The summary card must display:**
- Client name (from conversation)
- Industry (from quick reply selection)
- Project type (from quick reply selection)
- Budget (from user input)
- Timeline (from user input)
- Description (generated by AI from the conversation)

**The fix:**
- Trace where the summary state is set after the conversation completes
- Ensure all 6 fields are being populated from the conversation state
- If any field is missing from state, add it to the data collection flow
- The summary card should appear when the AI says "Ready to generate the proposal?" or equivalent final message
- The card must match the design pattern used in Magic Onboarding's summary display (find that component and use it as reference)

---

## Files to Search Before Modifying (DO THIS FIRST)

Claude Code must run these searches before writing any code:

```bash
# Find all invite code references
grep -r "inviteCode\|invite_code\|INVITE_CODE\|invite code" --include="*.ts" --include="*.tsx" -l

# Find Stripe references
grep -r "stripe\|STRIPE" --include="*.ts" --include="*.tsx" -l

# Find quick reply references
grep -r "quickReply\|quick_reply\|quickreply\|QuickReply" --include="*.ts" --include="*.tsx" -l

# Find summary card references
grep -r "summary\|SummaryCard\|proposal.*summary" --include="*.ts" --include="*.tsx" -l

# Find billing/checkout routes
find . -path "*/api/billing*" -o -path "*/api/checkout*" -o -path "*/api/webhooks/stripe*"
```

---

## Edge Cases & Error Handling

**Invite code removal:**
- If any existing user somehow sends `inviteCode` in the request body, the API should silently ignore it (just don't destructure it)

**Stripe:**
- If `STRIPE_PRICE_STARTER` or `STRIPE_PRICE_PROFESSIONAL` env vars are not set, return a clear 500 error — do not crash
- If the webhook signature verification fails, return 400
- If org_id is missing from metadata, log and return 200 (don't crash webhook)
- User on Professional plan clicking Upgrade Now — hide the button or disable it

**Quick reply buttons:**
- If user types a response instead of clicking a button, handle gracefully
- Buttons should be disabled/hidden after one is selected

**Summary card:**
- If any field is missing, show a placeholder like "—" rather than crashing
- Summary card should only appear after AI explicitly signals end of data collection

---

## Security Requirements
- Stripe webhook MUST verify signature — never skip this
- Checkout session creation requires authenticated user — use existing `requireSession` or `getSessionContext` helper
- Never log Stripe secret key or webhook secret
- Invite code table: do NOT drop it, do NOT add any new policies to it

---

## Do NOT Change
- The `invite_codes` Supabase table or its RLS policies
- The rate limiting on the signup route
- The email/password validation on signup
- The DB trigger that creates org + profile on signup
- Any existing Stripe subscription management logic beyond what's described here
- The Magic Onboarding flow
- Any existing test files (tests are handled separately)

---

## Gate Before Merge
After all changes, run:
```bash
npm run lint && npm run typecheck && npm test && npm run build
```
All must pass (same baseline as before — 10 pre-existing test failures are acceptable, no new failures).

---

## Priority Order
Execute in this exact order:
1. Invite code removal (simplest, highest risk if blocked at launch)
2. Quick reply button fix (UI only, contained change)
3. Summary card fix (UI only, contained change)
4. Stripe wiring (most complex, do last)

---

**Estimated Effort:** Large PRD — 1 day
**Priority:** Critical — Product Hunt launch tomorrow
**Assigned to:** Claude Code
