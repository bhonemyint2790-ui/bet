import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkGames() {
  const { data, error } = await supabase
    .from('casino_games')
    .select('*');

  if (error) {
    console.error('Error fetching games:', error);
    return;
  }

  console.log(`Found ${data.length} games:`);
  data.forEach(game => {
    console.log(`- ${game.title} (${game.provider}): ${game.image_url}`);
  });
}

checkGames();
