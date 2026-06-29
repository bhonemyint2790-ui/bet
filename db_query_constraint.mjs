import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://sijvqezthszxojtqzami.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpanZxZXp0aHN6eG9qdHF6YW1pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2MjYyMjksImV4cCI6MjA5ODIwMjIyOX0.pWWoVLh8T7CDl1Wuhmv4MCmEpRB6Jz28JCrXk2MAWjE';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data, error } = await supabase.rpc('get_table_info', { table_name: 'fixtures' });
  console.log(error || "OK");
}
run();
