require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function testRole() {
  const username = 'hamza1';

  console.log(`Testing role: admin`);
  try {
    const { error } = await supabase.from('profiles').update({ role: 'admin' }).eq('username', username);
    if (error) {
      console.log(`Result for admin: ERROR - ${error.message} (${error.code})`);
    } else {
      console.log(`Result for admin: SUCCESS`);
      await supabase.from('profiles').update({ role: 'client' }).eq('username', username);
    }
  } catch (e) {
    console.log(`Fetch error for admin: ${e.message}`);
  }

  console.log(`Testing role: super_admin`);
  try {
    const { error } = await supabase.from('profiles').update({ role: 'super_admin' }).eq('username', username);
    if (error) {
      console.log(`Result for super_admin: ERROR - ${error.message} (${error.code})`);
    } else {
      console.log(`Result for super_admin: SUCCESS`);
      await supabase.from('profiles').update({ role: 'client' }).eq('username', username);
    }
  } catch (e) {
    console.log(`Fetch error for super_admin: ${e.message}`);
  }
}
testRole();
