-- =====================================================
-- SCHEMA v2: Full live betting schema
-- Run this in Supabase SQL Editor
-- =====================================================

-- Leagues table
CREATE TABLE IF NOT EXISTS leagues (
  id BIGINT PRIMARY KEY,
  name TEXT,
  flag_url TEXT,
  country TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Fixtures table (extended)
CREATE TABLE IF NOT EXISTS fixtures (
  id BIGINT PRIMARY KEY,
  league_id BIGINT REFERENCES leagues(id),
  league_name TEXT,
  league_flag TEXT,
  home_team TEXT,
  away_team TEXT,
  home_logo TEXT,
  away_logo TEXT,
  score_h INTEGER DEFAULT 0,
  score_a INTEGER DEFAULT 0,
  status TEXT DEFAULT 'upcoming', -- 'live', 'upcoming', 'finished'
  minute INTEGER,
  starting_at TIMESTAMP WITH TIME ZONE,
  odds_1 TEXT,
  odds_x TEXT,
  odds_2 TEXT,
  odds_over TEXT,
  odds_under TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add missing columns if table already exists
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS league_name TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS league_flag TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS home_logo TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS away_logo TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS odds_over TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS odds_under TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Enable RLS
ALTER TABLE leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE fixtures ENABLE ROW LEVEL SECURITY;

-- Drop old policies if they exist
DROP POLICY IF EXISTS "Allow public read access to leagues" ON leagues;
DROP POLICY IF EXISTS "Allow authenticated users to insert leagues" ON leagues;
DROP POLICY IF EXISTS "Allow authenticated users to update leagues" ON leagues;
DROP POLICY IF EXISTS "Allow public read access to fixtures" ON fixtures;
DROP POLICY IF EXISTS "Allow authenticated users to insert fixtures" ON fixtures;
DROP POLICY IF EXISTS "Allow authenticated users to update fixtures" ON fixtures;

-- Public read policies
CREATE POLICY "Allow public read access to leagues" ON leagues FOR SELECT USING (true);
CREATE POLICY "Allow public read access to fixtures" ON fixtures FOR SELECT USING (true);

-- Service role can do everything (edge functions use service role)
CREATE POLICY "Service role full access leagues" ON leagues FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access fixtures" ON fixtures FOR ALL USING (true) WITH CHECK (true);

-- Indices for performance
CREATE INDEX IF NOT EXISTS idx_fixtures_status ON fixtures(status);
CREATE INDEX IF NOT EXISTS idx_fixtures_league_id ON fixtures(league_id);
CREATE INDEX IF NOT EXISTS idx_fixtures_starting_at ON fixtures(starting_at);
CREATE INDEX IF NOT EXISTS idx_fixtures_updated_at ON fixtures(updated_at);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS fixtures_updated_at ON fixtures;
CREATE TRIGGER fixtures_updated_at
  BEFORE UPDATE ON fixtures
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Enable Realtime on fixtures (idempotent — safe to re-run)
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE fixtures;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Add real Double Chance and DNB odds directly from API
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS home_team_id BIGINT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS away_team_id BIGINT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS country_flag TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS odds_dc_1x TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS odds_dc_12 TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS odds_dc_x2 TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS odds_dnb_1 TEXT;
ALTER TABLE fixtures ADD COLUMN IF NOT EXISTS odds_dnb_2 TEXT;
