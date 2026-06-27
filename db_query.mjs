import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zwzyhcnckqfrmqiadjxi.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp3enloY25ja3Fmcm1xaWFkanhpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3Njk3NDg5NCwiZXhwIjoyMDkyNTUwODk0fQ.rgGb8PKkYx7I7uKtMjJLacudV99Ncbn52zLR9nVyrhg';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data, error } = await supabase.from('fixtures').select('id, status, odds_1, odds_x, odds_2, starting_at').limit(100);
  console.log("Total matches:", data?.length);
  const withOdds = data?.filter(f => f.odds_1 && f.odds_x && f.odds_2);
  console.log("With odds:", withOdds?.length);
  const live = data?.filter(f => f.status === 'live');
  console.log("Live:", live?.length);
  
  if (data && data.length > 0) {
      console.log(data.slice(0, 5));
  }
}
run();
