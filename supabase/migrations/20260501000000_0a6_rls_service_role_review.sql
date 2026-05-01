-- 0A.6 — RLS Service-Role Review (Issue #237 finding G)
--
-- Three small, related security-hygiene fixes:
--   1. Drop the misleading "Service role only" policy on invite_codes
--      (dead code: scoped to authenticated, but checks service_role —
--      could never evaluate true; service_role bypasses RLS anyway).
--   2. Align proposal_context org-isolation policy with peer tables
--      (was TO public, should be TO authenticated like org_brain et al).
--   3. Pin search_path on the invoices_subscription_org_match trigger
--      function shipped in PR #243 (clears Supabase advisor warning
--      function_search_path_mutable).

begin;

drop policy if exists "Service role only" on public.invite_codes;

drop policy if exists "proposal_context_org_isolation" on public.proposal_context;

create policy "proposal_context_org_isolation"
  on public.proposal_context
  as permissive
  for all
  to authenticated
  using (org_id = active_org_id())
  with check (org_id = active_org_id());

alter function public.invoices_subscription_org_match()
  set search_path = public, pg_temp;

commit;

do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'invite_codes'
      and policyname = 'Service role only'
  ) then
    raise exception '0A.6: "Service role only" policy still present on invite_codes';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'proposal_context'
      and policyname = 'proposal_context_org_isolation'
      and roles = '{authenticated}'
  ) then
    raise exception '0A.6: proposal_context policy not scoped to {authenticated}';
  end if;

  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'invoices_subscription_org_match'
      and 'search_path=public, pg_temp' = any(p.proconfig)
  ) then
    raise exception '0A.6: invoices_subscription_org_match search_path not pinned';
  end if;
end$$;
