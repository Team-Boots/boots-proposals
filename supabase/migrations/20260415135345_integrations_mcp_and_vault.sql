-- ============================================================================
-- Migration: integrations_mcp_and_vault
-- Purpose: Convert connected_sources from direct-OAuth shape to MCP shape.
--          - Add mcp_server_url (queried on every agent chat call)
--          - Move OAuth tokens from plain text to Supabase Vault references
--          - Drop the now-unused plain-text token columns
--
-- Safe because connected_sources is empty and unreferenced by app code.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Add MCP + Vault columns
-- ----------------------------------------------------------------------------
ALTER TABLE public.connected_sources
  ADD COLUMN mcp_server_url          text,
  ADD COLUMN access_token_vault_id   uuid REFERENCES vault.secrets(id) ON DELETE SET NULL,
  ADD COLUMN refresh_token_vault_id  uuid REFERENCES vault.secrets(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.connected_sources.mcp_server_url IS
  'MCP server endpoint passed to Anthropic mcp_servers parameter (e.g. https://mcp.hubspot.com/mcp).';

COMMENT ON COLUMN public.connected_sources.access_token_vault_id IS
  'Reference to vault.secrets row holding the encrypted OAuth access token.';

COMMENT ON COLUMN public.connected_sources.refresh_token_vault_id IS
  'Reference to vault.secrets row holding the encrypted OAuth refresh token.';


-- ----------------------------------------------------------------------------
-- 2. Drop the plain-text token columns
-- ----------------------------------------------------------------------------
ALTER TABLE public.connected_sources
  DROP COLUMN access_token,
  DROP COLUMN refresh_token;


-- ============================================================================
-- End of migration
-- ============================================================================