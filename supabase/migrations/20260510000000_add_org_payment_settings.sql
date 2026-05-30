-- =====================================================
-- organizations — payment & deposit config (PR B)
-- =====================================================
-- Adds the org-level configuration columns that PR D (deposit
-- capture, per docs/architecture/04-deposit-capture-prd.md) will
-- read from at the buyer Pay step, and that the Pricing & Payments
-- settings page persists. PR B is config-only; no money moves.
-- All columns are additive with safe defaults; existing orgs land
-- on a sensible default policy (40% deposit, all major methods on,
-- absorb the surcharge, Stripe Tax) without any backfill required.

ALTER TABLE public.organizations
  ADD COLUMN deposit_policy_type text NOT NULL DEFAULT 'percentage'
    CHECK (deposit_policy_type IN ('percentage','fixed','milestone','none')),
  ADD COLUMN deposit_default_percent integer DEFAULT 40
    CHECK (deposit_default_percent IS NULL OR (deposit_default_percent >= 0 AND deposit_default_percent <= 100)),
  ADD COLUMN deposit_default_fixed_cents integer
    CHECK (deposit_default_fixed_cents IS NULL OR deposit_default_fixed_cents >= 0),
  ADD COLUMN balance_due_trigger text NOT NULL DEFAULT 'project_launch'
    CHECK (balance_due_trigger IN ('project_launch','on_signature','milestone','net_terms')),
  ADD COLUMN accepted_payment_methods jsonb NOT NULL DEFAULT '["card","ach","wallet"]'::jsonb,
  ADD COLUMN pass_surcharge_to_buyer boolean NOT NULL DEFAULT false,
  ADD COLUMN tax_mode text NOT NULL DEFAULT 'stripe_tax'
    CHECK (tax_mode IN ('stripe_tax','manual','none'));

COMMENT ON COLUMN public.organizations.deposit_policy_type IS
  'How this org collects deposits at signature. percentage uses deposit_default_percent; fixed uses deposit_default_fixed_cents; milestone defers to per-proposal milestone schedule (UI lives in proposal editor, not here); none means no deposit collected at signature.';

COMMENT ON COLUMN public.organizations.deposit_default_percent IS
  'Default deposit % applied to new proposals when deposit_policy_type=percentage. Values 0-100. NULL when policy is fixed/milestone/none. Per-proposal override is allowed in the proposal editor (future PR).';

COMMENT ON COLUMN public.organizations.deposit_default_fixed_cents IS
  'Default deposit dollar amount in cents when deposit_policy_type=fixed. NULL otherwise. Per-proposal override is allowed in the proposal editor.';

COMMENT ON COLUMN public.organizations.balance_due_trigger IS
  'When the remainder after the deposit is due. project_launch is the default and means balance invoiced at kickoff. on_signature means the full amount is due at signing (deposit policy ignored). milestone defers to per-proposal milestone schedule. net_terms hands off to QuickBooks/manual invoicing.';

COMMENT ON COLUMN public.organizations.accepted_payment_methods IS
  'Array of method codes the buyer can use at the deposit Pay step. Allowed codes: card, ach, wallet, wire, pay_in_4. Default ["card","ach","wallet"]. PR D (deposit capture) reads this to drive the PaymentMethodSelector.';

COMMENT ON COLUMN public.organizations.pass_surcharge_to_buyer IS
  'TRUE adds the 2.9% + $0.30 card processing fee as a line item charged to the buyer. FALSE absorbs it into the org payout. Read by PR D when computing PaymentIntent amount on card method.';

COMMENT ON COLUMN public.organizations.tax_mode IS
  'How sales tax is computed on deposit/balance invoices. stripe_tax delegates to Stripe Tax (auto per-state). manual lets the seller set a flat rate per proposal (future). none disables tax line items.';
