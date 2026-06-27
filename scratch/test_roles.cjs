require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function testRole() {
  // Try to update a profile to 'admin'
  const { error } = await supabase.from('profiles').update({ role: 'admin' }).eq('username', 'hamza1');
  if (error) {
    console.log('Error setting role to admin:', error.message);
    console.log('Error code:', error.code);
  } else {
    console.log('Successfully set role to admin. Restoring to client...');
    await supabase.from('profiles').update({ role: 'client' }).eq('username', 'hamza1');
  }

  // Try to update a profile to 'super_admin'
  const { error: saError } = await supabase.from('profiles').update({ role: 'super_admin' }).eq('username', 'hamza1');
  if (saError) {
    console.log('Error setting role to super_admin:', saError.message);
  } else {
    console.log('Successfully set role to super_admin. Restoring to client...');
    await supabase.from('profiles').update({ role: 'client' }).eq('username', 'hamza1');
  }
}
testRole();
