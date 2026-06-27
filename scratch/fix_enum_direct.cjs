const { Client } = require('pg');
const dotenv = require('dotenv');
dotenv.config({ path: './.env' });

async function fixEnumDirect() {
  const connectionString = process.env.DATABASE_URL;
  console.log('Connecting to DB directly...');
  
  const client = new Client({
    connectionString: connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log('Connected!');
    
    console.log('Attempting to add roles to enum...');
    // We run these outside of a transaction if possible
    await client.query("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'admin'");
    await client.query("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'agent'");
    console.log('Roles added successfully!');
    
    await client.end();
  } catch (err) {
    console.error('Connection/Query failed:', err.message);
    try { await client.end(); } catch (e) {}
  }
}

fixEnumDirect();
