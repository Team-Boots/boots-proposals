-- ============================================================
-- MIGRATION 026: Phone auth support
-- ============================================================
-- Update handle_new_user() to handle phone-only signups
-- where NEW.email may be NULL (Twilio SMS OTP flow).

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id UUID;
  org_slug TEXT;
  org_name TEXT;
  user_name TEXT;
BEGIN
  user_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    CASE WHEN NEW.email IS NOT NULL THEN split_part(NEW.email, '@', 1) ELSE NULL END,
    'User ' || substr(NEW.id::text, 1, 8)
  );
  org_name := COALESCE(NEW.raw_user_meta_data->>'org_name', user_name || '''s Org');

  -- Generate a URL-safe slug from org name
  org_slug := lower(regexp_replace(org_name, '[^a-zA-Z0-9]+', '-', 'g'));
  org_slug := trim(both '-' from org_slug);
  -- Append random suffix to ensure uniqueness
  org_slug := org_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- Create the organization
  INSERT INTO organizations (name, slug)
  VALUES (org_name, org_slug)
  RETURNING id INTO new_org_id;

  -- Create the profile
  INSERT INTO profiles (id, full_name, active_org_id)
  VALUES (NEW.id, user_name, new_org_id);

  -- Create membership as owner
  INSERT INTO org_members (org_id, profile_id, role, accepted_at)
  VALUES (new_org_id, NEW.id, 'owner', now());

  RETURN NEW;
END;
$$;
