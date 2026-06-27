
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkData() {
  console.log("Checking fixtures table...");
  const { data, error, count } = await supabase
    .from('fixtures')
    .select('*', { count: 'exact' });

  if (error) {
    console.error("Error fetching fixtures:", error.message);
    return;
  }

  console.log(`Total fixtures in DB: ${count}`);
  if (data && data.length > 0) {
    console.log("Sample fixture:", JSON.stringify(data[0], null, 2));
    
    const sports = [...new Set(data.map(f => f.sport))];
    console.log("Available sports in DB:", sports);
    
    const statuses = [...new Set(data.map(f => f.status))];
    console.log("Available statuses in DB:", statuses);
  } else {
    console.log("No data found in fixtures table.");
  }
}

checkData();
