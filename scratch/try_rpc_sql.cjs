
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function tryExecSql() {
  const sql = "ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password_hash TEXT; CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username); ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_username_unique; ALTER TABLE public.profiles ADD CONSTRAINT profiles_username_unique UNIQUE (username);";
  
  console.log('Trying to call exec_sql RPC...');
  const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql });

  if (error) {
    console.error('RPC exec_sql failed (likely does not exist):', error.message);
  } else {
    console.log('RPC exec_sql succeeded!', data);
  }
}

tryExecSql();
