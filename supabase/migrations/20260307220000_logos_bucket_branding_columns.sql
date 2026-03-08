-- Logo storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('logos', 'logos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policy: org members can manage their org's logos
CREATE POLICY "Org members can manage logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'logos' AND (storage.foldername(name))[1] = (SELECT active_org_id()::text))
  WITH CHECK (bucket_id = 'logos' AND (storage.foldername(name))[1] = (SELECT active_org_id()::text));

-- Published branding snapshot for white-labeled public links
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS published_branding JSONB DEFAULT NULL;
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS published_branding JSONB DEFAULT NULL;
