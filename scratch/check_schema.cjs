
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error fetching profile:', error);
    return;
  }

  if (data && data.length > 0) {
    console.log('Profile columns:', Object.keys(data[0]));
  } else {
    console.log('No profiles found to check schema.');
    // Try to insert a dummy profile and see if it fails
    const testId = '00000000-0000-0000-0000-000000000000';
    const { error: insertError } = await supabase
        .from('profiles')
        .insert({ id: testId, username: 'test_schema_check', password_hash: 'test' });
    
    if (insertError) {
        console.log('Insert failed (possibly column missing):', insertError.message);
    } else {
        console.log('Insert succeeded! password_hash column exists.');
        // Cleanup
        await supabase.from('profiles').delete().eq('id', testId);
    }
  }
}

check();
