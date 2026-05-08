-- PR D — Deposit Capture
-- Adds the deposits table for tracking buyer-side Stripe PaymentIntents
-- and cents-typed amount columns on proposals (frozen at publish).
--
-- Notes:
--   • `unique (proposal_id)` keeps one active deposit row per proposal;
--     the public pay-deposit route UPDATEs that row in place on retry.
--   • `amount_cents >= 50` is Stripe's USD card minimum (50¢).
--   • `status` is unconstrained text mirroring Stripe's PaymentIntent statuses
--     (pending|processing|succeeded|failed|cancelled) — kept loose so a future
--     Stripe-side status addition doesn't break webhook ingestion.
--   • Cents columns on proposals are written at publish time (not at pay time)
--     so the buyer pays exactly the number they saw, even if the seller later
--     changes their default deposit %.

-- A. Deposits table
create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  stripe_payment_intent_id text not null unique,
  amount_cents integer not null check (amount_cents >= 50),
  currency text not null default 'usd',
  status text not null default 'pending',
  payment_method text,
  application_fee_cents integer,
  buyer_email text,
  paid_at timestamptz,
  failure_code text,
  failure_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (proposal_id)
);

create index deposits_org_id_idx on public.deposits(org_id);
create index deposits_status_idx on public.deposits(status);

alter table public.deposits enable row level security;

create policy "deposits_select_own_org"
  on public.deposits
  for select
  using (org_id = active_org_id());

-- INSERT/UPDATE/DELETE intentionally omitted: only service role (pay-deposit route
-- + webhook handler) writes to this table. Authenticated users cannot mutate.

-- updated_at auto-touch trigger (mirrors pattern used elsewhere in the schema)
create trigger deposits_set_updated_at
  before update on public.deposits
  for each row execute function public.set_updated_at();

-- B. Cents-typed amount columns on proposals (frozen at publish)
alter table public.proposals
  add column total_amount_cents integer,
  add column deposit_amount_cents integer,
  add column deposit_paid_at timestamptz,
  add column stripe_payment_intent_id text;

-- C. One-time backfill of existing published proposals — total_amount_cents.
-- Defensively parses the formatted display string ("$12,800" → 1280000 cents).
-- Conservative regex: leaves NULL if the string doesn't match a clean money shape.
-- The Pay route's fail-closed gate (deposit_amount_cents IS NULL → 400) protects
-- against shipping a buyer-facing $0 charge from a parse miss.
update public.proposals
set total_amount_cents = (
  case
    when (pricing->>'total_amount') ~ '^\$?[0-9,]+(\.[0-9]+)?$'
      then ((regexp_replace(pricing->>'total_amount', '[^0-9.]', '', 'g'))::numeric * 100)::integer
    else null
  end
)
where status = 'published' and total_amount_cents is null;

-- D. Backfill deposit_amount_cents from each org's deposit policy. Mirrors the
-- logic in lib/stripe.ts deriveDepositCents() — the publish route writes both
-- columns going forward; this catches proposals published before PR D shipped.
update public.proposals p
set deposit_amount_cents = case o.deposit_policy_type
  when 'percentage' then ((p.total_amount_cents * coalesce(o.deposit_default_percent, 0)) / 100)::integer
  when 'fixed' then least(coalesce(o.deposit_default_fixed_cents, 0), p.total_amount_cents)
  else 0
end
from public.organizations o
where p.org_id = o.id
  and p.status = 'published'
  and p.total_amount_cents is not null
  and p.deposit_amount_cents is null;
