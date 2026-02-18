-- Invite codes table for pilot launch gating
-- check_rls
CREATE TABLE public.invite_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  used_at TIMESTAMPTZ,
  used_by UUID REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ,
  notes TEXT
);

-- Enable RLS
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;

-- Only service_role can read/write invite codes
CREATE POLICY "Service role only" ON public.invite_codes
  FOR ALL USING (auth.role() = 'service_role');

-- Seed pilot invite codes
INSERT INTO public.invite_codes (code, notes) VALUES
  ('BOOTS-PILOT-001', 'Bestie - testing'),
  ('BOOTS-PILOT-002', 'Pilot user 2'),
  ('BOOTS-PILOT-003', 'Pilot user 3'),
  ('BOOTS-PILOT-004', 'Pilot user 4'),
  ('BOOTS-PILOT-005', 'Pilot user 5'),
  ('BOOTS-PILOT-006', 'Pilot user 6'),
  ('BOOTS-PILOT-007', 'Pilot user 7'),
  ('BOOTS-PILOT-008', 'Pilot user 8'),
  ('BOOTS-PILOT-009', 'Pilot user 9'),
  ('BOOTS-PILOT-010', 'Pilot user 10');

-- Index for fast code lookup
CREATE INDEX idx_invite_codes_code ON public.invite_codes(code);
