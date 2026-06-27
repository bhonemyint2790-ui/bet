import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const { error } = await supabase.from('fixtures').upsert([{
  id: 1384621,
  sport: "football",
  league_id: 1,
  home_team: "A",
  away_team: "B",
  league_name: "L",
  starting_at: new Date().toISOString(),
  status: "upcoming",
  tier: 3,
  priority_score: 30
}], { onConflict: "id" });
console.log(error);
