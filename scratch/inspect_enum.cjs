const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function inspectEnum() {
  console.log('--- Inspecting user_role ENUM ---');
  // We can query pg_type and pg_enum to see the actual values
  const { data, error } = await supabase.rpc('inspect_enum_values', { enum_name: 'user_role' });

  if (error) {
    // If the RPC doesn't exist, we'll try a raw query via a temporary function if possible
    // Or just try to find which ones work.
    console.log('RPC inspect_enum_values failed, trying fallback...');
    
    // Fallback: try querying each potential role one by one
    const roles = ['super_admin', 'admin', 'agent', 'client'];
    for (const role of roles) {
      const { error: roleErr } = await supabase
        .from('profiles')
        .select('username')
        .eq('role', role)
        .limit(1);
      
      if (roleErr && roleErr.code === '22P02') {
        console.log(`❌ Role "${role}" is INVALID`);
      } else {
        console.log(`✅ Role "${role}" is VALID`);
      }
    }
  } else {
    console.log('Valid Enum Values:', data);
  }
}

inspectEnum();
