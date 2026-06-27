const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function setup() {
  console.log('Setting up Supabase tables...');

  // Note: Supabase JS client doesn't support running arbitrary SQL for table creation easily 
  // unless you use the 'postgres' package or have a pre-configured RPC.
  // However, I can check if tables exist by attempting a select.
  // Since I can't run 'CREATE TABLE' directly via supabase-js without a custom extension/rpc,
  // I will suggest the SQL to the user or try to use a different method if I can.
  
  // Actually, I can use the 'postgres' package if I can install it.
  // But let's try a simpler approach: use the sync endpoint I just created.
  // It will fail if tables don't exist.
  
  console.log('Please ensure the following tables exist in your Supabase SQL Editor:');
  console.log(`
    CREATE TABLE leagues (
      id BIGINT PRIMARY KEY,
      name TEXT,
      flag_url TEXT,
      country TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE fixtures (
      id BIGINT PRIMARY KEY,
      league_id BIGINT REFERENCES leagues(id),
      home_team TEXT,
      away_team TEXT,
      score_h INTEGER DEFAULT 0,
      score_a INTEGER DEFAULT 0,
      status TEXT,
      minute INTEGER,
      starting_at TIMESTAMP WITH TIME ZONE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  console.log('Once tables are created, you can run the sync.');
}

setup();
