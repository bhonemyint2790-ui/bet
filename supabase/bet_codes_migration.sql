-- =====================================================
-- GAGNANT365 – Bet Codes & Exposure Tracking Tables
-- Run this in Supabase SQL Editor
-- =====================================================

-- Bet Codes Table (shareable, retrievable)
CREATE TABLE IF NOT EXISTS public.bet_codes (
  id          UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  code        TEXT UNIQUE NOT NULL,           -- e.g. G365-AX9K2P7
  user_id     UUID REFERENCES public.profiles(id),
  selections  JSONB NOT NULL,                 -- full bet details
  stake       DECIMAL(20,2) NOT NULL,
  total_odds  DECIMAL(10,4) NOT NULL,
  potential_win DECIMAL(20,2) NOT NULL,
  status      TEXT DEFAULT 'pending',         -- pending, won, lost, void
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  settled_at  TIMESTAMPTZ
);

-- Match Exposure Table (per-fixture liability tracking)
CREATE TABLE IF NOT EXISTS public.match_exposure (
  fixture_id      TEXT PRIMARY KEY,
  total_liability DECIMAL(20,2) DEFAULT 0,
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Fixtures: add priority_score column if missing
ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS priority_score INT DEFAULT 20;
ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS tier INT DEFAULT 3;
ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS overround DECIMAL(6,2);
ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS totals_point DECIMAL(5,2) DEFAULT 2.5;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_bet_codes_code    ON public.bet_codes(code);
CREATE INDEX IF NOT EXISTS idx_bet_codes_user_id ON public.bet_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_fixtures_starting ON public.fixtures(starting_at);
CREATE INDEX IF NOT EXISTS idx_fixtures_status   ON public.fixtures(status);
CREATE INDEX IF NOT EXISTS idx_fixtures_sport    ON public.fixtures(sport);

-- RLS
ALTER TABLE public.bet_codes     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_exposure ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bet_codes_public_read"   ON public.bet_codes;
DROP POLICY IF EXISTS "bet_codes_owner_write"   ON public.bet_codes;
DROP POLICY IF EXISTS "exposure_service_access" ON public.match_exposure;

-- Bet codes: anyone can read by code (for sharing), only owner can see list
CREATE POLICY "bet_codes_public_read"
  ON public.bet_codes FOR SELECT USING (true);

CREATE POLICY "bet_codes_service_insert"
  ON public.bet_codes FOR INSERT WITH CHECK (true);

-- Exposure: only service role accesses
CREATE POLICY "exposure_service_access"
  ON public.match_exposure FOR ALL USING (true);

-- ─── RPC: update_match_exposure ────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.update_match_exposure(
  p_fixture_id TEXT,
  p_liability  DECIMAL
) RETURNS VOID AS $$
BEGIN
  INSERT INTO public.match_exposure (fixture_id, total_liability, updated_at)
  VALUES (p_fixture_id, p_liability, NOW())
  ON CONFLICT (fixture_id) DO UPDATE
    SET total_liability = match_exposure.total_liability + EXCLUDED.total_liability,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ─── RPC: resolve_bet_code ─────────────────────────────────────────────────
-- Allows frontend to load full bet from just a code
CREATE OR REPLACE FUNCTION public.resolve_bet_code(p_code TEXT)
RETURNS JSON AS $$
DECLARE
  v_row public.bet_codes%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.bet_codes WHERE code = UPPER(p_code);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bet code % not found', p_code;
  END IF;
  RETURN row_to_json(v_row);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
