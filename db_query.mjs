import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://sijvqezthszxojtqzami.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpanZxZXp0aHN6eG9qdHF6YW1pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2MjYyMjksImV4cCI6MjA5ODIwMjIyOX0.pWWoVLh8T7CDl1Wuhmv4MCmEpRB6Jz28JCrXk2MAWjE';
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
