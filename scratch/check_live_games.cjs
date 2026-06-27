const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
  const { data, error } = await supabase
    .from('fixtures')
    .select('home_team, away_team, league_name, status, starting_at, odds_1, odds_x, odds_2')
    .order('starting_at', { ascending: true });

  if (error) { console.error(error); return; }
  console.log(`Verified: ${data.length} games are now in the database.`);
  console.table(data.slice(0, 10));
}
check();
