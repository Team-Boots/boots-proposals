-- Make handle_new_user() invite-aware.
--
-- When an admin invites a user via inviteUserByEmail(), the invitation passes
-- metadata (invited_to_org_id, invited_with_role) through raw_user_meta_data.
-- This trigger now detects that metadata and creates the profile + org_members
-- row for the INVITED org instead of creating a spurious personal org.
--
-- Fixes: Bug 3 (invisible pending invites), Bug 5 (race condition),
--        Bug 8 (trigger creates spurious org for invited users)

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  new_org_id UUID;
  org_slug TEXT;
  org_name TEXT;
  user_name TEXT;
  pending_org_id UUID;
  pending_role TEXT;
BEGIN
  user_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    CASE WHEN NEW.email IS NOT NULL THEN split_part(NEW.email, '@', 1) ELSE NULL END,
    'User ' || substr(NEW.id::text, 1, 8)
  );

  -- Check if user was invited to an existing org
  pending_org_id := (NEW.raw_user_meta_data->>'invited_to_org_id')::UUID;

  IF pending_org_id IS NOT NULL THEN
    pending_role := COALESCE(NEW.raw_user_meta_data->>'invited_with_role', 'member');

    -- Create profile pointing to the invited org (not a new personal org)
    INSERT INTO profiles (id, full_name, active_org_id)
    VALUES (NEW.id, user_name, pending_org_id);

    -- Create org membership with the invited role
    INSERT INTO org_members (org_id, profile_id, role, invited_at, accepted_at)
    VALUES (pending_org_id, NEW.id, pending_role, now(), now());

    RETURN NEW;
  END IF;

  -- Normal signup: create personal org (existing behavior)
  org_name := COALESCE(NEW.raw_user_meta_data->>'org_name', user_name || '''s Org');

  org_slug := lower(regexp_replace(org_name, '[^a-zA-Z0-9]+', '-', 'g'));
  org_slug := trim(both '-' from org_slug);
  org_slug := org_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO organizations (name, slug)
  VALUES (org_name, org_slug)
  RETURNING id INTO new_org_id;

  INSERT INTO profiles (id, full_name, active_org_id)
  VALUES (NEW.id, user_name, new_org_id);

  INSERT INTO org_members (org_id, profile_id, role, accepted_at)
  VALUES (new_org_id, NEW.id, 'owner', now());

  RETURN NEW;
END;
$function$;
