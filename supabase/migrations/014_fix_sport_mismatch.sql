-- ============================================================================
-- Migration: Fix sport field mismatch (soccer → football)
-- The edge function was writing sport='soccer' but the frontend queries sport='football'.
-- This caused 99% of live matches to be invisible to the UI.
-- ============================================================================

-- Step 1: Fix ALL existing fixtures with sport='soccer' to match frontend expectation
UPDATE fixtures SET sport = 'football' WHERE sport = 'soccer';

-- Step 2: Ensure the extended market columns exist (idempotent check)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'odds_btts_yes'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN odds_btts_yes NUMERIC(10,2);
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'odds_btts_no'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN odds_btts_no NUMERIC(10,2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'odds_over_15'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN odds_over_15 NUMERIC(10,2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'odds_under_15'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN odds_under_15 NUMERIC(10,2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'odds_over_35'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN odds_over_35 NUMERIC(10,2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'fixtures' AND column_name = 'odds_under_35'
  ) THEN
    ALTER TABLE fixtures ADD COLUMN odds_under_35 NUMERIC(10,2);
  END IF;
END
$$;

-- Step 3: Clean up stale finished fixtures older than 7 days to keep the DB lean
DELETE FROM fixtures 
WHERE status IN ('finished', 'FT', 'AET', 'PEN') 
AND starting_at < NOW() - INTERVAL '7 days';

-- Step 4: Verify the fix
SELECT 
  sport, 
  status, 
  COUNT(*) as total,
  COUNT(CASE WHEN odds_1 IS NOT NULL THEN 1 END) as with_odds
FROM fixtures 
GROUP BY sport, status 
ORDER BY sport, status;
