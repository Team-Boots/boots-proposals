-- Trust Ladder PRD, Phase 2: per-user welcome tour flag.
-- Tracks whether THIS user has seen the /welcome brain reveal tour.
-- Lives on profiles (not organizations) because teammates joining an
-- existing org should still see the tour on their first login, even
-- though the org's brain is already trained.
--
-- PRD: boots-operations/1_requirements_PRD/2026-04-08-transparency-trust-ladder.md §6

ALTER TABLE profiles
  ADD COLUMN completed_welcome_tour boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN profiles.completed_welcome_tour IS
  'Per-user flag: has this specific human seen the /welcome brain reveal tour? Set to true when they click the footer CTA on /welcome. Does not reset when org_brain is retrained — this is about the human, not the org.';
