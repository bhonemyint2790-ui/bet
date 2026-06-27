const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkUser() {
  const { data: { users }, error: userError } = await supabase.auth.admin.listUsers();
  if (userError) {
    console.error('Error listing users:', userError);
    return;
  }

  const user = users.find(u => u.email === 'admin@gagnant365.com');
  if (!user) {
    console.log('User not found');
    return;
  }

  console.log('User Auth Record:', JSON.stringify(user, null, 2));

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError) {
    console.error('Error fetching profile:', profileError);
  } else {
    console.log('User Profile Record:', JSON.stringify(profile, null, 2));
  }
}

checkUser();
