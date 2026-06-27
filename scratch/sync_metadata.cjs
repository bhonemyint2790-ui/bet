const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const email = 'admin@gagnant365.com';
  console.log(`Syncing metadata for ${email}...`);

  const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
  if (listError) {
    console.error('Error listing users:', listError);
    return;
  }

  const user = users.find(u => u.email === email);
  if (!user) {
    console.error('User not found:', email);
    return;
  }

  // Get current profile data
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError) {
    console.error('Error fetching profile:', profileError);
    // If profile missing, we still want to set the admin metadata
  }

  const balance = profile?.balance ?? 50000000;
  const role = profile?.role ?? 'super_admin';

  console.log(`Setting metadata: balance=${balance}, role=${role}`);

  const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...user.user_metadata,
      balance: balance,
      role: role,
      currency: 'TND'
    }
  });

  if (updateError) {
    console.error('Error updating user metadata:', updateError);
  } else {
    console.log('SUCCESS: User metadata synced.');
  }
}

run();
