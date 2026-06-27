'use strict';
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const dotenv = require('dotenv');

dotenv.config({ path: './.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { db: { schema: 'public' } }
);

async function run() {
  const sql = fs.readFileSync('supabase/migrations/003_add_password_hash.sql', 'utf8');
  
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
        console.log(`[${i+1}] ❌ ${preview}... → ${error.message}`);
      } else {
        console.log(`[${i+1}] ✅ ${preview}...`);
      }
    } catch (e) {
      console.log(`[${i+1}] ⚠️  ${preview}... → ${e.message}`);
    }
  }
}

run().catch(console.error);
