const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
  const { data, error } = await supabase.rpc('get_tables_and_columns');
  if (error) {
    console.log("No RPC get_tables_and_columns available, fetching manually via standard API is not possible directly on information_schema without a function or psql.");
  }
}
check();
