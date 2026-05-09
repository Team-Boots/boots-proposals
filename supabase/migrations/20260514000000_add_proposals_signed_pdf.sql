-- Onboarding handoff (PR E): persist a rendered PDF of the signed proposal.
--
-- The buyer-side Done step ("We're on — welcome aboard") needs a Download
-- Signed PDF CTA. The PDF is rendered asynchronously by the Fly worker
-- (handler: render-signed-pdf) using @react-pdf/renderer, uploaded to
-- Supabase Storage at signed-pdfs/{org_id}/{proposal_id}.pdf, and the
-- storage key is written back here. The Done step polls the column until
-- it's populated, then surfaces a signed-URL download.
--
-- Naming follows public.document_signatures.signed_pdf_storage_key — same
-- concept, same column name, no drift between the two signature pipelines.

alter table public.proposals
  add column if not exists signed_pdf_storage_key text;

comment on column public.proposals.signed_pdf_storage_key is
  'Supabase Storage object key for the rendered signed PDF. Populated by the worker render-signed-pdf job after a successful sign. Path shape: signed-pdfs/{org_id}/{proposal_id}.pdf. Null until the render job completes.';
