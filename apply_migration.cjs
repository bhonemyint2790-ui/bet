'use strict';
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabase = createClient(
  'https://zwzyhcnckqfrmqiadjxi.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp3enloY25ja3Fmcm1xaWFkanhpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3Njk3NDg5NCwiZXhwIjoyMDkyNTUwODk0fQ.rgGb8PKkYx7I7uKtMjJLacudV99Ncbn52zLR9nVyrhg',
  { db: { schema: 'public' } }
);

async function run() {
  const sql = fs.readFileSync('supabase/supreme_unified_setup.sql', 'utf8');
  // Split SQL by statement boundaries (;) and execute each
  const statements = sql
    .split(/;\s*$/m)
    .map(s => s.trim())
    .filter(s => s.length > 5 && !s.startsWith('--'));

  console.log(`Found ${statements.length} SQL statements to execute`);
  
  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    const preview = stmt.substring(0, 80).replace(/\n/g, ' ');
    try {
      const { data, error } = await supabase.rpc('exec_raw_sql', { sql_text: stmt + ';' });
      if (error) {
        // Try via REST /sql endpoint
        console.log(`[${i+1}] Skip RPC: ${preview}...`);
      } else {
        console.log(`[${i+1}] ✅ ${preview}...`);
      }
    } catch (e) {
      console.log(`[${i+1}] ⚠️  ${preview}... → ${e.message}`);
    }
  }
  
  // Verify key tables exist
  console.log('\n--- VERIFICATION ---');
  
  const { data: fixtures, error: fErr } = await supabase.from('fixtures').select('id, priority_score, tier, overround, totals_point').limit(1);
  console.log('fixtures table:', fErr ? `ERROR: ${fErr.message}` : `OK (${JSON.stringify(fixtures?.[0] || 'empty')})`);
  
  const { data: betCodes, error: bcErr } = await supabase.from('bet_codes').select('id').limit(1);
  console.log('bet_codes table:', bcErr ? `ERROR: ${bcErr.message}` : 'OK');
  
  const { data: exposure, error: eErr } = await supabase.from('match_exposure').select('fixture_id').limit(1);
  console.log('match_exposure table:', eErr ? `ERROR: ${eErr.message}` : 'OK');
  
  // Test place_bet RPC signature (will fail due to no auth, but should give meaningful error)
  const { error: rpcErr } = await supabase.rpc('place_bet', {
    p_match_name: 'Test',
    p_bet_type: 'single',
    p_market: '1X2',
    p_selection: 'Home',
    p_odds: 2.0,
    p_stake: 1.0,
  });
  console.log('place_bet RPC:', rpcErr?.message?.includes('not found') ? 'RPC MISSING' : 
    rpcErr?.message || 'OK (unexpected success)');
}

run().catch(console.error);
