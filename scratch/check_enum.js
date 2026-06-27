import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkEnum() {
  const { data, error } = await supabase.rpc('execute_sql', {
    sql: "SELECT enumlabel FROM pg_enum WHERE enumtypid = 'user_role'::regtype;"
  });

  if (error) {
    console.error('Error fetching enum:', error);
    // Fallback: try to see what's in the profiles table roles
    const { data: profiles, error: pError } = await supabase.from('profiles').select('role').limit(10);
    console.log('Roles found in profiles:', profiles?.map(p => p.role));
  } else {
    console.log('Enum values for user_role:', data);
  }
}

checkEnum();
