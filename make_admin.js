import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data: users, error: userError } = await supabase.auth.admin.listUsers();
  if (userError) return console.error(userError);
  
  const superadmin = users.users.find(u => u.user_metadata?.username === 'superadmin' || u.email.includes('admin'));
  
  if (superadmin) {
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ role: 'super_admin', balance: 100000 })
      .eq('id', superadmin.id);
      
    if (updateError) console.error(updateError);
    else console.log('Successfully promoted', superadmin.email, 'to admin and added 100,000 balance. You can log in with email: admin@gagnant365.com and the password you set during registration.');
  }
}
run();
