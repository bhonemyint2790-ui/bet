const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function cleanupAdmins() {
  const adminIdToDelete = '8a2b228f-bd73-477f-8717-82d29e368b04'; // admin@gagnant365.com
  
  console.log(`Checking data for user ${adminIdToDelete}...`);
  
  const { data: bets } = await supabase.from('bets').select('id').eq('user_id', adminIdToDelete);
  const { data: trans } = await supabase.from('transactions').select('id').eq('user_id', adminIdToDelete);
  
  console.log(`Bets: ${bets?.length || 0}, Transactions: ${trans?.length || 0}`);
  
  if ((bets?.length || 0) === 0 && (trans?.length || 0) === 0) {
    console.log('Safe to delete. Deleting redundant admin profile...');
    const { error } = await supabase.from('profiles').delete().eq('id', adminIdToDelete);
    if (error) console.error('Delete failed:', error);
    else console.log('Successfully deleted redundant admin.');
  } else {
    console.log('User has activity. Decided not to delete to preserve history.');
    // Maybe just change role to client? No, better to keep as is if it has data.
  }
}

cleanupAdmins();
