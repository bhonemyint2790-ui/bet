const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function auditUsers() {
  console.log('--- Auditing All Profiles ---');
  // Query all profiles without filtering on the role column in SQL to avoid 22P02
  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id, username, role, balance');

  if (error) {
    console.error('Error fetching profiles:', error);
    return;
  }

  console.log(`Total profiles found: ${profiles.length}`);
  
  const staff = profiles.filter(p => p.role !== 'client');
  console.log('\n--- Staff Profiles ---');
  if (staff.length === 0) {
    console.log('No staff profiles found.');
  } else {
    staff.forEach(p => {
      console.log(`User: ${p.username} | Role: ${p.role} | ID: ${p.id} | Balance: ${p.balance}`);
    });
  }

  // Identify potential duplicates (same username or similar)
  const usernameMap = new Map();
  profiles.forEach(p => {
    const norm = p.username.toLowerCase();
    if (usernameMap.has(norm)) {
      console.log(`\n⚠️ DUPLICATE USERNAME FOUND: ${p.username}`);
      console.log(`- ID 1: ${usernameMap.get(norm).id}`);
      console.log(`- ID 2: ${p.id}`);
    }
    usernameMap.set(norm, p);
  });
}

auditUsers();
