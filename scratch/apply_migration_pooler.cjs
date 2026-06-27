
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: './.env' });

async function run() {
  const regions = ['us-east-1', 'eu-central-1', 'us-west-2', 'eu-west-3', 'ap-southeast-1'];
  const projectRef = 'zwzyhcnckqfrmqiadjxi';
  const password = process.env.DB_PASSWORD;

  for (const region of regions) {
    const connectionString = `postgres://postgres.${projectRef}:${password}@aws-0-${region}.pooler.supabase.com:6543/postgres`;
    console.log(`Trying region: ${region}...`);
    
    const client = new Client({
      connectionString: connectionString,
      connectionTimeoutMillis: 5000,
    });

    try {
      await client.connect();
      console.log(`Successfully connected to ${region}!`);

      const migrationPath = path.join(__dirname, '../supabase/migrations/003_add_password_hash.sql');
      const sql = fs.readFileSync(migrationPath, 'utf8');

      console.log('Running migration...');
      await client.query(sql);
      console.log('Migration completed successfully');
      await client.end();
      return; // Stop after success

    } catch (err) {
      console.error(`Failed to connect to ${region}:`, err.message);
      await client.end().catch(() => {});
    }
  }
}

run();
