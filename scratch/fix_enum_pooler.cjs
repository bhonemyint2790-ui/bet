
const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: './.env' });

async function run() {
  const regions = ['eu-central-1', 'eu-west-3', 'us-east-1', 'us-west-2', 'ap-southeast-1', 'ca-central-1'];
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

      console.log('Updating user_role enum...');
      await client.query("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'admin'");
      await client.query("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'agent'");
      console.log('Enum updated successfully');
      
      await client.end();
      return; 

    } catch (err) {
      console.error(`Failed to connect to ${region}:`, err.message);
      try { await client.end(); } catch (e) {}
    }
  }
}

run();
