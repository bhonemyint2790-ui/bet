const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
  const { data, error } = await supabase.from('profiles').select('role').limit(100);
  if (error) {
    console.error(error);
    return;
  }
  const roles = data.reduce((acc, cur) => {
    acc[cur.role] = (acc[cur.role] || 0) + 1;
    return acc;
  }, {});
  console.log('Role counts:', roles);
}

check();
