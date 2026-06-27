const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  console.log("Fetching users...");
  const { data: users, error: userError } = await supabase.auth.admin.listUsers();
  if (userError) {
    console.error("Error listing users:", userError);
    return;
  }

  if (users.users.length === 0) {
    console.log("No users found in the system.");
    return;
  }

  console.log(`Found ${users.users.length} users.`);
  
  // Find the most likely admin (email contains admin, or just the first user if there is only one)
  let admin = users.users.find(u => u.email && u.email.includes('admin'));
  if (!admin) {
    admin = users.users[0];
  }

  console.log(`Promoting user: ${admin.email} (ID: ${admin.id})`);

  // Ensure profile exists (in case the trigger didn't run earlier)
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', admin.id).single();
  
  if (!profile) {
    console.log("Profile missing, creating one...");
    await supabase.from('profiles').insert({
      id: admin.id,
      username: admin.email.split('@')[0],
      role: 'super_admin',
      balance: 50000000
    });
  } else {
    console.log("Profile found, updating...");
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ 
        role: 'super_admin', 
        balance: 50000000 
      })
      .eq('id', admin.id);
    
    if (updateError) {
      console.error("Error updating profile:", updateError);
    } else {
      console.log(`SUCCESS: ${admin.email} is now a super_admin with 50,000,000 balance.`);
    }
  }
}

run();
