import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function inspectFixtures() {
  const { data, error } = await supabase
    .from('fixtures')
    .select('*')
    .limit(10);

  if (error) {
    console.error('Error fetching fixtures:', error);
    return;
  }

  console.log('--- Fixtures (First 10) ---');
  console.table(data.map(f => ({
    id: f.id,
    sport: f.sport,
    league: f.league_name,
    home: f.home_team,
    away: f.away_team,
    odds1: f.odds_1,
    oddsX: f.odds_x,
    odds2: f.odds_2,
    status: f.status
  })));

  const { count } = await supabase
    .from('fixtures')
    .select('*', { count: 'exact', head: true });
  
  console.log(`Total fixtures: ${count}`);

  const { data: odds1Null } = await supabase
    .from('fixtures')
    .select('id')
    .is('odds_1', null);
  
  console.log(`Fixtures with null odds_1: ${odds1Null?.length || 0}`);
}

inspectFixtures();
