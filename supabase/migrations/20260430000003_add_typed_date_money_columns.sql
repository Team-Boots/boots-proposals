-- Phase 0A.5: Type migration — dates and money columns
--
-- Issue #237 Phase 6.
--
-- Adds strongly-typed columns alongside the existing free-text columns:
--   proposals.proposal_date           date
--   contracts.effective_on            date
--   contracts.signed_on               date
--   contracts.total_value_amount      numeric(12,2)
--
-- Legacy text columns (proposals.date, contracts.{effective_date, signed_date,
-- total_value}) are NOT dropped here. They remain authoritative; new typed
-- columns "shadow" them. App handlers dual-write both. A later cleanup PR will
-- drop the text columns after a soak window.
--
-- Pre-apply staging audit (2026-04-30):
--   contracts.effective_date ISO       = 14 / 17 rows
--   contracts.signed_date ISO          = 5  / 17 rows
--   contracts.total_value parseable    = 15 / 17 rows
--   proposals.date ISO                 = 0  / 64 rows  (all "Month YYYY" text)
--
-- The proposals.date backfill is therefore expected to be 0/64. The defensive
-- DO block at the bottom only raises if a parseable row was missed — not if
-- there were no parseable rows to begin with.

begin;

-- ---------------------------------------------------------------------------
-- proposals.proposal_date
-- ---------------------------------------------------------------------------

alter table public.proposals
  add column if not exists proposal_date date;

create index if not exists proposals_proposal_date_idx
  on public.proposals (proposal_date)
  where proposal_date is not null;

-- ---------------------------------------------------------------------------
-- contracts.effective_on / signed_on / total_value_amount
-- ---------------------------------------------------------------------------

alter table public.contracts
  add column if not exists effective_on date,
  add column if not exists signed_on date,
  add column if not exists total_value_amount numeric(12,2);

create index if not exists contracts_effective_on_idx
  on public.contracts (effective_on)
  where effective_on is not null;

create index if not exists contracts_signed_on_idx
  on public.contracts (signed_on)
  where signed_on is not null;

-- ---------------------------------------------------------------------------
-- Backfill (guarded by regex; idempotent via "where typed is null")
-- ---------------------------------------------------------------------------

update public.proposals
   set proposal_date = nullif(trim(date), '')::date
 where proposal_date is null
   and nullif(trim(date), '') ~ '^\d{4}-\d{2}-\d{2}$';

update public.contracts
   set effective_on = nullif(trim(effective_date), '')::date
 where effective_on is null
   and nullif(trim(effective_date), '') ~ '^\d{4}-\d{2}-\d{2}$';

update public.contracts
   set signed_on = nullif(trim(signed_date), '')::date
 where signed_on is null
   and nullif(trim(signed_date), '') ~ '^\d{4}-\d{2}-\d{2}$';

update public.contracts
   set total_value_amount = (regexp_replace(total_value, '[^0-9\.\-]', '', 'g'))::numeric(12,2)
 where total_value_amount is null
   and nullif(trim(total_value), '') is not null
   and regexp_replace(total_value, '[^0-9\.\-]', '', 'g') ~ '^-?\d+(\.\d+)?$';

-- ---------------------------------------------------------------------------
-- Defensive: raise if a parseable row was missed by the backfill
-- (does NOT raise on rows whose source text is unparseable — those stay null)
-- ---------------------------------------------------------------------------

do $$
declare
  missed_eff int;
  missed_sig int;
  missed_tv  int;
  missed_pd  int;
begin
  select count(*) into missed_eff
    from public.contracts
   where effective_on is null
     and nullif(trim(effective_date), '') ~ '^\d{4}-\d{2}-\d{2}$';

  select count(*) into missed_sig
    from public.contracts
   where signed_on is null
     and nullif(trim(signed_date), '') ~ '^\d{4}-\d{2}-\d{2}$';

  select count(*) into missed_tv
    from public.contracts
   where total_value_amount is null
     and nullif(trim(total_value), '') is not null
     and regexp_replace(total_value, '[^0-9\.\-]', '', 'g') ~ '^-?\d+(\.\d+)?$';

  select count(*) into missed_pd
    from public.proposals
   where proposal_date is null
     and nullif(trim(date), '') ~ '^\d{4}-\d{2}-\d{2}$';

  if missed_eff > 0 or missed_sig > 0 or missed_tv > 0 or missed_pd > 0 then
    raise exception 'backfill incomplete: effective_on missed=%, signed_on missed=%, total_value_amount missed=%, proposal_date missed=%',
      missed_eff, missed_sig, missed_tv, missed_pd;
  end if;
end $$;

commit;
