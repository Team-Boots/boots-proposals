-- Onboarding handoff (PR E): private Storage bucket for rendered signed PDFs.
--
-- Path convention: signed-pdfs/{org_id}/{proposal_id}.pdf
-- Buyers download via short-lived signed URLs minted by the server after
-- the buyer's email is verified against the proposal's signer; org members
-- can read their own org's PDFs directly via the RLS policies below.
--
-- Pattern matches the client-assets bucket (20260428000001) — four explicit
-- per-operation policies, not a single FOR ALL policy. Cleaner USING vs
-- WITH CHECK semantics.

insert into storage.buckets (id, name, public)
values ('signed-pdfs', 'signed-pdfs', false)
on conflict (id) do nothing;

create policy "Org members can read signed-pdfs"
  on storage.objects
  for select
  using (
    bucket_id = 'signed-pdfs'
    and (storage.foldername(name))[1] = (select active_org_id()::text)
  );

create policy "Org members can upload signed-pdfs"
  on storage.objects
  for insert
  with check (
    bucket_id = 'signed-pdfs'
    and (storage.foldername(name))[1] = (select active_org_id()::text)
  );

create policy "Org members can update signed-pdfs"
  on storage.objects
  for update
  using (
    bucket_id = 'signed-pdfs'
    and (storage.foldername(name))[1] = (select active_org_id()::text)
  );

create policy "Org members can delete signed-pdfs"
  on storage.objects
  for delete
  using (
    bucket_id = 'signed-pdfs'
    and (storage.foldername(name))[1] = (select active_org_id()::text)
  );
