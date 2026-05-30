# Stripe Connect Platform Setup (PR B-prime)

**Audience:** Damara (one-time platform configuration before connect/payment flows go live).
**Stripe account:** `acct_1T0jMfDRODEXrmSW` (live).
**Last updated:** 2026-05-07.

---

## Why this exists

PR B-prime adds Stripe Connect onboarding so seller orgs can collect deposits in their own connected Stripe accounts. The code side is shipped, but Stripe's *platform-side* configuration must match what the code expects, or onboarding will silently error out (e.g., "branding not configured", "platform not enabled for v2", "webhook endpoint missing Connect events").

Run this once in the live dashboard. Repeat in the test dashboard if you start using a separate test platform.

## 1. Enable Connect

1. Go to <https://dashboard.stripe.com/settings/connect>.
2. If "Connect" is not visible, click **Settings → Connect → Get started**.
3. Choose **Platform or marketplace** (not "Use your own integration").
4. Acknowledge platform agreements.

**Verify:** the Connect dashboard at <https://dashboard.stripe.com/connect> loads without prompting you to set up.

## 2. Configure platform branding

Sellers see Boots branding on Stripe-hosted onboarding screens (Account Links flow). Configure once.

1. <https://dashboard.stripe.com/settings/connect/branding>
2. Upload Boots logo (square, ≥128×128px, PNG/SVG).
3. Set accent color to the Boots gold (`var(--gold)` token — confirm the hex from `app/globals.css`).
4. Set support email (the address sellers contact if onboarding fails).
5. Set support URL (Boots help center if you have one, otherwise homepage).
6. Save.

**Verify:** the preview panel on the right shows Boots logo and color on the Stripe onboarding mock.

## 3. Confirm Accounts v2 access

Accounts v2 (`POST /v2/core/accounts`) is the API our code uses. Most accounts created since 2026 have v2 enabled by default.

1. Go to <https://dashboard.stripe.com/test/connect/accounts/overview> (test mode first).
2. Click **Create account**. If the form asks "Standard / Express / Custom", you're on v1 — open a Stripe support ticket to enable v2.
3. If the form lets you set Dashboard access (`full`/`express`/`none`), Fees collector, and Losses collector, you're on v2.

**Verify:** test-mode account creation succeeds and shows a `v2_acct_*` or `acct_*` ID.

## 4. Add Connect events to the existing webhook endpoint

Boots routes Connect events to the same `/api/webhooks/stripe` endpoint as platform events. The webhook handler reads `event.account` to decide which money flow it's about (see `app/api/webhooks/stripe/route.ts`). One endpoint, one signing secret, no split-brain.

1. Go to <https://dashboard.stripe.com/webhooks>.
2. Click your existing endpoint (the one whose URL ends with `/api/webhooks/stripe`).
3. Click **Update details** or **Edit endpoint**.
4. Find the section labeled **Listen to events on Connected accounts** (or similar wording — Stripe occasionally renames it). Check the box.
5. In the **Events to send** list, ADD:
   - `account.updated`
   - `account.application.authorized` (optional, for audit clarity)
   - `account.application.deauthorized` (optional, for audit clarity)
   - `payment_intent.succeeded` (will be needed for PR D — deposit capture)
   - `payment_intent.payment_failed` (will be needed for PR D)
6. **Do not** rotate the signing secret. The existing `STRIPE_WEBHOOK_SECRET` env var continues to work for both platform AND Connect events.
7. Save.

**Verify:** in the events list for that endpoint, both platform events (`checkout.session.completed`, `invoice.paid`) AND `account.updated` now appear.

**Alternative path (avoid):** creating a SECOND webhook endpoint specifically for Connect would require a separate signing secret env var. We've chosen single-endpoint to keep the ops surface tight.

## 5. Confirm capabilities

In v2, sellers explicitly request capabilities organized under two configuration roots:

- **`configuration.merchant.capabilities`** — what the seller can COLLECT from buyers. PR D requests `card_payments` (cards) and `ach_debit_payments` (ACH).
- **`configuration.recipient.capabilities.stripe_balance`** — what platform-to-seller transfers the seller can RECEIVE. PR D requests `stripe_transfers`. **This is mandatory for destination charges** (PR D's flow uses `transfer_data.destination` on a platform-side PaymentIntent — without this capability, Stripe returns `insufficient_capabilities_for_transfer`).

The code in `/api/settings/stripe/connect` requests all three at account creation. New connected accounts get them automatically.

1. Go to <https://dashboard.stripe.com/settings/connect/integration> (Connect → Integration).
2. Confirm **Card payments** AND **ACH Direct Debit** are visible as available capabilities for connected accounts.
3. Wallet payments (Apple Pay / Google Pay) are surfaced via the same `card_payments` capability — Stripe's PaymentElement handles browser-side detection. No separate platform capability to enable.

### Backfill: adding capabilities to accounts created before PR D

PR D changed the default capability set. Existing connected accounts created under PR B-prime have only `card_payments` requested — they're missing `transfers` (required to RECEIVE destination charges) and `us_bank_account_ach_payments` (ACH collection). To add both:

**Dashboard path (recommended for low account counts):**
1. Go to <https://dashboard.stripe.com/connect/accounts> and click the account row.
2. Capabilities tab → **Request** the following two:
   - **Transfers** — required for destination charges. Without this, payment attempts fail with `insufficient_capabilities_for_transfer`.
   - **ACH Direct Debit** — optional but recommended; needed only if buyers should be able to pay deposits via ACH.
3. Stripe updates the connected account; the `account.updated` webhook fires and our handler reconciles `stripe_account_status`.

**API path (faster for the pilot account; equivalent to the dashboard clicks):**
```
stripe.accounts.update('acct_1T0jMfDRODEXrmSW', {
  capabilities: {
    transfers: { requested: true },
    us_bank_account_ach_payments: { requested: true },
  },
})
```
Notes on capability names — Stripe's v1 and v2 APIs use different surface names for the same underlying capabilities:
- v1 `transfers` ↔ v2 `configuration.recipient.capabilities.stripe_balance.stripe_transfers`
- v1 `us_bank_account_ach_payments` ↔ v2 `configuration.merchant.capabilities.ach_debit_payments`
- v1 `card_payments` ↔ v2 `configuration.merchant.capabilities.card_payments` (same name)

Both v1 and v2 endpoints work on `acct_*` IDs created by either API.
This is a one-time op; no in-app UI for it in PR D. If we ever need a batch tool, add it under `/api/admin/stripe/backfill-capability/route.ts` with `requireRole('owner','admin')`.

## 6. Surcharge disclosure (legal — not Stripe-specific)

PR B's "Pass surcharge to buyer" toggle adds the 2.9% + 30¢ card fee as a buyer-visible line item. US state laws vary (CA bans surcharges in some retail contexts; CO requires a 4% cap; NY requires upfront disclosure). Before enabling the toggle for any pilot org operating in those states, check with counsel. The buyer-facing receipt should show the surcharge as a "Service Fee", not absorbed into the subtotal.

This isn't blocking for PR B-prime (the toggle ships disabled by default).

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Onboarding redirect lands on Stripe error page "Platform not configured" | Branding not set | Run step 2. |
| `account.updated` never fires after onboarding completes | Connect events not enabled on webhook endpoint | Run step 4. |
| `stripe.v2.core.accounts.create` returns `403 platform_not_eligible` | Connect not enabled or v2 not provisioned | Run step 1; if step 3 fails, contact Stripe support. |
| Returning users see "Connect Stripe" button instead of "Connected" pill | `stripe_account_status` is null in DB but account exists in Stripe | Check the `account.updated` webhook fired (Stripe dashboard → Webhooks → endpoint → Recent attempts). If it fired but DB didn't update, check Vercel logs for the webhook handler. |

## Rollback

If you need to disconnect a seller's account:

1. Find the org's `stripe_account_id` in Supabase (`select stripe_account_id from organizations where slug = 'org-slug'`).
2. In the Stripe dashboard at <https://dashboard.stripe.com/connect/accounts>, find the account, click **Reject account** (or **Detach** if available in v2).
3. The `account.updated` webhook will fire and set `stripe_account_status` to `disabled`. The seller's UI will revert to the "Connect Stripe" CTA.
4. To fully delete: also clear `stripe_account_id` in Supabase. The org can re-onboard fresh.

## Related files

- Migration: `supabase/migrations/20260511000000_add_org_stripe_connect.sql`
- Connect API routes: `app/api/settings/stripe/connect/route.ts`, `app/api/settings/stripe/return/route.ts`, `app/api/settings/stripe/kpis/route.ts`
- Webhook handler: `app/api/webhooks/stripe/route.ts` (`case 'account.updated'`)
- Settings page: `app/settings/payments/page.tsx`
- Schema reference: `docs/architecture/supabase-schema-playbook.md` → "Table organizations"
