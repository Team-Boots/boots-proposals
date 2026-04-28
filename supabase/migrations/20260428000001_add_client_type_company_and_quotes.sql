-- Migration: clients page redesign — add type/company to clients, create client_quotes,
-- add client-assets storage bucket with org-folder isolation.
--
-- Pattern A RLS (matches public.clients): org_id = active_org_id() for SELECT;
-- writes additionally gated by has_role('member'::text). Storage policies match the
-- logos bucket convention (org_id is the first folder segment).

-- 1. Extend clients table -----------------------------------------------------

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'Residential'
    CHECK (type IN ('Residential', 'Commercial')),
  ADD COLUMN IF NOT EXISTS company text;

-- 2. client_quotes table ------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.client_quotes (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id           uuid REFERENCES public.clients(id) ON DELETE CASCADE,
  status              text NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'accepted', 'rejected')),
  quote_type          text NOT NULL DEFAULT 'Quote'
                        CHECK (quote_type IN ('Quote', 'Proposal')),
  service             text,
  service_description text,
  discounted_quote    numeric(10, 2),
  deposit_paid        boolean NOT NULL DEFAULT false,
  photo_path          text,
  signature_path      text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS client_quotes_client_id_idx
  ON public.client_quotes (client_id);

CREATE INDEX IF NOT EXISTS client_quotes_org_id_idx
  ON public.client_quotes (org_id);

ALTER TABLE public.client_quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "client_quotes_select"
  ON public.client_quotes
  FOR SELECT
  USING (org_id = active_org_id());

CREATE POLICY "client_quotes_insert"
  ON public.client_quotes
  FOR INSERT
  WITH CHECK (org_id = active_org_id() AND has_role('member'::text));

CREATE POLICY "client_quotes_update"
  ON public.client_quotes
  FOR UPDATE
  USING (org_id = active_org_id() AND has_role('member'::text));

CREATE POLICY "client_quotes_delete"
  ON public.client_quotes
  FOR DELETE
  USING (org_id = active_org_id() AND has_role('member'::text));

CREATE TRIGGER client_quotes_updated_at
  BEFORE UPDATE ON public.client_quotes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Storage bucket: client-assets -------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('client-assets', 'client-assets', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Org members can read client-assets"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'client-assets'
    AND (storage.foldername(name))[1] = (SELECT active_org_id()::text)
  );

CREATE POLICY "Org members can upload client-assets"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'client-assets'
    AND (storage.foldername(name))[1] = (SELECT active_org_id()::text)
  );

CREATE POLICY "Org members can update client-assets"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'client-assets'
    AND (storage.foldername(name))[1] = (SELECT active_org_id()::text)
  );

CREATE POLICY "Org members can delete client-assets"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'client-assets'
    AND (storage.foldername(name))[1] = (SELECT active_org_id()::text)
  );
