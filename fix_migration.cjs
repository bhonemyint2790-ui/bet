'use strict';
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabase = createClient(
  'https://sijvqezthszxojtqzami.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpanZxZXp0aHN6eG9qdHF6YW1pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2MjYyMjksImV4cCI6MjA5ODIwMjIyOX0.pWWoVLh8T7CDl1Wuhmv4MCmEpRB6Jz28JCrXk2MAWjE',
  { db: { schema: 'public' } }
);

async function run() {
  const sql = fs.readFileSync('supabase/migrations/002_full_production_schema.sql', 'utf8');
  
  console.log('Executing full SQL...');
  const { error } = await supabase.rpc('exec_raw_sql', { sql_text: sql });
  if (error) {
    console.error('Error executing SQL via exec_raw_sql:', error);
  } else {
    console.log('Successfully executed 002_full_production_schema.sql');
  }

  const { error: rpcErr } = await supabase.rpc('place_bet', {
    p_match_name: 'Test',
    p_bet_type: 'single',
    p_market: '1X2',
    p_selection: 'Home',
    p_odds: 2.0,
    p_stake: 1.0,
  });
  console.log('place_bet RPC Test:', rpcErr?.message || 'OK');
}

run().catch(console.error);
