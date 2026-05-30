-- Adds Stripe Connect onboarding state to organizations.
--
-- Distinct from the existing billing fields:
--   stripe_customer_id      = the org as a Boots SaaS subscriber (paying us)
--   stripe_subscription_id  = the org's active Boots subscription
--   stripe_account_id       = the org's Connect account (their merchant identity)
--   stripe_account_status   = lifecycle of the Connect account
--
-- Both columns are nullable so existing orgs need no backfill.
-- UNIQUE on a nullable column treats every NULL as distinct in Postgres,
-- so multiple orgs can have stripe_account_id IS NULL without conflict.
-- The UNIQUE constraint auto-creates a B-tree index used by webhook lookups
-- when account.updated arrives (event.account = stripe_account_id).

alter table public.organizations
  add column stripe_account_id text unique,
  add column stripe_account_status text;

comment on column public.organizations.stripe_account_id is
  'Stripe Connect account ID (acct_*) for this org as a merchant. Created via Accounts v2 API with controller properties (dashboard.type=full, losses.payments=stripe, fees.payer=account, requirement_collection=stripe). Distinct from stripe_customer_id which represents the org as a Boots SaaS subscriber.';

comment on column public.organizations.stripe_account_status is
  'Lifecycle of the Connect account: pending|restricted|enabled|disabled (mirrors Stripe v2 capability state). Updated by the account.updated webhook handler. Not constrained to an enum because Stripe may add new statuses.';
