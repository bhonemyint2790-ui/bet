import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zwzyhcnckqfrmqiadjxi.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp3enloY25ja3Fmcm1xaWFkanhpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3Njk3NDg5NCwiZXhwIjoyMDkyNTUwODk0fQ.rgGb8PKkYx7I7uKtMjJLacudV99Ncbn52zLR9nVyrhg';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data, error } = await supabase.rpc('get_table_info', { table_name: 'fixtures' });
  console.log(error || "OK");
}
run();
