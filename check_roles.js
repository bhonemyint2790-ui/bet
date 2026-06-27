import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data, error } = await supabase.rpc('get_roles_enum'); // This probably doesn't exist
  // Let's just try to fetch the enum definition
  const { data: enumData, error: enumError } = await supabase.from('profiles').select('role').limit(1);
  console.log(enumData);
}
run();
