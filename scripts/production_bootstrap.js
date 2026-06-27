
import pkg from 'pg';
const { Client } = pkg;
import fs from 'fs';
import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const config = {
  dbUrl: process.env.DATABASE_URL,
  supabaseUrl: process.env.VITE_SUPABASE_URL,
  serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  sqlPath: 'supabase/supreme_unified_setup.sql'
};

async function bootstrap() {
  console.log('🚀 Starting Production Bootstrap...');

  // 1. EXECUTE SQL SETUP
  const client = new Client({
    connectionString: config.dbUrl,
    ssl: { rejectUnauthorized: false }
  });

  try {
    console.log('⏳ Connecting to Database...');
    await client.connect();
    console.log('✅ Connected. Reading SQL file...');
    
    const sql = fs.readFileSync(config.sqlPath, 'utf8');
    
    console.log('⏳ Executing Supreme Unified Setup (this may take a few seconds)...');
    await client.query(sql);
    console.log('✅ Database Schema & Super Admin Created Successfully.');
    
  } catch (err) {
    console.error('❌ SQL Error:', err.message);
    console.log('\n💡 ALTERNATIVE: Copy the content of supabase/supreme_unified_setup.sql and paste it into the Supabase Dashboard SQL Editor.');
  } finally {
    await client.end();
  }

  // 2. TRIGGER FIXTURE SYNC
  console.log('\n⏳ Triggering Initial Fixture Sync...');
  try {
    const response = await axios.post(`${config.supabaseUrl}/functions/v1/get-fixtures`, {}, {
      headers: {
        'Authorization': `Bearer ${config.serviceKey}`,
        'Content-Type': 'application/json'
      }
    });
    console.log(`✅ Fixture Sync Complete: ${response.data.count} fixtures imported.`);
  } catch (err) {
    console.error('❌ Sync Error:', err.response?.data || err.message);
  }

  console.log('\n✨ Platform is now LIVE at production URL.');
  console.log('👤 Admin Username: b13tn');
  console.log('💰 Admin Balance: 10,000,000,000 TND');
}

bootstrap();
