import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function inspect() {
  // 1. Get column names via a sample row
  const { data: sample, error: sError } = await supabase.from('fixtures').select('*').limit(1);
  if (sError) {
    console.error('Error fetching sample:', sError);
    return;
  }
  
  console.log('Columns in fixtures table:', Object.keys(sample[0] || {}));
  console.log('Sample row ID:', sample[0]?.id);
  console.log('Sample row league_id:', sample[0]?.league_id);
  console.log('Sample row home_team:', sample[0]?.home_team);

  // 2. Check total count and status distribution
  const { data: counts, error: cError } = await supabase.from('fixtures').select('status, count()', { count: 'exact', head: true }).group('status');
  console.log('Status counts:', counts);

  // 3. Check for specific league IDs in DB
  const { data: leagues, error: lError } = await supabase.from('fixtures').select('league_id').limit(10);
  console.log('Recent league IDs in DB:', leagues?.map(l => l.league_id));
}

inspect();
