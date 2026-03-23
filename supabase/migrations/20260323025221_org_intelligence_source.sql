-- Add intelligence source columns to organizations table.
-- Stores the user's onboarding intelligence source so they can verify,
-- correct, or re-scrape if the initial data was wrong (e.g. wrong business
-- pulled from a common name).

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS website_url text,
  ADD COLUMN IF NOT EXISTS intelligence_source text CHECK (
    intelligence_source IS NULL
    OR intelligence_source = ANY (ARRAY['website', 'linkedin', 'manual'])
  );

COMMENT ON COLUMN public.organizations.website_url IS 'User-provided website URL from onboarding — used for scraping and re-scraping';
COMMENT ON COLUMN public.organizations.intelligence_source IS 'How the org brain was initially populated: website scrape, linkedin paste, or manual description';
