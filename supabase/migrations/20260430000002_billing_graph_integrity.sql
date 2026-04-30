-- Phase 0A.3 + 0A.4 (bundled): Billing graph integrity
--
-- Issue #237 Phase 4 + Phase 5.
--
-- 0A.3 (Phase 4): enforce one subscription row per org via UNIQUE index, and
--   add FKs from invoices.{subscription_id, contract_id, proposal_id} to their
--   parent rows with ON DELETE SET NULL.
--
-- 0A.4 (Phase 5): enforce that an invoice's org_id matches its linked
--   subscription's org_id. Issue #237 wrote this as a CHECK with a subquery,
--   which Postgres does not allow (CHECK cannot reference other tables).
--   Implemented as a BEFORE INSERT OR UPDATE trigger instead — same intent,
--   correct mechanism.
--
-- Prerequisites verified on staging immediately before this migration ran:
--   duplicate_org_subs        = 0
--   bad_invoice_sub_fk        = 0
--   bad_invoice_contract_fk   = 0
--   bad_invoice_proposal_fk   = 0
--   invoice_sub_org_mismatch  = 0
--
-- Webhook prerequisite: PR #242 (subscriptions UPSERT on org_id) merged
-- before this migration ships. Without that fix, real production resubscribes
-- would attempt a second INSERT and the UNIQUE index would reject them.

begin;

-- ---------------------------------------------------------------------------
-- 0A.3: one subscription row per org
-- ---------------------------------------------------------------------------

-- 0A.1 created a non-unique idx on subscriptions(org_id). Replace it with the
-- unique index so we don't carry two indexes on the same column. The unique
-- index is itself a b-tree, so FK / lookup queries still get an index scan.
drop index if exists public.subscriptions_org_id_idx;

create unique index if not exists subscriptions_org_id_unique
  on public.subscriptions (org_id);

-- ---------------------------------------------------------------------------
-- 0A.3: invoice FKs (idempotent — guarded by pg_constraint lookups)
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'invoices_subscription_id_fkey'
      and conrelid = 'public.invoices'::regclass
  ) then
    alter table public.invoices
      add constraint invoices_subscription_id_fkey
      foreign key (subscription_id) references public.subscriptions(id)
      on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'invoices_contract_id_fkey'
      and conrelid = 'public.invoices'::regclass
  ) then
    alter table public.invoices
      add constraint invoices_contract_id_fkey
      foreign key (contract_id) references public.contracts(id)
      on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'invoices_proposal_id_fkey'
      and conrelid = 'public.invoices'::regclass
  ) then
    alter table public.invoices
      add constraint invoices_proposal_id_fkey
      foreign key (proposal_id) references public.proposals(id)
      on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 0A.4: invoice / subscription org-match enforcement (trigger, not CHECK)
-- ---------------------------------------------------------------------------

create or replace function public.invoices_subscription_org_match()
returns trigger
language plpgsql
as $$
declare
  sub_org_id uuid;
begin
  if new.subscription_id is null then
    return new;
  end if;

  select s.org_id into sub_org_id
  from public.subscriptions s
  where s.id = new.subscription_id;

  -- If the subscription doesn't exist, the FK will reject this on commit.
  -- Don't raise here — let the FK produce the canonical error.
  if sub_org_id is null then
    return new;
  end if;

  if new.org_id is distinct from sub_org_id then
    raise exception
      'invoices.org_id (%) does not match subscriptions.org_id (%) for subscription_id %',
      new.org_id, sub_org_id, new.subscription_id
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists invoices_subscription_org_match_trigger on public.invoices;

create trigger invoices_subscription_org_match_trigger
  before insert or update of org_id, subscription_id on public.invoices
  for each row
  execute function public.invoices_subscription_org_match();

-- ---------------------------------------------------------------------------
-- Defensive post-apply verification
-- ---------------------------------------------------------------------------

do $$
declare
  duplicate_org_subs        bigint;
  bad_invoice_sub_fk        bigint;
  bad_invoice_contract_fk   bigint;
  bad_invoice_proposal_fk   bigint;
  invoice_sub_org_mismatch  bigint;
begin
  select count(*) into duplicate_org_subs
  from (
    select org_id from public.subscriptions
    group by org_id having count(*) > 1
  ) x;

  select count(*) into bad_invoice_sub_fk
  from public.invoices i
  where i.subscription_id is not null
    and not exists (select 1 from public.subscriptions s where s.id = i.subscription_id);

  select count(*) into bad_invoice_contract_fk
  from public.invoices i
  where i.contract_id is not null
    and not exists (select 1 from public.contracts c where c.id = i.contract_id);

  select count(*) into bad_invoice_proposal_fk
  from public.invoices i
  where i.proposal_id is not null
    and not exists (select 1 from public.proposals p where p.id = i.proposal_id);

  select count(*) into invoice_sub_org_mismatch
  from public.invoices i
  join public.subscriptions s on s.id = i.subscription_id
  where i.org_id is distinct from s.org_id;

  if duplicate_org_subs       <> 0
     or bad_invoice_sub_fk      <> 0
     or bad_invoice_contract_fk <> 0
     or bad_invoice_proposal_fk <> 0
     or invoice_sub_org_mismatch <> 0
  then
    raise exception
      'billing_graph_integrity migration: residual integrity violations '
      '(dup_subs=%, bad_sub_fk=%, bad_contract_fk=%, bad_proposal_fk=%, org_mismatch=%)',
      duplicate_org_subs, bad_invoice_sub_fk, bad_invoice_contract_fk,
      bad_invoice_proposal_fk, invoice_sub_org_mismatch;
  end if;
end $$;

commit;
