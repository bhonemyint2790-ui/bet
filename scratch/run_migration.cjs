
const { Client } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL;

async function runMigration() {
  const client = new Client({ connectionString });
  try {
    await client.connect();
    console.log("Connected to database. Running migration...");
    
    const sql = `
      ALTER TABLE public.fixtures 
      ADD COLUMN IF NOT EXISTS league_name TEXT,
      ADD COLUMN IF NOT EXISTS league_flag TEXT,
      ADD COLUMN IF NOT EXISTS sport TEXT NOT NULL DEFAULT 'football';
      
      COMMENT ON COLUMN public.fixtures.sport IS 'Sport type (football, basketball, etc)';
    `;
    
    await client.query(sql);
    console.log("Migration successful! Columns 'league_name', 'league_flag', and 'sport' added.");
  } catch (err) {
    console.error("Migration failed:", err.message);
  } finally {
    await client.end();
  }
}

runMigration();
