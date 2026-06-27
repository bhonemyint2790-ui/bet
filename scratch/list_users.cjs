require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data, error } = await supabase.from('profiles').select('id, username, role, balance');
  if (error) {
    console.error('Error fetching profiles:', error);
    return;
  }
  console.table(data);
}
run();
