-- Migration: Add missing columns for API enrichment and identification
-- These columns are required by the get-fixtures edge function to store 
-- provider-specific IDs and properly match team identities for odds enrichment.

DO $$
BEGIN
  -- Add external_id for API-Football mapping
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'external_id'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN external_id TEXT;
    CREATE INDEX idx_fixtures_external_id ON fixtures(external_id);
  END IF;

  -- Add home_team_id for better data mapping
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'home_team_id'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN home_team_id BIGINT;
  END IF;

  -- Add away_team_id for better data mapping
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'away_team_id'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN away_team_id BIGINT;
  END IF;
END
$$;

-- Create indexes for performance on frequent lookups
CREATE INDEX IF NOT EXISTS idx_fixtures_status_starting ON fixtures(status, starting_at);
CREATE INDEX IF NOT EXISTS idx_fixtures_teams_fuzzy ON fixtures USING gin (to_tsvector('english', home_team || ' ' || away_team));
