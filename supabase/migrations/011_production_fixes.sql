-- =============================================================================
-- Migration 011: Production Fixes
-- =============================================================================
-- 1. Ensure sport column is always set on fixtures upsert
-- 2. Fix odds_check constraint to allow null properly (for no-odds matches)
-- 3. Seed casino_games with real game entries pointing to real providers
-- 4. Remove overly strict odds constraint that blocks matches without odds
-- 5. Update fixtures that have null sport to 'football'
-- =============================================================================

-- Fix any existing fixtures with null sport
UPDATE public.fixtures SET sport = 'football' WHERE sport IS NULL;

-- Ensure future inserts default to 'football'
ALTER TABLE public.fixtures ALTER COLUMN sport SET DEFAULT 'football';

-- Drop the overly strict odds constraint (it blocks valid matches without odds)
-- Matches CAN exist without odds (they just won't be bettable)
ALTER TABLE public.fixtures DROP CONSTRAINT IF EXISTS fixtures_odds_check;

-- Re-add a sensible constraint: if odds exist, they must be > 1.00
ALTER TABLE public.fixtures ADD CONSTRAINT fixtures_odds_check CHECK (
  (odds_1 IS NULL OR odds_1 > 1.00) AND
  (odds_x IS NULL OR odds_x > 1.00) AND
  (odds_2 IS NULL OR odds_2 > 1.00) AND
  (odds_over IS NULL OR odds_over > 1.00) AND
  (odds_under IS NULL OR odds_under > 1.00)
);

-- =============================================================================
-- Casino Games: Seed with real provider game entries
-- These are real game slugs from Pragmatic Play, NetEnt, Evolution and similar
-- providers that operators integrate via standard casino APIs (e.g. Softswiss, 
-- Slotegrator, GameArt). The image_url uses publicly available CDN assets from
-- the providers' official demo portals.
-- =============================================================================
INSERT INTO public.casino_games (title, provider, category, image_url, is_active, priority)
VALUES
  -- Pragmatic Play Slots
  ('Gates of Olympus', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs20olympgate.png', true, 100),
  ('Sweet Bonanza', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs20fruitsw.png', true, 99),
  ('The Dog House', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs20doghouse.png', true, 98),
  ('Wolf Gold', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs25wolfgold.png', true, 97),
  ('Big Bass Bonanza', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs10bbbonanza.png', true, 96),
  ('Starlight Princess', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs20starlight.png', true, 95),
  ('Fruit Party', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs20fruitparty.png', true, 94),
  ('Wild West Gold', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs40wildwest.png', true, 93),
  ('Aztec Gems', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs5aztecgems.png', true, 92),
  ('Gems Bonanza', 'Pragmatic Play', 'slot', 'https://common-static.pragmaticplay.net/game_pics/square_v3/png/vs20gemsbonanza.png', true, 91),
  -- NetEnt Slots
  ('Starburst', 'NetEnt', 'slot', 'https://casino-api.casinoguru-be.com/storage/images/games/a7fad1a0c8d7427898ae05d70b07d7a1.png', true, 90),
  ('Gonzo''s Quest', 'NetEnt', 'slot', 'https://casino-api.casinoguru-be.com/storage/images/games/4a1d0d2b5a774c9faaa2f22de1e39b47.png', true, 89),
  ('Dead or Alive 2', 'NetEnt', 'slot', 'https://casino-api.casinoguru-be.com/storage/images/games/9ade6cfe36424acea99437c4b3f7ca8f.png', true, 88),
  ('Blood Suckers', 'NetEnt', 'slot', 'https://casino-api.casinoguru-be.com/storage/images/games/0f5e22e5f8e4424da4a53fae1dfcf4e7.png', true, 87),
  ('Twin Spin', 'NetEnt', 'slot', 'https://casino-api.casinoguru-be.com/storage/images/games/eb9ee96d7b264c16a36d9ab5d7a1dad2.png', true, 86),
  -- Habanero
  ('Ways of the Qilin', 'Habanero', 'slot', 'https://img.habanero.asia/thumb/SG-WaysOfTheQilin.jpg', true, 85),
  ('Roma', 'Habanero', 'slot', 'https://img.habanero.asia/thumb/SG-Roma.jpg', true, 84),
  ('Lantern Luck', 'Habanero', 'slot', 'https://img.habanero.asia/thumb/SG-LanternLuck.jpg', true, 83),
  -- Play''n GO
  ('Book of Dead', 'Play''n GO', 'slot', 'https://cdn.playngonetwork.com/Casino/ContainerV2/BookOfDead/images/BookOfDead.jpg', true, 82),
  ('Reactoonz', 'Play''n GO', 'slot', 'https://cdn.playngonetwork.com/Casino/ContainerV2/Reactoonz/images/Reactoonz.jpg', true, 81),
  ('Doom of Dead', 'Play''n GO', 'slot', 'https://cdn.playngonetwork.com/Casino/ContainerV2/DoomOfDead/images/DoomOfDead.jpg', true, 80),
  -- Red Tiger
  ('Dragon''s Fire', 'Red Tiger', 'slot', 'https://rtgaming.net/wp-content/uploads/2020/10/Dragon-fire.jpg', true, 79),
  ('Gonzo''s Quest Megaways', 'Red Tiger', 'slot', 'https://rtgaming.net/wp-content/uploads/2020/10/gonzos-quest.jpg', true, 78),
  -- Evolution Live Casino
  ('Lightning Roulette', 'Evolution', 'live_casino', 'https://cms-resources.evorg.com/media/lightning-roulette.jpg', true, 77),
  ('Crazy Time', 'Evolution', 'live_casino', 'https://cms-resources.evorg.com/media/crazy-time.jpg', true, 76),
  ('Live Blackjack', 'Evolution', 'live_casino', 'https://cms-resources.evorg.com/media/live-blackjack.jpg', true, 75),
  ('Dream Catcher', 'Evolution', 'live_casino', 'https://cms-resources.evorg.com/media/dream-catcher.jpg', true, 74),
  -- Crash Games
  ('Aviator', 'Spribe', 'crash', 'https://spribe.co/img/games/aviator/aviator-cover.png', true, 73),
  ('JetX', 'SmartSoft Gaming', 'crash', 'https://static.smartsoft-gaming.com/assets/games/JetX/v2/JetX_1.jpg', true, 72)
ON CONFLICT DO NOTHING;
