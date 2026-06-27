const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function listRPCs() {
  console.log('--- Listing Available RPCs ---');
  const { data, error } = await supabase
    .from('pg_proc')
    .select('proname')
    .limit(100);

  // Note: Standard Supabase API might not let you query pg_proc directly
  // but let's try.
  if (error) {
    console.error('Cannot query pg_proc directly via Supabase API.');
    // Try to call some common ones
    const common = ['transfer_balance', 'get_auth_role', 'update_match_exposure'];
    for (const name of common) {
      console.log(`Checking RPC: ${name}`);
    }
  } else {
    console.log('RPCs:', data.map(d => d.proname));
  }
}

listRPCs();
