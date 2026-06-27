const { Client } = require('pg');
const fs = require('fs');
const dns = require('dns');
require('dotenv').config();

dns.lookup('db.zwzyhcnckqfrmqiadjxi.supabase.co', 4, async (err, address) => {
  if (err) {
    console.error('DNS error:', err);
    return;
  }
  
  console.log('Resolved to IPv4:', address);
  
  const client = new Client({
    host: address,
    port: 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'postgres',
  });
  
  try {
    await client.connect();
    console.log('Connected to DB via IPv4');
    
    await client.query('DROP TABLE IF EXISTS public.match_exposure CASCADE;');
    
    const sql = fs.readFileSync('supabase/migrations/002_full_production_schema.sql', 'utf8');
    await client.query(sql);
    console.log('Migration applied successfully');
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    await client.end();
  }
});
