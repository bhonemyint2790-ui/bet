import pg from 'pg';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const { Client } = pg;

async function applyMigration() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('Connected to database');

    const sql = fs.readFileSync('supabase/migrations/003_add_password_hash.sql', 'utf8');
    
    // Execute the entire SQL script
    await client.query(sql);
    console.log('Migration 003_add_password_hash applied successfully');
    
  } catch (err) {
    console.error('Error applying migration:', err.message);
  } finally {
    await client.end();
  }
}

applyMigration();
