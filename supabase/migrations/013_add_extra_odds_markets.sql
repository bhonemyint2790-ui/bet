-- Add extended betting market columns to fixtures table
ALTER TABLE fixtures 
ADD COLUMN IF NOT EXISTS odds_btts_yes NUMERIC,
ADD COLUMN IF NOT EXISTS odds_btts_no NUMERIC,
ADD COLUMN IF NOT EXISTS odds_over_15 NUMERIC,
ADD COLUMN IF NOT EXISTS odds_under_15 NUMERIC,
ADD COLUMN IF NOT EXISTS odds_over_35 NUMERIC,
ADD COLUMN IF NOT EXISTS odds_under_35 NUMERIC;

-- Add indexes for performance if needed
CREATE INDEX IF NOT EXISTS idx_fixtures_status ON fixtures(status);
CREATE INDEX IF NOT EXISTS idx_fixtures_starting_at ON fixtures(starting_at);
