-- Migration: integrations_oauth_state
-- Purpose: Add CSRF state token column for OAuth handshake.
--          /connect generates state → stored on pending row.
--          /callback validates state matches and clears it.
-- Scope:   Additive.

ALTER TABLE public.connected_sources
  ADD COLUMN oauth_state text;

COMMENT ON COLUMN public.connected_sources.oauth_state IS
  'Random CSRF token generated at /connect; validated at /callback. Cleared after successful exchange.';

-- Partial index: only rows mid-handshake. Enables fast state -> row lookup in callback.
CREATE INDEX idx_connected_sources_oauth_state
  ON public.connected_sources (oauth_state)
  WHERE oauth_state IS NOT NULL;
