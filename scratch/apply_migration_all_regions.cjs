
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: './.env' });

async function run() {
  const regions = [
    'us-east-1', 'us-east-2', 'us-west-1', 'us-west-2',
    'eu-central-1', 'eu-west-1', 'eu-west-2', 'eu-west-3',
    'ap-southeast-1', 'ap-southeast-2', 'ap-northeast-1', 'ap-northeast-2', 'ap-south-1',
    'ca-central-1', 'sa-east-1'
  ];
  const projectRef = 'zwzyhcnckqfrmqiadjxi';
  const password = process.env.DB_PASSWORD;

  for (const region of regions) {
    const connectionString = `postgres://postgres.${projectRef}:${password}@aws-0-${region}.pooler.supabase.com:6543/postgres`;
    console.log(`Trying region: ${region}...`);
    
    const client = new Client({
      connectionString: connectionString,
      connectionTimeoutMillis: 3000,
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
      return;

    } catch (err) {
      // console.error(`Failed to connect to ${region}:`, err.message);
      await client.end().catch(() => {});
    }
  }
  console.log('All regions failed.');
}

run();
