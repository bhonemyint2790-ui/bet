const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkAdmins() {
  console.log('--- Current Administrative Profiles ---');
  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id, username, role, balance')
    .in('role', ['super_admin', 'admin', 'agent']);

  if (error) {
    console.error('Error fetching profiles:', error);
    return;
  }

  if (profiles.length === 0) {
    console.log('No administrative profiles found.');
  } else {
    profiles.forEach(p => {
      console.log(`User: ${p.username} | Role: ${p.role} | ID: ${p.id} | Balance: ${p.balance}`);
    });
  }
  
  // Also check if any users have 'admin' role (the problematic one)
  const { data: legacyAdmins } = await supabase
    .from('profiles')
    .select('username')
    .eq('role', 'admin');
    
  if (legacyAdmins && legacyAdmins.length > 0) {
    console.log('\n--- ⚠️ WARNING: Legacy "admin" roles found! ---');
    legacyAdmins.forEach(u => console.log(`- ${u.username}`));
    console.log('These should be migrated to "super_admin" or "agent" to match the ENUM.');
  }
}

checkAdmins();
