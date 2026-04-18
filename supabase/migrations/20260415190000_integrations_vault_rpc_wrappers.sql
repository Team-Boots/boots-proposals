-- Migration: integrations_vault_rpc_wrappers
-- Purpose: Expose Supabase Vault to app code via SECURITY DEFINER wrappers
--          in public, since the `vault` schema is not on PostgREST's search path.
-- Scope:   Additive. Only service_role can execute.
-- Depends on: supabase_vault extension (already installed, schema = vault)

-- 1. Store a secret. Returns the vault.secrets.id (uuid).
CREATE OR REPLACE FUNCTION public.vault_store_secret(
  secret_value text,
  secret_name  text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault
AS $$
DECLARE
  new_id uuid;
BEGIN
  IF secret_value IS NULL OR length(secret_value) = 0 THEN
    RAISE EXCEPTION 'vault_store_secret: secret_value must be non-empty';
  END IF;

  new_id := vault.create_secret(secret_value, secret_name);
  RETURN new_id;
END;
$$;

COMMENT ON FUNCTION public.vault_store_secret(text, text) IS
  'Store an encrypted secret in Supabase Vault. Returns the vault.secrets.id. Service role only.';

REVOKE ALL ON FUNCTION public.vault_store_secret(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.vault_store_secret(text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vault_store_secret(text, text) TO service_role;

-- 2. Read a secret by id. Returns plaintext or raises if not found.
CREATE OR REPLACE FUNCTION public.vault_read_secret(secret_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault
AS $$
DECLARE
  plaintext text;
BEGIN
  IF secret_id IS NULL THEN
    RAISE EXCEPTION 'vault_read_secret: secret_id must not be null';
  END IF;

  SELECT decrypted_secret INTO plaintext
  FROM vault.decrypted_secrets
  WHERE id = secret_id;

  IF plaintext IS NULL THEN
    RAISE EXCEPTION 'vault_read_secret: no secret found for id %', secret_id;
  END IF;

  RETURN plaintext;
END;
$$;

COMMENT ON FUNCTION public.vault_read_secret(uuid) IS
  'Decrypt and return a Vault secret by id. Raises if not found. Service role only.';

REVOKE ALL ON FUNCTION public.vault_read_secret(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.vault_read_secret(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vault_read_secret(uuid) TO service_role;
