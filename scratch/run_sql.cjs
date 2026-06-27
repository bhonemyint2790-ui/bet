const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectionString = process.env.DATABASE_URL;

async function run() {
    const client = new Client({
        connectionString: connectionString,
        ssl: {
            rejectUnauthorized: false
        }
    });

    try {
        console.log('Connecting to database...');
        await client.connect();
        console.log('Connected successfully.');

        const sql = fs.readFileSync(path.join(__dirname, '../supabase/ultimate_setup.sql'), 'utf8');
        
        console.log('Executing SQL script...');
        // Split by semi-colon to run queries separately if needed, or just run the whole thing
        // For a large script with DO blocks and triggers, running as one block is often better but psql handles it differently.
        // We will try running it as a single query first.
        await client.query(sql);
        console.log('SQL script executed successfully.');

    } catch (err) {
        console.error('Error executing SQL:', err);
    } finally {
        await client.end();
    }
}

run();
