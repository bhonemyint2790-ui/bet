import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkCasino() {
  const { data, error } = await supabase.from('casino_games').select('*').limit(5);
  if (error) {
    console.error('Error fetching casino games:', error);
  } else {
    console.log('Casino Games Sample:', JSON.stringify(data, null, 2));
  }
}

checkCasino();
