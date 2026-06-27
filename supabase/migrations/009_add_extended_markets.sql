-- Add missing odds columns for full market support
-- Double Chance: 1X (home or draw), 12 (home or away), X2 (draw or away)
-- Draw No Bet: Home, Away (no draw returns stake)

ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS odds_dc_1x NUMERIC(10,2);
ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS odds_dc_12 NUMERIC(10,2);
ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS odds_dc_x2 NUMERIC(10,2);
ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS odds_dnb_1 NUMERIC(10,2);
ALTER TABLE public.fixtures ADD COLUMN IF NOT EXISTS odds_dnb_2 NUMERIC(10,2);

-- Update odds check constraint to include new markets
ALTER TABLE public.fixtures DROP CONSTRAINT IF EXISTS fixtures_odds_check;

ALTER TABLE public.fixtures ADD CONSTRAINT fixtures_odds_check CHECK (
  (odds_1 IS NULL OR odds_1 > 1) AND
  (odds_x IS NULL OR odds_x > 1) AND
  (odds_2 IS NULL OR odds_2 > 1) AND
  (odds_over IS NULL OR odds_over > 1) AND
  (odds_under IS NULL OR odds_under > 1) AND
  (odds_dc_1x IS NULL OR odds_dc_1x > 1) AND
  (odds_dc_12 IS NULL OR odds_dc_12 > 1) AND
  (odds_dc_x2 IS NULL OR odds_dc_x2 > 1) AND
  (odds_dnb_1 IS NULL OR odds_dnb_1 > 1) AND
  (odds_dnb_2 IS NULL OR odds_dnb_2 > 1)
);

-- Enable realtime subscriptions for fixtures if not already enabled
ALTER TABLE public.fixtures REPLICA IDENTITY FULL;

-- Add index for faster queries on status and sport
CREATE INDEX IF NOT EXISTS idx_fixtures_sport_status ON public.fixtures(sport, status);
CREATE INDEX IF NOT EXISTS idx_fixtures_starting_at ON public.fixtures(starting_at);
